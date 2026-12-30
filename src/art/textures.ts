import Phaser from 'phaser';
import { Rng } from '../core/rng';
import { make, sheet, type Ctx } from './canvas';
import { OUTLINE, PAL } from './palette';
import { bankTextures } from './banks';
import { addWeathered } from './decay';
import { addImages, imageOf } from './images';
import { ALERT, MAP_GLYPHS } from './sprites';

/** Draws one outlined frame into the context. */
function drawArt(ctx: Ctx, rows: string[], ox: number, w: number, outline = true): void {
  const filled = (x: number, y: number): boolean => {
    const ch = rows[y]?.[x];
    return ch !== undefined && ch !== ' ';
  };
  for (let y = 0; y < rows.length; y++)
    for (let x = 0; x < w; x++) {
      if (filled(x, y)) {
        const color = PAL[rows[y][x]];
        if (!color) throw new Error(`Unknown colour "${rows[y][x]}"`);
        ctx.fillStyle = color;
      } else if (outline && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) {
        ctx.fillStyle = OUTLINE;
      } else continue;
      ctx.fillRect(ox + x, y, 1, 1);
    }
}

function item(scene: Phaser.Scene, key: string, rows: string[], outline = true): void {
  const w = Math.max(...rows.map((r) => r.length)) + 1;
  make(scene, key, w, rows.length, (ctx) => drawArt(ctx, rows, 0, w, outline));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A circle of light with a stepped, dithered edge in pixel art style. */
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

/** Slash arc; three frames, each thinner. halfArc is half of the angle in radians. */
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
  // Summoning circle
  make(scene, 'rune', 24, 14, (ctx) => {
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 24; x++) {
        const d = Math.hypot((x - 11.5) / 11.5, (y - 6.5) / 6.5);
        if ((d < 1 && d > 0.8) || (d < 0.5 && d > 0.3)) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); }
      }
    ctx.fillRect(11, 2, 2, 10); ctx.fillRect(4, 6, 16, 2);
  });

  const ball = (key: string, r: number, colors: [string, string, string]) => make(scene, key, r * 2 + 1, r * 2 + 1, (ctx) => {
    disc(ctx, r + 0.5, r + 0.5, r, colors[0]);
    disc(ctx, r + 0.5, r + 0.5, r * 0.75, colors[1]);
    disc(ctx, r + 0.5, r + 0.5, r * 0.42, colors[2]);
  });
  ball('shot-bolt', 4, ['#1f6f6b', '#5fe0c4', '#ffffff']);
  ball('shot-surge', 6, ['#1f6f6b', '#8ff0dc', '#ffffff']);
  ball('shot-fireball', 7, ['#7a1f2b', '#e8752f', '#ffe9a3']);
  ball('shot-spirit', 5, ['#1f6f6b', '#8ff0dc', '#efe6d2']);
  // Fire left by a dodge: three tongues that lick up and down
  sheet(scene, 'flame', 28, 36, 4, (ctx, f) => {
    for (let x = 0; x < 28; x++) {
      const t = (x - 13.5) / 14, dome = Math.pow(1 - t * t, 0.7), lick = 0.62 + 0.24 * Math.sin(x * 0.72 + f * 1.57) + 0.14 * Math.sin(x * 1.3 - f * 3.14);
      ['#a02c34', '#d0702f', '#e8a93c', '#ffe9a3'].forEach((color, i) => {
        const h = Math.round(34 * dome * lick * (1 - i * 0.24) - i * 1.5);
        if (h < 2 || Math.abs(t) > 1 - i * 0.2) return;
        ctx.fillStyle = color;
        ctx.fillRect(x, 36 - h, 1, h);
      });
    }
  });
  // Spear thrust streak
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
  // Darker and with a soft edge: things on the floor are small and must stand out
  make(scene, 'item-shadow', 16, 7, (ctx) => {
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot((x - 7.5) / 8, (y - 3) / 3.5);
        if (d <= 1) { ctx.fillStyle = `rgba(3,2,6,${d > 0.72 ? 0.4 : 0.75})`; ctx.fillRect(x, y, 1, 1); }
      }
  });
  // A ring on the water
  make(scene, 'ripple', 26, 14, (ctx) => {
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 26; x++) {
        const d = Math.hypot((x - 12.5) / 13, (y - 6.5) / 7);
        if (d < 1 && d > 0.84) { ctx.fillStyle = d > 0.92 ? '#8fc0d8' : '#5a90ae'; ctx.fillRect(x, y, 1, 1); }
      }
  });
  make(scene, 'px', 2, 2, (ctx) => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 2, 2); });
  // Where the hero aims without a mouse: four corners
  make(scene, 'aim', 11, 11, (ctx) => {
    for (const [inner, size] of [[0, 4], [1, 2]]) {
      ctx.fillStyle = inner ? '#ffe9a3' : '#0b0910';
      for (const x of [0, 10]) for (const y of [0, 10]) {
        const dx = x ? -1 : 1, dy = y ? -1 : 1;
        for (let i = inner; i <= size; i++) { ctx.fillRect(x + dx * i, y + dy * inner, 1, 1); ctx.fillRect(x + dx * inner, y + dy * i, 1, 1); }
      }
    }
  });
  make(scene, 'star', 5, 5, (ctx) => {
    ctx.fillStyle = '#ffe9a3'; ctx.fillRect(2, 0, 1, 5); ctx.fillRect(0, 2, 5, 1);
  });
  make(scene, 'glow', 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
  });
}

/** Tiling fog: bent noise whose period equals the texture size, in a few steps. */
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
  const a = layer(4), b = layer(8), c = layer(18), bend = layer(3), sway = layer(5), wrap = (v: number) => ((v % S) + S) % S;
  make(scene, 'fog', S, S, (ctx) => {
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        // Bending the noise with another noise turns round blobs into torn wisps.
        const u = wrap(x + (bend(x, y) - 0.5) * 110), v = wrap(y * 2 + (sway(x, y) - 0.5) * 90);
        const n = a(u, v) * 0.45 + b(u, v) * 0.35 + c(u, v) * 0.2;
        const d = Math.max(0, Math.min(1, (n - 0.38) * 2.9));
        const q = Math.min(1, Math.floor(d * 6 + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 6);
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = q * 255;
      }
    ctx.putImageData(img, 0, 0);
  });
}

/** A puddle of molten metal with a crust along its edge, cut out of the texture of metal. */
function metal(scene: Phaser.Scene): void {
  const w = 72, h = 48;
  sheet(scene, 'metal-puddle', w, h, 2, (ctx, i) => {
    const edge = (x: number, y: number) => {
      const dx = (x + 0.5 - w / 2) / (w / 2 - 1), dy = (y + 0.5 - h / 2) / (h / 2 - 1), a = Math.atan2(dy, dx);
      return Math.hypot(dx, dy) - (0.9 + 0.055 * Math.sin(a * 5 + 1) + 0.045 * Math.sin(a * 9 + 2 + i));
    };
    ctx.drawImage(imageOf('metal'), i * 17, i * 29, w, h - i * 10, 0, 0, w, h);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const d = edge(x, y);
      if (d > 0) ctx.clearRect(x, y, 2, 2);
      else if (d > -0.17) { ctx.fillStyle = d > -0.09 ? '#1d1417' : '#7a2c18'; ctx.fillRect(x, y, 2, 2); }
    }
  });
}

export function createTextures(scene: Phaser.Scene): void {
  addImages(scene);
  addWeathered(scene);
  item(scene, 'alert', ALERT);
  for (const [key, rows] of Object.entries(MAP_GLYPHS)) item(scene, `map-${key}`, rows);
  slash(scene, 'slash', 1.15);
  slash(scene, 'slash-wide', 1.85);
  slash(scene, 'slash-small', 0.95);
  props(scene);
  metal(scene);
  bankTextures(scene);
  fog(scene);
}
