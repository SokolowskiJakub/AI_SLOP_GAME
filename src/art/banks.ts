import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { TILE } from '../world/grid';
import { sheet, type Ctx } from './canvas';
import { DENSITY, imageOf } from './images';
import { RAIL } from './ironwork';

/** Where metal ends: a crust it grows on a bare floor, and the inside of an iron gutter. */
type Bank = 'crust' | 'gutter';
/** What stands at the edge of a tile: a straight side, a corner of the metal, and a corner of the floor that reaches into it. */
export const BANKS = { side: 'metal-side', corner: 'metal-corner', notch: 'metal-notch' } as const;
/** Pictures of a side: this many shapes for each kind of bank, first with bright metal and then with cold. */
const SHAPES = 4;
/** In pixels of the picture: the length of a side, how far a bank reaches out of the tile and into it, and the radius of a corner. */
export const BANK = { side: TILE * DENSITY, out: 14, into: 14, round: 10 };
/** Metal piled up under a mouth in the wall: pictures for channels this many tiles wide, and how far they reach above the floor and below the wall. */
export const POOL = { widths: [1, 2, 3, 4], up: 24, down: 14 };
/** Pictures of the metal that runs out of a mouth, and their size. */
export const STREAM = { frames: 3, w: 11, h: 15 };

/** Which frame of a side, a corner or a notch to show. */
export const bankFrame = (kind: Bank, hot: boolean, shape: number): string => `f${(kind === 'crust' ? 0 : SHAPES * 2) + (hot ? 0 : SHAPES) + (shape % SHAPES)}`;

/** One pixel of a bank. s: how deep in the metal it lies, below zero on the floor; out and into: how far the crust reaches here; n: noise from 0 to 1. */
function shade(kind: Bank, hot: boolean, s: number, out: number, into: number, n: number): string | null {
  if (kind === 'gutter') {
    // The rail warms up from the inside
    if (s < 0) return hot && s >= -RAIL ? `rgba(255,${s > -3 ? 140 : 90},36,${(s > -2 ? 0.7 : 0.34 * (1 + s / RAIL)).toFixed(2)})` : null;
    if (s < 2) return hot ? '#4a1c10' : '#120b0c';
    if (s < 3) return hot ? '#c8541a' : '#1d1213';
    if (s < 4) return hot ? '#ffd56e' : null;
  } else {
    if (s < -out) { const a = 0.5 * (1 - (-out - s) / 6); return a > 0 ? `rgba(8,4,5,${a.toFixed(2)})` : null; }
    if (s < -out + 1) return '#120a0b';
    if (s < -out + 2.2) return n > 0.55 ? '#8a5a3c' : '#5c3828';
    if (s < into - 3) return hot && n > 0.93 ? '#ff8a2a' : n > 0.72 ? '#53301f' : n > 0.3 ? '#38201a' : '#261513';
    if (s < into - 2) return hot ? '#7d2410' : '#2b1613';
    if (s < into - 1) return hot ? '#e0661c' : '#3a1d17';
    if (s < into) return hot ? '#ffdc7c' : '#241311';
  }
  const deep = s - (kind === 'gutter' ? 4 : into), a = (hot ? 0.55 : 0.5) * (1 - deep / 9);
  return a > 0 ? `rgba(${hot ? '122,24,6' : '10,5,6'},${a.toFixed(2)})` : null;
}

/** Uneven height of a crust along a side. Both ends are always the same, so that any two sides fit together. */
function ridge(rng: Rng, end: number, low: number, high: number): (x: number) => number {
  const knots = [end, ...Array.from({ length: 5 }, () => rng.range(low, high)), end];
  return (x) => { const at = (Math.max(0, Math.min(BANK.side, Math.floor(x / 2) * 2)) / BANK.side) * 6, i = Math.min(5, Math.floor(at)); return knots[i] + (knots[i + 1] - knots[i]) * (at - i); };
}

export function bankTextures(scene: Phaser.Scene): void {
  const { side, out, into, round } = BANK, count = SHAPES * 4;
  const each = (key: string, w: number, h: number, depth: (x: number, y: number) => number, along: (x: number, y: number) => number) => sheet(scene, key, w, h, count, (ctx: Ctx, i) => {
    const kind: Bank = i < SHAPES * 2 ? 'crust' : 'gutter', hot = i % (SHAPES * 2) < SHAPES, rng = new Rng(700 + (i % SHAPES)), a = ridge(rng, 5, 3, 8), b = ridge(rng, 4, 3, 7), grain = Array.from({ length: w * h }, () => rng.next());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const at = along(x, y), color = shade(kind, hot, depth(x, y), at < 0 ? 5 : a(at), at < 0 ? 4 : b(at), grain[(y >> 1) * w + (x >> 1)]);
      if (color) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); }
    }
  });
  each(BANKS.side, side, out + into, (_, y) => y + 0.5 - out, (x) => x);
  // A corner is a quarter of a circle; its crust also covers the sharp corner of the tile
  each(BANKS.corner, out + round, out + round, (x, y) => round - Math.hypot(x + 0.5 - out - round, y + 0.5 - out - round), () => -1);
  each(BANKS.notch, into, into, (x, y) => Math.hypot(x + 0.5, y + 0.5), () => -1);
  for (const tiles of POOL.widths) pool(scene, tiles);
  stream(scene);
}

/** Where metal comes out of the wall it piles up and climbs a little: f0 is bright, f1 has a crust. */
function pool(scene: Phaser.Scene, tiles: number): void {
  const { up, down } = POOL, w = tiles * TILE * DENSITY, h = up + down;
  sheet(scene, `metal-pool-${tiles}`, w, h, 2, (ctx, i) => {
    const rng = new Rng(40 + tiles), bumps = Array.from({ length: w / 4 + 1 }, () => rng.range(-1, 1.4)), hot = i === 0;
    const top = (x: number) => up - Math.round(2 + 6 * (1 - Math.abs((2 * (x + 0.5)) / w - 1) ** 2.6) + bumps[Math.floor(x / 4)] * 0.8);
    ctx.drawImage(imageOf(hot ? 'metal' : 'metal-crust'), 0, 0, w, h, 0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const y0 = top(x), side = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 9);
      ctx.clearRect(x, 0, 1, y0);
      for (let y = 0; y < h; y++) {
        const s = y - y0, color = s < 0 ? (hot && s > -RAIL ? `rgba(255,104,36,${(0.42 * (1 + s / RAIL) * side).toFixed(2)})` : null) : shade('gutter', hot, s, 0, 0, 0);
        if (color) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); }
      }
    }
    // The splash under the stream, and below it the metal goes over into that of the channel
    if (hot) for (const [rx, ry, color] of [[9, 4, 'rgba(255,190,84,0.55)'], [6, 2.6, '#ffd56e'], [3, 1.4, '#fff3c4']] as const) for (let y = -5; y < 5; y++) for (let x = -9; x < 9; x++)
      if (((x + 0.5) / rx) ** 2 + ((y + 0.5) / ry) ** 2 < 1) { ctx.fillStyle = color; ctx.fillRect(w / 2 + x, up - 1 + y, 1, 1); }
    ctx.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < down; y++) { ctx.fillStyle = `rgba(0,0,0,${((y + 1) / down).toFixed(2)})`; ctx.fillRect(0, up + y, w, 1); }
  });
}

/** Metal that runs out of a mouth, thicker and thinner in turn. */
function stream(scene: Phaser.Scene): void {
  const { frames, w, h } = STREAM;
  sheet(scene, 'metal-stream', w, h, frames, (ctx, i) => {
    for (let y = 0; y < h; y++) {
      const wide = 2.6 + 0.9 * Math.sin((y / h) * 6.28 + (i / frames) * 6.28) + (y > h - 4 ? 0.8 : 0);
      for (let x = 0; x < w; x++) {
        const d = Math.abs(x + 0.5 - w / 2) / wide;
        if (d >= 1.25) continue;
        ctx.fillStyle = d > 1 ? '#7d2410' : d > 0.66 ? '#e8862c' : d > 0.3 ? '#ffd56e' : '#fff3c4';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
}
