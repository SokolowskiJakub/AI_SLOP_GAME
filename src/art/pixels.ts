import type Phaser from 'phaser';
import { VIEW_H, HUD_H, ZOOM } from '../view';

type Gfx = Phaser.GameObjects.Graphics;
/** One side of a shape: only points with x * nx + y * ny <= c, measured from its centre, are inside. */
export type Side = readonly [nx: number, ny: number, c: number];

const ROWS = (VIEW_H - HUD_H) / ZOOM;

/**
 * How far something that runs on and on has got: speed per second, and `more` on top of it by the end of a wind-up, faster and faster.
 * q: how much of the wind-up is behind. The clock of a run must not be multiplied by q, or after a few minutes everything jumps instead of running.
 */
export const flow = (time: number, q: number, speed: number, more: number): number => time * speed + q * q * more;

/** A row of pixels between two places. */
function run(gfx: Gfx, x0: number, x1: number, y: number): void {
  const a = Math.round(x0), b = Math.round(x1);
  if (b > a) gfx.fillRect(a, y, b - a, 1);
}

/**
 * Fills a convex shape, or a ring cut by straight sides, with whole pixels of the floor. Smooth shapes look like a chart that lies on top of the drawings.
 * reach: how far from the centre it can go; round: it ends with a circle there; inner: radius of the hole; flat: how much lower than wide its circles are.
 */
export function area(gfx: Gfx, x: number, y: number, reach: number, sides: readonly Side[], { round = false, inner = 0, flat = 1 } = {}): void {
  const last = Math.min(ROWS - 1, Math.floor(y + reach * flat));
  for (let row = Math.max(0, Math.floor(y - reach * flat)); row <= last; row++) {
    const dy = (row + 0.5 - y) / flat, wide = round ? reach * reach - dy * dy : reach * reach;
    if (wide <= 0) continue;
    let b = Math.sqrt(wide), a = -b;
    for (const [nx, ny, c] of sides) {
      const left = c - ny * dy;
      if (Math.abs(nx) < 1e-6) { if (left < 0) b = a; } else if (nx > 0) b = Math.min(b, left / nx); else a = Math.max(a, left / nx);
    }
    if (b <= a) continue;
    const hole = inner * inner - dy * dy;
    if (hole <= 0) { run(gfx, x + a, x + b, row); continue; }
    const h = Math.sqrt(hole);
    run(gfx, x + a, x + Math.min(b, -h), row);
    run(gfx, x + Math.max(a, h), x + b, row);
  }
}

/** The two sides of a slice of a circle; half: half of its angle, less than a quarter of a turn. */
export function slice(dir: number, half: number): Side[] {
  const a = dir - half, b = dir + half;
  return [[Math.sin(a), -Math.cos(a), 0], [-Math.sin(b), Math.cos(b), 0]];
}

/** The four sides of a strip that runs in the given direction, from one distance to another. */
export function strip(dir: number, from: number, to: number, left: number, right: number): Side[] {
  const cos = Math.cos(dir), sin = Math.sin(dir);
  return [[cos, sin, to], [-cos, -sin, -from], [-sin, cos, right], [sin, -cos, -left]];
}

/** The three sides of a spike: as wide as two halves at its foot, and sharp at its tip. */
export function spike(dir: number, foot: number, tip: number, half: number): Side[] {
  const cos = Math.cos(dir), sin = Math.sin(dir), long = tip - foot;
  return [[-cos, -sin, -foot], [half * cos - long * sin, half * sin + long * cos, half * tip], [half * cos + long * sin, half * sin - long * cos, half * tip]];
}
