import { FLOOR, TILE } from './grid';

/** One tile of a channel. */
export interface Reach {
  c: number;
  r: number;
  /** How many tiles the metal has behind it when it gets here. */
  d: number;
  /** The way it flows on this tile. */
  dx: number;
  dy: number;
}

/** The way of the metal from the top wall through the channels of a room; tiles it cannot reach are left out. */
export function course(tiles: readonly (readonly [number, number])[]): Reach[] {
  const left = new Set(tiles.map(([c, r]) => `${c},${r}`)), out: Reach[] = [];
  const add = (c: number, r: number, d: number, dx: number, dy: number) => { if (left.delete(`${c},${r}`)) out.push({ c, r, d, dx, dy }); };
  for (const [c, r] of tiles) if (r === FLOOR.r0) add(c, r, 0, 0, 1);
  for (let i = 0; i < out.length; i++) {
    const { c, r, d, dx, dy } = out[i];
    // Straight on first, so that a wide channel keeps one direction as long as it can
    for (const [x, y] of [[dx, dy], [0, 1], [1, 0], [-1, 0], [0, -1]]) add(c + x, r + y, d + 1, x, y);
  }
  return out;
}

/** The middles of the lion heads on the top wall: one over the beginning of every channel. */
export function spouts(tiles: readonly (readonly [number, number])[] = []): number[] {
  const top = tiles.filter(([, r]) => r === FLOOR.r0).map(([c]) => c).sort((a, b) => a - b), out: number[] = [];
  for (let i = 0; i < top.length;) {
    let n = 1;
    while (top[i + n] === top[i] + n) n++;
    out.push((top[i] + n / 2) * TILE);
    i += n;
  }
  return out;
}
