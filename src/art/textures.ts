import Phaser from 'phaser';
import { Rng } from '../core/rng';
import { make, sheet, type Ctx } from './canvas';
import { OUTLINE, PAL } from './palette';
import { addImages } from './images';
import { BOSS_ART } from './bosses';
import { createPropTextures } from './props';
import { CULTIST, GHOUL, HERO, ITEMS, MAP_GLYPHS, SKELETON, TORCH, type CharacterArt } from './sprites';

/** Rysuje jedną klatkę z konturem do kontekstu. */
function drawArt(ctx: Ctx, rows: string[], ox: number, w: number, outline = true): void {
  const filled = (x: number, y: number): boolean => {
    const ch = rows[y]?.[x];
    return ch !== undefined && ch !== ' ';
  };
  for (let y = 0; y < rows.length; y++)
    for (let x = 0; x < w; x++) {
      if (filled(x, y)) {
        const color = PAL[rows[y][x]];
        if (!color) throw new Error(`Nieznany kolor "${rows[y][x]}"`);
        ctx.fillStyle = color;
      } else if (outline && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) {
        ctx.fillStyle = OUTLINE;
      } else continue;
      ctx.fillRect(ox + x, y, 1, 1);
    }
}

/** Klatki: f0 stanie, f1 oddech, f2-f5 chód. */
function character(scene: Phaser.Scene, key: string, art: CharacterArt): void {
  const h = art.body.length + art.legs[0].length;
  const compose = (bob: number, legs: number): string[] => {
    const rows: string[] = new Array(h + 1).fill('');
    art.legs[legs].forEach((row, i) => (rows[art.body.length + i + 1] = row));
    art.body.forEach((row, i) => { if (row) rows[i + 1 + bob] = row; });
    return rows;
  };
  const frames = [compose(0, 0), compose(1, 0), compose(0, 1), compose(-1, 0), compose(0, 2), compose(-1, 0)];
  sheet(scene, key, art.w, h + 1, frames.length, (ctx, i) => drawArt(ctx, frames[i], 0, art.w));
}

function item(scene: Phaser.Scene, key: string, rows: string[], outline = true): void {
  const w = Math.max(...rows.map((r) => r.length)) + 1;
  make(scene, key, w, rows.length, (ctx) => drawArt(ctx, rows, 0, w, outline));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Krąg światła ze stopniowanym, ditherowanym brzegiem w stylu pixel art. */
export function lightCanvas(radius: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = radius * 2;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(radius * 2, radius * 2);
  const levels = 7;
  for (let y = 0; y < radius * 2; y++)
    for (let x = 0; x < radius * 2; x++) {
      const d = Math.hypot(x + 0.5 - radius, y + 0.5 - radius) / radius;
      if (d >= 1) continue;
      const a = Math.pow(1 - d, 0.85) * 1.25;
      const threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const q = Math.min(1, Math.floor(a * levels + threshold) / levels);
      img.data[(y * radius * 2 + x) * 4 + 3] = q * 255;
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function disc(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) ctx.fillRect(x, y, 1, 1);
}

/** Sierp cięcia; trzy klatki, coraz cieńszy. halfArc to połowa kąta w radianach. */
function slash(scene: Phaser.Scene, key: string, halfArc: number): void {
  const S = 80, c = S / 2;
  sheet(scene, key, S, S, 3, (ctx, f) => {
    const outer = 33;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c;
        const d = Math.hypot(dx, dy), t = Math.abs(Math.atan2(dy, dx)) / halfArc;
        if (t >= 1 || d > outer) continue;
        const thick = (1 - t * t) * [13, 9, 4][f];
        const depth = outer - d;
        if (depth > thick) continue;
        ctx.fillStyle = depth < thick * 0.35 ? '#ffffff' : depth < thick * 0.7 ? '#dbe6e8' : '#8799a6';
        ctx.fillRect(x, y, 1, 1);
      }
  });
}

function props(scene: Phaser.Scene): void {
  // Kraty w drzwiach
  const bars = (ctx: Ctx, w: number, h: number) => {
    for (let x = 2; x < w; x += 5) {
      ctx.fillStyle = OUTLINE; ctx.fillRect(x - 1, 0, 4, h);
      ctx.fillStyle = '#4b5a6b'; ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = '#8799a6'; ctx.fillRect(x, 0, 1, h);
    }
    for (let y = 4; y < h; y += 9) {
      ctx.fillStyle = '#4b5a6b'; ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = '#8799a6'; ctx.fillRect(0, y, w, 1);
    }
  };
  make(scene, 'gate-n', 32, 26, (ctx) => bars(ctx, 32, 26));
  make(scene, 'gate-s', 32, 14, (ctx) => bars(ctx, 32, 14));
  make(scene, 'gate-e', 10, 32, (ctx) => bars(ctx, 10, 32));
  make(scene, 'gate-w', 10, 32, (ctx) => bars(ctx, 10, 32));
  // Brama bossa: czerwone, kolczaste pręty i złote rygle
  const spiked = (ctx: Ctx, w: number, h: number) => {
    for (let x = 1; x < w; x += 5) {
      ctx.fillStyle = OUTLINE; ctx.fillRect(x - 1, 0, 5, h);
      ctx.fillStyle = '#7a1f2b'; ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = '#c23a3a'; ctx.fillRect(x, 0, 1, h);
      for (let y = 1; y < h; y += 6) { ctx.fillStyle = '#c23a3a'; ctx.fillRect(x - 1, y, 5, 1); ctx.fillStyle = '#e8a93c'; ctx.fillRect(x + 1, y, 1, 1); }
    }
    for (let y = 3; y < h; y += 12) {
      ctx.fillStyle = OUTLINE; ctx.fillRect(0, y - 1, w, 5);
      ctx.fillStyle = '#a8702c'; ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = '#ffe9a3'; ctx.fillRect(0, y, w, 1);
    }
  };
  make(scene, 'gate-boss-n', 32, 26, (ctx) => spiked(ctx, 32, 26));
  make(scene, 'gate-boss-s', 32, 14, (ctx) => spiked(ctx, 32, 14));
  make(scene, 'gate-boss-e', 11, 32, (ctx) => spiked(ctx, 11, 32));
  make(scene, 'gate-boss-w', 11, 32, (ctx) => spiked(ctx, 11, 32));

  // Schody w dół
  make(scene, 'stairs', 40, 30, (ctx) => {
    ctx.fillStyle = '#6d6278'; ctx.fillRect(0, 0, 40, 30);
    ctx.fillStyle = '#857a90'; ctx.fillRect(0, 0, 40, 1);
    ctx.fillStyle = '#1f6f6b'; ctx.fillRect(2, 2, 36, 26);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ['#4b4257', '#3f374a', '#332b3e', '#272031', '#1a1523', '#0b0910'][i];
      ctx.fillRect(3 + i * 6, 3, 34 - i * 6, 24);
      ctx.fillStyle = 'rgba(95,224,196,0.25)'; ctx.fillRect(3 + i * 6, 3, 1, 24);
    }
  });

  // Krąg przywołania
  make(scene, 'rune', 24, 14, (ctx) => {
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 24; x++) {
        const d = Math.hypot((x - 11.5) / 11.5, (y - 6.5) / 6.5);
        if ((d < 1 && d > 0.8) || (d < 0.5 && d > 0.3)) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); }
      }
    ctx.fillRect(11, 2, 2, 10); ctx.fillRect(4, 6, 16, 2);
  });

  make(scene, 'orb', 11, 11, (ctx) => {
    disc(ctx, 5.5, 5.5, 5, '#43295f');
    disc(ctx, 5.5, 5.5, 4, '#a65fe0');
    disc(ctx, 5.5, 5.5, 2.4, '#ffd9ff');
  });
  const ball = (key: string, r: number, colors: [string, string, string]) => make(scene, key, r * 2 + 1, r * 2 + 1, (ctx) => {
    disc(ctx, r + 0.5, r + 0.5, r, colors[0]);
    disc(ctx, r + 0.5, r + 0.5, r * 0.75, colors[1]);
    disc(ctx, r + 0.5, r + 0.5, r * 0.42, colors[2]);
  });
  ball('shot-bolt', 4, ['#1f6f6b', '#5fe0c4', '#ffffff']);
  ball('shot-fireball', 7, ['#7a1f2b', '#e8752f', '#ffe9a3']);
  ball('shot-spirit', 5, ['#1f6f6b', '#8ff0dc', '#efe6d2']);
  // Smuga pchnięcia włócznią
  sheet(scene, 'thrust', 56, 9, 3, (ctx, f) => {
    for (let x = 0; x < 56; x++) {
      const t = x / 56, h = Math.round([4, 2.6, 1.2][f] * Math.sin(Math.PI * Math.pow(t, 1.8)));
      ctx.fillStyle = '#8799a6'; ctx.fillRect(x, 4 - h, 1, h * 2 + 1);
      if (h > 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, 5 - h, 1, h * 2 - 1); }
    }
  });
  make(scene, 'shadow', 16, 6, (ctx) => {
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 16; x++)
        if (Math.hypot((x - 7.5) / 8, (y - 2.5) / 3) <= 1) { ctx.fillStyle = 'rgba(5,3,8,0.5)'; ctx.fillRect(x, y, 1, 1); }
  });
  make(scene, 'px', 2, 2, (ctx) => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 2, 2); });
  make(scene, 'star', 5, 5, (ctx) => {
    ctx.fillStyle = '#ffe9a3'; ctx.fillRect(2, 0, 1, 5); ctx.fillRect(0, 2, 5, 1);
  });
  make(scene, 'glow', 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
  });
}

/** Kafelkująca się mgła: suma szumów o okresie równym rozmiarowi tekstury, w kilku stopniach. */
function fog(scene: Phaser.Scene): void {
  const S = 256;
  const rng = new Rng(4242);
  const layer = (cells: number) => {
    const v = Array.from({ length: cells * cells }, () => rng.next());
    const smooth = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const fx = (x / S) * cells, fy = (y / S) * cells;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
      const at = (cx: number, cy: number) => v[(cy % cells) * cells + (cx % cells)];
      const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx, bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
      return top * (1 - ty) + bottom * ty;
    };
  };
  const a = layer(4), b = layer(8), c = layer(18);
  make(scene, 'fog', S, S, (ctx) => {
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const n = a(x, y) * 0.5 + b(x, y) * 0.33 + c(x, y) * 0.17;
        const d = Math.max(0, Math.min(1, (n - 0.36) * 2.6));
        const q = Math.min(1, Math.floor(d * 6 + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 6);
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = q * 255;
      }
    ctx.putImageData(img, 0, 0);
  });
}

export function createTextures(scene: Phaser.Scene): void {
  addImages(scene);
  character(scene, 'hero', HERO);
  character(scene, 'skeleton', SKELETON);
  character(scene, 'cultist', CULTIST);
  character(scene, 'ghoul', GHOUL);
  for (const [key, rows] of Object.entries({ ...ITEMS, ...BOSS_ART })) if (!scene.textures.exists(key)) item(scene, key, rows);
  for (const [key, rows] of Object.entries(MAP_GLYPHS)) item(scene, `map-${key}`, rows);
  sheet(scene, 'torch', 9, 11, TORCH.length, (ctx, i) => drawArt(ctx, TORCH[i], 0, 9));
  slash(scene, 'slash', 1.15);
  slash(scene, 'slash-wide', 1.85);
  slash(scene, 'slash-small', 0.95);
  props(scene);
  createPropTextures(scene);
  fog(scene);
}
