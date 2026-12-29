import { Rng } from '../core/rng';
import type { Room } from '../world/dungeon';
import { FLOOR, ROOM_H, ROOM_W, TILE } from '../world/grid';
import { noise } from './decay';

type Ctx = CanvasRenderingContext2D;

export function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** A thin jagged line, thinner towards its end. Returns the way it went. */
export function fissure(ctx: Ctx, rng: Rng, x: number, y: number, angle: number, length: number, wide: number): [number, number][] {
  const points: [number, number][] = [];
  let a = angle;
  for (let i = 0; i < length; i += 0.5) {
    if (rng.chance(0.3)) a = angle + rng.range(-0.95, 0.95);
    x += Math.cos(a) * 0.5;
    y += Math.sin(a) * 0.5;
    const w = Math.max(0.5, wide * (1 - i / length)), half = Math.round(w) / 2, px = Math.round(x * 2) / 2, py = Math.round(y * 2) / 2;
    // Light catches the broken edge on one side
    rect(ctx, 'rgba(214,202,224,0.28)', px + half, py + 0.5, 0.5, 0.5);
    rect(ctx, '#060409', px - half, py, Math.max(0.5, half * 2), 0.5);
    points.push([x, y]);
  }
  return points;
}

/** Small stones with a shadow; x and y give the place of the next one. */
export function pebbles(ctx: Ctx, rng: Rng, count: number, x: () => number, y: () => number): void {
  for (let i = 0; i < count; i++) {
    const px = Math.round(x()), py = Math.round(y()), w = rng.pick([1, 1.5, 2, 3]), h = w > 2 ? 2 : 1;
    rect(ctx, 'rgba(6,4,9,0.6)', px, py + h, w + 0.5, 0.5);
    rect(ctx, rng.pick(['#6b6078', '#574d63', '#81748c']), px, py, w, h);
    rect(ctx, '#a497ae', px, py, w - 0.5, 0.5);
  }
}

/** Colours of the bare earth under the slabs: light enough that nobody takes it for a pit. */
const EARTH = ['#4a3a2d', '#52412f', '#443428', '#594735'], CLOD = ['#6b573f', '#7a6549'], EDGE = '#1c1412';
/** Places where the floor has given way, the slabs missing around each of them, slabs that have only sunk, and long cracks. */
const HOLLOWS: [number, number] = [4, 6], MISSING: [number, number] = [2, 6], SUNKEN: [number, number] = [14, 22], CRACKS: [number, number] = [4, 7];

/** The floor of a hidden room, which nobody has mended for a hundred years: missing and sunken slabs, long cracks and gravel. It is only a look. */
export function paintRuin(ctx: Ctx, room: Room): void {
  const rng = new Rng(room.seed + 33), missing = new Set<string>(), name = (c: number, r: number) => `${c},${r}`;
  const inside = (c: number, r: number) => c >= FLOOR.c0 && c <= FLOOR.c1 && r >= FLOOR.r0 && r <= FLOOR.r1;
  for (let i = rng.int(...HOLLOWS); i > 0; i--) {
    let c = rng.int(FLOOR.c0, FLOOR.c1), r = rng.int(FLOOR.r0, FLOOR.r1);
    for (let n = rng.int(...MISSING); n > 0; n--) {
      if (inside(c, r)) missing.add(name(c, r));
      if (rng.chance(0.6)) c += rng.pick([-1, 1]); else r += rng.pick([-1, 1]);
    }
  }
  for (let i = rng.int(...SUNKEN); i > 0; i--) {
    const x = rng.int(FLOOR.c0, FLOOR.c1) * TILE, y = rng.int(FLOOR.r0, FLOOR.r1) * TILE;
    rect(ctx, `rgba(8,5,12,${rng.range(0.16, 0.36)})`, x, y, TILE, TILE);
    rect(ctx, 'rgba(6,4,9,0.55)', x, y, TILE, 1);
    rect(ctx, 'rgba(6,4,9,0.45)', x, y, 1, TILE);
  }
  const bite = noise(rng, 5), left = noise(rng, 7);
  for (const at of missing) {
    const [c, r] = at.split(',').map(Number), x = c * TILE, y = r * TILE, gone = (dc: number, dr: number) => missing.has(name(c + dc, r + dr));
    // How deep inside the hole a point lies: the slabs around it are broken unevenly, and pieces of the missing ones are still there
    const depth = (dx: number, dy: number): number => {
      const edge = Math.min(gone(0, -1) ? 9 : dy, gone(-1, 0) ? 9 : dx, gone(1, 0) ? 9 : TILE - 1 - dx, gone(0, 1) ? 9 : TILE - 1 - dy);
      return left(x + dx, y + dy) > 0.74 ? -1 : edge - bite(x + dx, y + dy) * 6 + 1;
    };
    for (let dy = 0; dy < TILE; dy++) for (let dx = 0; dx < TILE; dx++) {
      if (depth(dx, dy) <= 0) continue;
      // The slab above throws a thin shadow on the earth
      const shade = depth(dx, dy) < 1 || (dy > 0 && depth(dx, dy - 1) <= 0);
      rect(ctx, shade ? EDGE : rng.chance(0.08) ? rng.pick(CLOD) : rng.pick(EARTH), x + dx, y + dy, 1, 1);
    }
    pebbles(ctx, rng, rng.int(1, 4), () => x + rng.range(2, 12), () => y + rng.range(5, 13));
  }
  for (let i = rng.int(...CRACKS); i > 0; i--) {
    const angle = rng.range(0, Math.PI * 2), path = fissure(ctx, rng, rng.range(40, ROOM_W - 40), rng.range(50, ROOM_H - 40), angle, rng.range(26, 64), 1.6);
    for (let n = rng.int(1, 3); n > 0; n--) fissure(ctx, rng, ...rng.pick(path), angle + rng.pick([-1, 1]) * rng.range(0.6, 1.2), rng.range(8, 18), 1);
  }
  pebbles(ctx, rng, rng.int(35, 55), () => rng.range(TILE + 3, ROOM_W - TILE - 6), () => rng.range(2 * TILE + 5, ROOM_H - TILE - 5));
}
