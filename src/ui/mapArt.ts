import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { make, type Ctx } from '../art/canvas';
import type { MapLook } from '../world/map';
import { drawFrame } from './frames';

/** Everything on the map is drawn like the rest of the interface: 1 drawing pixel is 2 screen pixels. */
export const PX = 2;
/** Room around a drawing of a room for whatever sticks out of its frame. */
const RIM = 6;
const DARK = '#07050b', INK = '#4a2f1a';

interface Colours { frame: [light: string, middle: string, shadow: string]; floor: [stone: string, joint: string, light: string] }
/** Every special room has a colour of its own; ORNAMENTS below give each a frame of its own. */
const COLOURS: Record<MapLook, Colours> = {
  plain: { frame: ['#a99db0', '#6d5f7c', '#40354e'], floor: ['#4b4257', '#3a3244', '#5a5067'] },
  start: { frame: ['#c3e08a', '#739a48', '#3c5628'], floor: ['#3d4a34', '#2e3827', '#4c5c40'] },
  final: { frame: ['#ff8a78', '#b8303a', '#5e1420'], floor: ['#4a1822', '#360f18', '#5f1f2b'] },
  armory: { frame: ['#cfe4f2', '#7497b2', '#3a5268'], floor: ['#33424f', '#25313c', '#405262'] },
  shop: { frame: ['#ffe08a', '#c8922e', '#6d4716'], floor: ['#4d3820', '#3a2916', '#5f4729'] },
  grimoire: { frame: ['#a9bcff', '#5468d6', '#29347e'], floor: ['#262d5c', '#1b2045', '#333c74'] },
  arena: { frame: ['#e8b48c', '#a8623c', '#5a3018'], floor: ['#561a1e', '#3f1114', '#6b2428'] },
  vat: { frame: ['#ffd27a', '#ee7422', '#86300e'], floor: ['#54290f', '#3e1c08', '#6b3816'] },
  penance: { frame: ['#e6b8c4', '#94485e', '#48202e'], floor: ['#33161f', '#240e15', '#431f2a'] },
  witch: { frame: ['#e2b4ff', '#9850d2', '#4c2378'], floor: ['#341c50', '#26133c', '#442768'] },
  cleric: { frame: ['#fffdf0', '#e2d298', '#8e7c48'], floor: ['#5a5440', '#454031', '#6d6650'] },
  secret: { frame: ['#a8ccba', '#577d6b', '#2b4438'], floor: ['#48605a', '#364a44', '#587168'] },
};

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Draws what makes the frame of a large room its own. x, y, w and h are the outer edge of the frame. */
type Ornament = (ctx: Ctx, x: number, y: number, w: number, h: number, [light, middle, shadow]: Colours['frame'], rng: Rng) => void;

const corners = (x: number, y: number, w: number, h: number, size: number): [number, number][] => [[x, y], [x + w - size, y], [x, y + h - size], [x + w - size, y + h - size]];
/** The same small drawing in all four corners, turned towards the middle. */
function inCorners(x: number, y: number, w: number, h: number, dots: readonly [number, number][], dot: (px: number, py: number) => void): void {
  for (const [dx, dy] of dots) for (const right of [0, 1]) for (const low of [0, 1]) dot(right ? x + w - 1 - dx : x + dx, low ? y + h - 1 - dy : y + dy);
}

const ORNAMENTS: Partial<Record<MapLook, Ornament>> = {
  /** Two stone posts and a lintel: this is where the stairs come down. */
  start: (ctx, x, y, w, h, [light, middle, shadow]) => {
    for (const px of [x - 2, x + w - 5]) {
      rect(ctx, DARK, px - 1, y - 3, 9, h + 6);
      rect(ctx, middle, px, y - 2, 7, h + 4);
      rect(ctx, light, px, y - 2, 2, h + 4);
      rect(ctx, shadow, px + 5, y - 2, 2, h + 4);
      for (let i = 6; i < h; i += 9) rect(ctx, shadow, px, y + i, 7, 1);
    }
  },
  /** Spikes all around, and a pair of horns on top. */
  final: (ctx, x, y, w, h, [light, middle, shadow]) => {
    const spike = (px: number, py: number, dx: number, dy: number) => [5, 3, 1].forEach((wide, i) => {
      const r = (wide - 1) / 2, cx = px + dx * i, cy = py + dy * i;
      rect(ctx, DARK, cx - (dy ? r + 1 : 0), cy - (dx ? r + 1 : 0), dy ? wide + 2 : 1, dx ? wide + 2 : 1);
      rect(ctx, i === 2 ? light : middle, cx - (dy ? r : 0), cy - (dx ? r : 0), dy ? wide : 1, dx ? wide : 1);
    });
    for (let i = 14; i < w - 10; i += 10) { if (Math.abs(i - w / 2) > 9) spike(x + i, y - 1, 0, -1); spike(x + i, y + h, 0, 1); }
    for (let i = 9; i < h - 6; i += 10) { spike(x - 1, y + i, -1, 0); spike(x + w, y + i, 1, 0); }
    for (const [cx, cy] of corners(x - 1, y - 1, w + 2, h + 2, 8)) { rect(ctx, DARK, cx, cy, 8, 8); rect(ctx, middle, cx + 1, cy + 1, 6, 6); rect(ctx, light, cx + 1, cy + 1, 6, 1); rect(ctx, shadow, cx + 1, cy + 6, 6, 1); rect(ctx, '#ffd9a0', cx + 3, cy + 3, 2, 2); }
  },
  /** Steel plates with rivets, as on a shield. */
  armory: (ctx, x, y, w, h, [light, middle, shadow]) => {
    for (const [cx, cy] of corners(x - 1, y - 1, w + 2, h + 2, 11)) { rect(ctx, DARK, cx, cy, 11, 11); rect(ctx, middle, cx + 1, cy + 1, 9, 9); rect(ctx, light, cx + 1, cy + 1, 9, 1); rect(ctx, light, cx + 1, cy + 1, 1, 9); rect(ctx, shadow, cx + 1, cy + 9, 9, 1); rect(ctx, DARK, cx + 4, cy + 4, 4, 4); rect(ctx, light, cx + 4, cy + 4, 2, 2); }
    for (let i = 18; i < w - 14; i += 8) for (const py of [y, y + h - 3]) { rect(ctx, DARK, x + i, py, 3, 3); rect(ctx, light, x + i, py, 2, 2); }
  },
  /** An awning over the counter. */
  shop: (ctx, x, y, w) => {
    rect(ctx, DARK, x - 3, y - 5, w + 6, 11);
    for (let i = 0; i * 7 < w + 4; i++) {
      const px = x - 2 + i * 7, wide = Math.min(7, x + w + 2 - px), [a, b] = i % 2 ? ['#f6e7c0', '#c7ae7c'] : ['#c8453a', '#8a2626'];
      rect(ctx, a, px, y - 4, wide, 7);
      rect(ctx, b, px, y + 1, wide, 2);
      if (wide > 4) { rect(ctx, DARK, px, y + 6, wide, 2); rect(ctx, a, px + 1, y + 3, wide - 2, 2); rect(ctx, b, px + 2, y + 5, wide - 4, 1); }
    }
    rect(ctx, '#ffffff', x - 2, y - 4, w + 4, 1);
  },
  /** Shelves with the backs of books along both sides. */
  grimoire: (ctx, x, y, w, h, [light, middle], rng) => {
    const backs = ['#c8453a', '#e0a63c', '#5fae9c', '#a9bcff', '#8a5ac0', '#d8c9a4'];
    for (const px of [x + 4, x + w - 10]) for (let py = y + 4; py < y + h - 5; ) {
      const thick = Math.min(rng.int(2, 4), y + h - 5 - py), back = rng.pick(backs), long = rng.int(4, 6);
      rect(ctx, DARK, px, py, 6, thick + 1);
      rect(ctx, back, px === x + 4 ? px : px + 6 - long, py, long, thick);
      py += thick + 1;
    }
    for (const [cx, cy] of corners(x, y, w, h, 5)) { rect(ctx, light, cx, cy, 5, 5); rect(ctx, middle, cx + 1, cy + 1, 3, 3); rect(ctx, '#ffe9a3', cx + 2, cy + 2, 1, 1); }
  },
  /** A chain instead of a frame. */
  arena: (ctx, x, y, w, h, [light, middle, shadow]) => {
    const link = (px: number, py: number, flat: boolean, lying: boolean) => {
      const [lw, lh] = lying ? [8, flat ? 2 : 5] : [flat ? 2 : 5, 8];
      const ox = lying ? px : px - lw / 2 + 1.5, oy = lying ? py - lh / 2 + 1.5 : py;
      const [fx, fy] = [Math.round(ox), Math.round(oy)];
      rect(ctx, DARK, fx - 1, fy - 1, lw + 2, lh + 2);
      rect(ctx, middle, fx, fy, lw, lh);
      rect(ctx, light, fx, fy, lw, 1);
      if (!flat) { rect(ctx, shadow, fx, fy + lh - 1, lw, 1); rect(ctx, DARK, fx + 2, fy + 2, Math.max(1, lw - 4), Math.max(1, lh - 4)); }
    };
    for (let i = 0, px = x + 2; px < x + w - 8; px += 7, i++) for (const py of [y, y + h - 3]) link(px, py, i % 2 === 1, true);
    for (let i = 0, py = y + 2; py < y + h - 8; py += 7, i++) for (const px of [x, x + w - 3]) link(px, py, i % 2 === 1, false);
    for (const [cx, cy] of corners(x - 2, y - 2, w + 4, h + 4, 9)) { rect(ctx, DARK, cx, cy, 9, 9); rect(ctx, '#b8303a', cx + 1, cy + 1, 7, 7); rect(ctx, '#ff8a78', cx + 1, cy + 1, 7, 1); rect(ctx, '#5e1420', cx + 1, cy + 7, 7, 1); rect(ctx, light, cx + 3, cy + 3, 3, 3); }
  },
  /** Metal runs over the edge. */
  vat: (ctx, x, y, w, h, [light, middle, shadow], rng) => {
    rect(ctx, DARK, x - 2, y - 3, w + 4, 8);
    rect(ctx, middle, x - 1, y - 2, w + 2, 6);
    rect(ctx, light, x - 1, y - 2, w + 2, 2);
    for (let px = x + 1; px < x + w - 4; px += rng.int(5, 8)) {
      const long = rng.int(3, 15);
      rect(ctx, DARK, px - 1, y + 4, 5, long + 2);
      rect(ctx, middle, px, y + 3, 3, long + 1);
      rect(ctx, light, px, y + 3, 1, long);
      rect(ctx, '#fff3b8', px + 1, y + 2 + long, 1, 1);
    }
    ctx.globalAlpha = 0.45;
    rect(ctx, shadow, x + 4, y + h - 9, w - 8, 5);
    rect(ctx, middle, x + 4, y + h - 6, w - 8, 2);
    ctx.globalAlpha = 1;
  },
  /** Thorns wound around iron. */
  penance: (ctx, x, y, w, h, [light, middle, shadow]) => {
    const vine = (length: number, at: (i: number, off: number) => [number, number]) => {
      for (let i = 0; i < length; i++) {
        const wave = Math.round(Math.sin(i * 0.55) * 2);
        const [px, py] = at(i, wave);
        rect(ctx, DARK, px - 1, py - 1, 3, 3);
      }
      for (let i = 0; i < length; i++) {
        const wave = Math.round(Math.sin(i * 0.55) * 2), [px, py] = at(i, wave);
        rect(ctx, wave > 0 ? middle : light, px, py, 1, 1);
        if (i % 7 === 3) { const out = i % 14 === 3 ? 1 : -1; for (const n of [1, 2, 3]) { const [tx, ty] = at(i, wave + out * n); rect(ctx, n === 3 ? '#ffffff' : shadow, tx, ty, 1, 1); } }
      }
    };
    vine(w + 2, (i, off) => [x - 1 + i, y + 1 + off]);
    vine(w + 2, (i, off) => [x - 1 + i, y + h - 2 + off]);
    vine(h, (i, off) => [x + 1 + off, y + i]);
    vine(h, (i, off) => [x + w - 2 + off, y + i]);
  },
  /** Moons in the corners and stars between them. */
  witch: (ctx, x, y, w, h, [light, middle]) => {
    for (const [cx, cy] of corners(x - 2, y - 2, w + 4, h + 4, 11)) {
      const right = cx > x + w / 2;
      rect(ctx, DARK, cx + 2, cy, 7, 11); rect(ctx, DARK, cx, cy + 2, 11, 7); rect(ctx, DARK, cx + 1, cy + 1, 9, 9);
      rect(ctx, light, cx + 3, cy + 1, 5, 9); rect(ctx, light, cx + 1, cy + 3, 9, 5); rect(ctx, light, cx + 2, cy + 2, 7, 7);
      const bite = right ? cx + 1 : cx + 4;
      rect(ctx, '#26133c', bite + 1, cy + 2, 4, 7); rect(ctx, '#26133c', bite, cy + 3, 6, 5);
    }
    for (const [i, py] of [[0.3, y - 3], [0.7, y - 3], [0.5, y + h + 1], [0.24, y + h + 1], [0.76, y + h + 1]] as const) {
      const px = Math.round(x + w * i);
      rect(ctx, DARK, px - 2, py - 1, 5, 4); rect(ctx, DARK, px - 1, py - 2, 3, 6);
      rect(ctx, middle, px - 1, py, 3, 1); rect(ctx, middle, px, py - 1, 1, 3); rect(ctx, '#ffffff', px, py, 1, 1);
    }
  },
  /** A halo above and golden lilies in the corners. */
  cleric: (ctx, x, y, w, h, [light, middle, shadow]) => {
    const cx = Math.round(x + w / 2);
    for (const [px, wide] of [[-7, 2], [7, 2]] as const) rect(ctx, DARK, cx + px - 1, y - 4, wide + 1, 4);
    rect(ctx, DARK, cx - 6, y - 6, 13, 7);
    rect(ctx, '#ffe07a', cx - 5, y - 5, 11, 1); rect(ctx, '#ffe07a', cx - 6, y - 4, 2, 2); rect(ctx, '#ffe07a', cx + 5, y - 4, 2, 2); rect(ctx, '#d9a63a', cx - 5, y - 2, 11, 1);
    const lily: [number, number][] = [[4, 4], [5, 4], [6, 4], [7, 5], [8, 5], [4, 5], [4, 6], [5, 7], [5, 8], [5, 5], [6, 6], [7, 7]];
    inCorners(x, y, w, h, lily, (px, py) => rect(ctx, middle, px, py, 1, 1));
    for (const [px, py] of corners(x - 1, y - 1, w + 2, h + 2, 6)) { rect(ctx, DARK, px, py, 6, 6); rect(ctx, light, px + 1, py + 1, 4, 4); rect(ctx, shadow, px + 1, py + 4, 4, 1); rect(ctx, '#e0b84a', px + 2, py + 2, 2, 2); }
  },
  /** Bricks are missing, and a crack runs through what is left. */
  secret: (ctx, x, y, w, h, [light, , shadow], rng) => {
    for (let i = 0; i < 9; i++) {
      const lying = rng.chance(0.6), long = rng.int(4, 9);
      if (lying) rect(ctx, DARK, x + rng.int(4, w - 14), rng.chance(0.5) ? y - 1 : y + h - 3, long, 4); else rect(ctx, DARK, rng.chance(0.5) ? x - 1 : x + w - 3, y + rng.int(4, h - 14), 4, long);
    }
    for (const top of [true, false]) {
      let px = x + (top ? rng.int(10, 18) : w - rng.int(12, 20)), py = top ? y + 3 : y + h - 4;
      for (let i = 0; i < 13; i++) { rect(ctx, DARK, px, py, 2, 1); if (i % 4 === 1) rect(ctx, light, px + 2, py, 1, 1); px += rng.int(-1, 2) * (top ? 1 : -1); py += top ? 1 : -1; }
    }
    for (let i = 0; i < 6; i++) rect(ctx, shadow, x + rng.int(5, w - 8), y + h - rng.int(6, 8), 2, 2);
  },
};

/** A room seen from above. seen: the hero has been inside, so its floor is lit; otherwise only the frame is known. */
function drawRoom(ctx: Ctx, w: number, h: number, look: MapLook, seen: boolean): void {
  const { frame, floor } = COLOURS[look], [light, middle, shadow] = frame, [stone, joint, shine] = floor;
  const large = w > 50, thick = large ? 3 : w > 24 ? 2 : 1, x = RIM, y = RIM, rng = new Rng(w * 31 + look.length * 97 + look.charCodeAt(0));
  rect(ctx, DARK, x, y - 1, w, h + 2);
  rect(ctx, DARK, x - 1, y, w + 2, h);
  rect(ctx, middle, x, y, w, h);
  rect(ctx, light, x, y, w, 1);
  rect(ctx, light, x, y, 1, h);
  rect(ctx, shadow, x, y + h - 1, w, 1);
  rect(ctx, shadow, x + w - 1, y, 1, h);
  const fx = x + thick, fy = y + thick, fw = w - 2 * thick, fh = h - 2 * thick;
  rect(ctx, DARK, fx, fy, fw, fh);
  if (!seen) { ctx.globalAlpha = 0.55; rect(ctx, joint, fx + 1, fy + 1, fw - 2, fh - 2); ctx.globalAlpha = 1; }
  if (seen) {
    const tile = large ? 9 : 6;
    rect(ctx, joint, fx + 1, fy + 1, fw - 2, fh - 2);
    for (let ty = 0; ty * tile < fh - 2; ty++) for (let tx = 0; tx * tile < fw - 2; tx++) {
      const px = fx + 1 + tx * tile, py = fy + 1 + ty * tile, tw = Math.min(tile - 1, fx + fw - 1 - px), th = Math.min(tile - 1, fy + fh - 1 - py);
      if (tw < 1 || th < 1) continue;
      rect(ctx, rng.chance(0.22) ? shine : stone, px, py, tw, th);
      if (large && rng.chance(0.3)) rect(ctx, joint, px + rng.int(1, Math.max(1, tw - 3)), py + rng.int(1, Math.max(1, th - 2)), Math.min(2, tw), 1);
    }
    // Light from the lamp: brighter towards the top, darker by the walls
    ctx.globalAlpha = 0.28;
    rect(ctx, DARK, fx + 1, fy + fh - (large ? 6 : 2), fw - 2, large ? 5 : 1);
    rect(ctx, DARK, fx + 1, fy + 1, large ? 3 : 1, fh - 2);
    rect(ctx, DARK, fx + fw - (large ? 4 : 2), fy + 1, large ? 3 : 1, fh - 2);
    ctx.globalAlpha = 1;
  } else {
    // Nobody has lit this one yet: only strokes of a pencil
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = stone;
    for (let py = 1; py < fh - 1; py++) for (let px = 1; px < fw - 1; px++) if ((px + py) % (large ? 6 : 4) === 0) ctx.fillRect(fx + px, fy + py, 1, 1);
    ctx.globalAlpha = 1;
  }
  if (large) ORNAMENTS[look]?.(ctx, x, y, w, h, frame, rng);
}

/** What is known only from the Map: a dashed line and nothing inside. */
function drawOutline(ctx: Ctx, w: number, h: number, paper: boolean): void {
  const line = paper ? INK : '#7d6c84', dash = w > 50 ? 5 : 3;
  ctx.globalAlpha = paper ? 0.1 : 0.3;
  rect(ctx, paper ? INK : DARK, RIM, RIM, w, h);
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < w; i += dash * 2) for (const y of [RIM, RIM + h - 1]) rect(ctx, line, RIM + i, y, Math.min(dash, w - i), 1);
  for (let i = 0; i < h; i += dash * 2) for (const x of [RIM, RIM + w - 1]) rect(ctx, line, x, RIM + i, 1, Math.min(dash, h - i));
  ctx.globalAlpha = 1;
}

const once = (scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): string => {
  if (!scene.textures.exists(key)) make(scene, key, w, h, draw);
  return key;
};

/** The drawing of a room; w and h are its size on the screen. */
export function roomArt(scene: Phaser.Scene, w: number, h: number, look: MapLook, state: 'seen' | 'known' | 'outline', paper: boolean): string {
  const aw = w / PX, ah = h / PX;
  return state === 'outline' ? once(scene, `room-${w}-outline-${paper}`, aw + 2 * RIM, ah + 2 * RIM, (ctx) => drawOutline(ctx, aw, ah, paper))
    : once(scene, `room-${w}-${look}-${state}`, aw + 2 * RIM, ah + 2 * RIM, (ctx) => drawRoom(ctx, aw, ah, look, state === 'seen'));
}

/** Golden brackets around the room where the hero is. */
export function hereArt(scene: Phaser.Scene, w: number, h: number): string {
  const aw = w / PX, ah = h / PX, large = aw > 50, off = large ? 0 : RIM - 2, arm = large ? 13 : 5, thick = large ? 3 : 2;
  return once(scene, `room-${w}-here`, aw + 2 * RIM, ah + 2 * RIM, (ctx) => {
    const W = aw + 2 * RIM - 2 * off, H = ah + 2 * RIM - 2 * off;
    for (const right of [0, 1]) for (const low of [0, 1]) {
      const piece = (color: string, inset: number, bw: number, bh: number) => rect(ctx, color, off + (right ? W - inset - bw : inset), off + (low ? H - inset - bh : inset), bw, bh);
      piece(DARK, 0, arm + 1, thick + 1); piece(DARK, 0, thick + 1, arm + 1);
      piece('#e8a93c', 0, arm, thick); piece('#e8a93c', 0, thick, arm);
      piece('#ffe9a3', 0, arm, 1); piece('#ffe9a3', 0, 1, arm);
    }
  });
}

/** A passage between two rooms, lying or standing. */
export function hallArt(scene: Phaser.Scene, gap: number, wide: number, lying: boolean, paper: boolean): string {
  // It reaches under both frames, so nothing shows between them; on the small maps it lies on top and covers only their dark edges
  const long = gap / PX + (wide > 20 ? 4 : 2), across = wide / PX;
  return once(scene, `hall-${gap}-${wide}-${lying}-${paper}`, lying ? long : across, lying ? across : long, (ctx) => {
    const bar = (color: string, at: number, size: number) => (lying ? rect(ctx, color, 0, at, long, size) : rect(ctx, color, at, 0, size, long));
    bar(DARK, 0, across);
    bar('#6d5f7c', 1, across - 2);
    if (across > 8) { bar('#4b4257', 3, across - 6); for (let i = 2; i < long; i += 4) if (lying) rect(ctx, '#3a3244', i, 3, 1, across - 6); else rect(ctx, '#3a3244', 3, i, across - 6, 1); }
    bar('#a99db0', 1, 1);
  });
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
type Ramp = readonly (readonly [number, number, number])[];
const PAPER: Ramp = [[74, 46, 26], [104, 70, 40], [136, 97, 57], [163, 122, 74], [184, 144, 92], [199, 161, 108], [210, 175, 122]];
const LEATHER: Ramp = [[18, 12, 10], [28, 19, 16], [38, 27, 21], [47, 34, 26], [56, 41, 31]];

/** Smooth random hills between 0 and 1. */
function hills(rng: Rng, w: number, h: number, cell: number): (x: number, y: number) => number {
  const cols = Math.ceil(w / cell) + 2, peaks = Array.from({ length: cols * (Math.ceil(h / cell) + 2) }, () => rng.next());
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell), tx = ease(x / cell - gx), ty = ease(y / cell - gy), at = (i: number, j: number) => peaks[(gy + j) * cols + gx + i];
    return (at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty;
  };
}

/** Old paper: blotches, darker towards the edges. torn: how deep the upper and the lower edge are eaten away. */
function drawPaper(ctx: Ctx, w: number, h: number, ramp: Ramp, seed: number, torn: number): void {
  const rng = new Rng(seed), wide = hills(rng, w, h, 70), middle = hills(rng, w, h, 23), fine = hills(rng, w, h, 5), up = hills(rng, w, 1, 11), down = hills(rng, w, 1, 11), nick = hills(rng, w, 1, 3);
  const img = ctx.createImageData(w, h), top = ramp.length - 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const over = y - (up(x, 0) * 0.7 + nick(x, 0) * 0.3) * torn, under = h - 1 - y - (down(x, 0) * 0.7 + nick(x, 0) * 0.3) * torn;
    if (over < 0 || under < 0) continue;
    const edge = Math.min(over, under, 40 + Math.min(x, w - 1 - x)), burnt = torn ? Math.max(0, 1 - edge / 16) ** 1.5 * 0.75 : 0;
    const far = Math.max(0, Math.hypot((x / w - 0.5) * 1.5, (y / h - 0.5) * 1.5) - 0.45) * 0.55;
    const tone = Math.max(0, Math.min(1, 0.5 + wide(x, y) * 0.42 + middle(x, y) * 0.22 + fine(x, y) * 0.12 - burnt - far)) * top;
    const step = Math.min(top, Math.floor(tone + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 * 0.55 + 0.2)), i = (y * w + x) * 4, [r, g, b] = ramp[edge < 1 && torn ? 0 : step];
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/** The wind rose in the corner of the map. */
function drawRose(ctx: Ctx, cx: number, cy: number, r: number): void {
  const dot = (x: number, y: number) => ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  ctx.fillStyle = INK;
  for (let a = 0; a < 360; a += 1.5) { dot(cx + Math.cos((a * Math.PI) / 180) * r * 0.72, cy + Math.sin((a * Math.PI) / 180) * r * 0.72); if (a % 12 < 6) dot(cx + Math.cos((a * Math.PI) / 180) * r * 0.62, cy + Math.sin((a * Math.PI) / 180) * r * 0.62); }
  const ray = (angle: number, long: number, wide: number, color: string) => {
    for (let i = 0; i <= long; i += 0.5) for (let j = -1; j <= 1; j += 0.1) {
      const half = wide * (1 - i / long), x = cx + Math.cos(angle) * i - Math.sin(angle) * j * half, y = cy + Math.sin(angle) * i + Math.cos(angle) * j * half;
      ctx.fillStyle = j < 0 ? color : INK;
      dot(x, y);
    }
  };
  for (let i = 0; i < 4; i++) ray(Math.PI / 4 + (i * Math.PI) / 2, r * 0.55, 3, '#a9814e');
  for (let i = 0; i < 4; i++) ray((i * Math.PI) / 2, i === 3 ? r : r * 0.86, 4, i === 3 ? '#9c2f28' : '#c9a56c');
  rect(ctx, INK, cx - 2, cy - 2, 5, 5);
  rect(ctx, '#d8b878', cx - 1, cy - 1, 3, 3);
}

/** The sheet of the large map, with a border drawn in ink. w and h on the screen. */
export function sheetArt(scene: Phaser.Scene, w: number, h: number): string {
  const aw = w / PX, ah = h / PX;
  return once(scene, 'map-sheet', aw, ah, (ctx) => {
    drawPaper(ctx, aw, ah, PAPER, 41, 7);
    const rng = new Rng(5), x = 17, y = 17, iw = aw - 34, ih = ah - 34;
    // Folds, and the ring of a mug that somebody put down here
    ctx.globalAlpha = 0.13;
    for (const f of [0.25, 0.5, 0.75]) { rect(ctx, '#2a1608', Math.round(aw * f), 6, 1, ah - 12); rect(ctx, '#fff0cc', Math.round(aw * f) + 1, 6, 1, ah - 12); }
    rect(ctx, '#2a1608', 0, Math.round(ah / 2), aw, 1);
    ctx.fillStyle = '#5a2c10';
    for (let a = 0; a < 360; a += 0.8) for (const r of [25, 26, 28]) if (hazy(a, r)) ctx.fillRect(Math.round(aw - 78 + Math.cos((a * Math.PI) / 180) * r), Math.round(ah - 132 + Math.sin((a * Math.PI) / 180) * r), 1, 1);
    ctx.globalAlpha = 1;
    const line = (color: string, inset: number, alpha: number) => {
      ctx.globalAlpha = alpha;
      const [bx, by, bw, bh] = [x + inset, y + inset, iw - 2 * inset, ih - 2 * inset];
      rect(ctx, color, bx + 7, by, bw - 14, 1); rect(ctx, color, bx + 7, by + bh - 1, bw - 14, 1); rect(ctx, color, bx, by + 7, 1, bh - 14); rect(ctx, color, bx + bw - 1, by + 7, 1, bh - 14);
      ctx.globalAlpha = 1;
    };
    line(INK, 0, 0.9); line(INK, 1, 0.5); line(INK, 4, 0.55);
    // Knots in the corners
    ctx.fillStyle = INK;
    const curl: [number, number][] = [[4, 0], [3, 1], [5, 1], [2, 2], [6, 2], [1, 3], [7, 3], [0, 4], [8, 4], [1, 5], [7, 5], [2, 6], [6, 6], [3, 7], [5, 7], [4, 8], [4, 3], [3, 4], [4, 4], [5, 4], [4, 5], [8, 8], [9, 9], [10, 10], [9, 8], [8, 9], [12, 12]];
    inCorners(x, y, iw, ih, curl, (px, py) => ctx.fillRect(px, py, 1, 1));
    ctx.globalAlpha = 0.8;
    drawRose(ctx, 51, 60, 26);
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 26; i++) rect(ctx, INK, rng.int(24, aw - 24), rng.int(24, ah - 24), rng.int(1, 2), 1);
    ctx.globalAlpha = 1;
  });
}
const hazy = (a: number, r: number): boolean => Math.sin(a * 0.05 + r) + Math.sin(a * 0.13) > -0.5;

/** One of the two rollers the sheet is wound on; the paper is on its right side. h: of the sheet, on the screen. */
export const ROLLER = { w: 56, over: 26 };
export function rollerArt(scene: Phaser.Scene, h: number): string {
  const w = ROLLER.w / PX, tall = h / PX + 2 * (ROLLER.over / PX);
  return once(scene, 'map-roller', w, tall, (ctx) => {
    // The shadow it throws on the paper
    for (const [i, a] of [[0, 0.4], [1, 0.28], [2, 0.18], [3, 0.1]] as const) { ctx.globalAlpha = a; rect(ctx, '#1a0c04', 20 + i * 2, 16, 2, tall - 32); }
    ctx.globalAlpha = 1;
    // Wound paper
    rect(ctx, DARK, 3, 13, 17, tall - 26);
    [['#6b4726', 1], ['#9a7244', 2], ['#c7a16c', 3], ['#d8b780', 3], ['#b98f58', 3], ['#8c6338', 2], ['#5a3a1e', 1]].reduce((x, [color, wide]) => { rect(ctx, color as string, x, 14, wide as number, tall - 28); return x + (wide as number); }, 4);
    const rng = new Rng(9);
    for (let y = 18; y < tall - 20; y += rng.int(6, 22)) { ctx.globalAlpha = 0.3; rect(ctx, '#5a3a1e', rng.int(6, 14), y, rng.int(2, 5), 1); }
    ctx.globalAlpha = 1;
    // Wooden ends with golden caps
    for (const low of [false, true]) {
      const at = (y: number, size: number) => (low ? tall - y - size : y);
      rect(ctx, DARK, 6, at(0, 13), 11, 13); rect(ctx, DARK, 4, at(8, 6), 15, 6);
      rect(ctx, '#8a5a22', 7, at(1, 5), 9, 5); rect(ctx, '#e8a93c', 8, at(1, 5), 6, 5); rect(ctx, '#ffe9a3', 9, at(2, 3), 2, 3);
      rect(ctx, '#3f2412', 8, at(6, 3), 7, 3); rect(ctx, '#7a4a26', 9, at(6, 3), 3, 3);
      rect(ctx, '#8a5a22', 5, at(9, 4), 13, 4); rect(ctx, '#e8a93c', 6, at(9, 4), 9, 4); rect(ctx, '#ffe9a3', 8, at(9, 4), 3, 4);
    }
  });
}

/** The frame of the small map, lined with dark leather. */
export function leatherPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const key = once(scene, `map-leather-${w}x${h}`, w / PX, h / PX, (ctx) => {
    const lining = document.createElement('canvas');
    lining.width = w / PX - 8;
    lining.height = h / PX - 8;
    drawPaper(lining.getContext('2d')!, lining.width, lining.height, LEATHER, 23, 0);
    drawFrame(ctx, w / PX, h / PX, 'iron', DARK, true, lining);
  });
  return scene.add.image(x, y, key).setOrigin(0).setScale(PX);
}
