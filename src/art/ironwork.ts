import { Rng } from '../core/rng';
import type { Room } from '../world/dungeon';
import { DOOR_TILES, FLOOR, TILE, type Dir } from '../world/grid';
import type { Ctx } from './canvas';
import { DENSITY } from './images';

/** Iron on the floor of the Foundry: rails around the channels, plates over old holes and tracks for the carts. It is only a look. */

/** Width of a rail around a channel, in pixels of the picture. */
export const RAIL = 12;
const SIZE = TILE * DENSITY, DOT = 1 / DENSITY;
/** Cast iron with light from the upper left; rust in it here and there. */
const IRON = { line: '#130c0e', dark: '#2d2224', body: ['#483a38', '#52433f'], light: '#8a7566', shine: '#a18b79', rust: '#7a4426' };

function put(ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * DOT, y * DOT, w * DOT, h * DOT);
}

function rivet(ctx: Ctx, x: number, y: number): void {
  put(ctx, '#1a1113', x - 1, y - 1, 5, 5);
  put(ctx, '#8f7a69', x, y, 3, 3);
  put(ctx, '#d8c3ad', x, y, 2, 1);
}

/** An iron rail with joints and rivets around the channels of a room. */
export function paintRails(ctx: Ctx, tiles: readonly (readonly [number, number])[], seed: number): void {
  const taken = new Set(tiles.map(([c, r]) => `${c},${r}`)), rng = new Rng(seed + 311), size = SIZE;
  const [left, top, right, bottom] = [FLOOR.c0 * size, FLOOR.r0 * size, (FLOOR.c1 + 1) * size, (FLOOR.r1 + 1) * size];
  const metal = (x: number, y: number) => taken.has(`${Math.floor(x / size)},${Math.floor(y / size)}`);
  const rail = (x: number, y: number) => x >= left && x < right && y >= top && y < bottom && !metal(x, y) && [-RAIL, 0, RAIL].some((dx) => [-RAIL, 0, RAIL].some((dy) => metal(x + dx, y + dy)));
  const seen = new Set<string>();
  for (const [c, r] of tiles) for (let y = r * size - RAIL - 3; y < (r + 1) * size + RAIL + 3; y++) for (let x = c * size - RAIL - 3; x < (c + 1) * size + RAIL + 3; x++) {
    const key = `${x},${y}`;
    if (seen.has(key) || metal(x, y) || x < left || x >= right || y < top || y >= bottom) continue;
    seen.add(key);
    if (!rail(x, y)) { if (rail(x, y - 3) || rail(x - 2, y)) put(ctx, 'rgba(5,3,6,0.45)', x, y); continue; }
    const up = rail(x, y - 1), down = rail(x, y + 1), west = rail(x - 1, y), east = rail(x + 1, y);
    if (!up || !down || !west || !east) { put(ctx, IRON.line, x, y); continue; }
    // Light falls from the upper left
    const bright = !rail(x, y - 2) || !rail(x - 2, y), dim = !rail(x, y + 2) || !rail(x + 2, y), flat = rail(x - RAIL, y) && rail(x + RAIL, y);
    const at = flat ? x % size : y % size, joint = (flat || (rail(x, y - RAIL) && rail(x, y + RAIL))) && (at === 0 || at === 1), n = rng.next();
    if (joint) { put(ctx, at ? '#7b675a' : IRON.line, x, y); continue; }
    put(ctx, bright ? (n > 0.8 ? IRON.shine : IRON.light) : dim ? IRON.dark : n > 0.93 ? IRON.rust : IRON.body[n > 0.6 ? 1 : 0], x, y);
  }
  // Two rivets at every joint of a straight rail
  for (const [c, r] of tiles) for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    if (metal((c + dc) * size, (r + dr) * size)) continue;
    const mx = dc ? (dc < 0 ? c * size - RAIL / 2 : (c + 1) * size + RAIL / 2) : 0, my = dr ? (dr < 0 ? r * size - RAIL / 2 : (r + 1) * size + RAIL / 2) : 0;
    for (const k of [5, size - 5]) {
      const x = dc ? mx - 1 : c * size + k - 1, y = dr ? my - 1 : r * size + k - 1;
      if (rail(x, y) && rail(x + 1, y + 1)) rivet(ctx, x, y);
    }
  }
}

/** Sizes of the plates, in tiles. */
const PLATES: readonly (readonly [number, number])[] = [[2, 1], [1, 2], [2, 2], [2, 2], [3, 2], [3, 1]];

/** A sheet of iron with studs against slipping, worn smooth in places. */
function plate(ctx: Ctx, rng: Rng, c: number, r: number, w: number, h: number): void {
  const x0 = c * SIZE + 1, y0 = r * SIZE + 1, pw = w * SIZE - 2, ph = h * SIZE - 2, worn = rng.range(0.25, 0.6);
  put(ctx, 'rgba(5,3,6,0.5)', x0 + 2, y0 + 2, pw, ph);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const n = rng.next(), edge = Math.min(x, y, pw - 1 - x, ph - 1 - y);
    if (edge === 0) { put(ctx, IRON.line, x0 + x, y0 + y); continue; }
    if (edge === 1) { put(ctx, x === 1 || y === 1 ? '#6f5d53' : '#241b1d', x0 + x, y0 + y); continue; }
    // Studs lie in slanted rows, every other one the other way
    const u = x % 8, v = y % 8, stud = (x >> 3) + (y >> 3) & 1 ? u === v && u > 1 && u < 6 : u + v === 7 && u > 1 && u < 6;
    put(ctx, stud && n > worn * 0.6 ? (n > 0.5 ? '#6a5950' : '#5b4b45') : n > 0.965 ? '#6b3c24' : n > 0.55 ? '#3f3331' : '#392d2d', x0 + x, y0 + y);
  }
  for (const x of [x0 + 4, x0 + pw - 7]) for (const y of [y0 + 4, y0 + ph - 7]) rivet(ctx, x, y);
}

/** Tracks from wall to wall: sleepers of old wood under two rails. */
function tracks(ctx: Ctx, rng: Rng, line: number, down: boolean): void {
  const [from, to] = down ? [FLOOR.r0, FLOOR.r1] : [FLOOR.c0, FLOOR.c1], start = from * SIZE, end = (to + 1) * SIZE, base = line * SIZE;
  const dot = (color: string, along: number, across: number, w: number, h: number) => (down ? put(ctx, color, base + across, along, h, w) : put(ctx, color, along, base + across, w, h));
  for (let at = start + 5; at < end - 8; at += 16) {
    if (rng.chance(0.07)) continue;
    const off = rng.int(-1, 1), wood = rng.pick(['#3a2a20', '#33251e', '#413024']);
    dot('#150e0e', at - 1, off, 9, 32);
    dot(wood, at, 1 + off, 7, 30);
    dot('#57412f', at, 1 + off, 1, 30);
    for (let i = 0; i < 4; i++) dot('#261a16', at + rng.int(1, 5), rng.int(2, 26) + off, 1, rng.int(2, 5));
  }
  for (const across of [6, 22]) {
    dot('rgba(5,3,6,0.5)', start, across + 5, end - start, 2);
    dot(IRON.line, start, across, end - start, 5);
    dot('#5f5049', start, across + 1, end - start, 3);
    dot('#a08b7b', start, across + 1, end - start, 1);
    for (let at = start; at < end; at++) if (rng.chance(0.12)) dot(rng.chance(0.4) ? IRON.rust : '#7d6b60', at, across + rng.int(1, 3), rng.int(1, 3), 1);
    for (let at = start + 64; at < end; at += 64) dot(IRON.line, at, across, 1, 5);
  }
}

/** Plates and tracks between the things in a room, never across a channel, a pit, a vent or a doorway. */
export function paintIronFloor(ctx: Ctx, room: Room): void {
  const rng = new Rng(room.seed + 131), taken = new Set<number>(), key = (c: number, r: number) => r * 100 + c;
  for (const [c, r] of [...room.pits, ...(room.channels ?? [])]) for (const dc of [-1, 0, 1]) for (const dr of [-1, 0, 1]) taken.add(key(c + dc, r + dr));
  for (const [c, r] of room.vents ?? []) taken.add(key(c, r));
  const free = (c: number, r: number) => c >= FLOOR.c0 && c <= FLOOR.c1 && r >= FLOOR.r0 && r <= FLOOR.r1 && !taken.has(key(c, r));
  const lines = [...[4, 5, 10, 11].map((line) => ({ line, down: false })), ...[5, 8, 21, 24].map((line) => ({ line, down: true }))].filter(({ line, down }) => {
    for (let i = down ? FLOOR.r0 : FLOOR.c0; i <= (down ? FLOOR.r1 : FLOOR.c1); i++) if (!free(down ? line : i, down ? i : line)) return false;
    return true;
  });
  if (lines.length && rng.chance(0.55)) {
    const { line, down } = rng.pick(lines);
    tracks(ctx, rng, line, down);
    for (let i = 0; i < 30; i++) taken.add(down ? key(line, i) : key(i, line));
  }
  for (const dir of Object.keys(room.doors) as Dir[]) for (const [c, r] of DOOR_TILES[dir]) taken.add(key(c, r));
  for (let tries = 0, left = rng.int(3, 6); tries < 40 && left; tries++) {
    const [w, h] = rng.pick(PLATES), c = rng.int(FLOOR.c0, FLOOR.c1 - w + 1), r = rng.int(FLOOR.r0, FLOOR.r1 - h + 1), tiles = Array.from({ length: w * h }, (_, i) => [c + (i % w), r + Math.floor(i / w)] as const);
    if (!tiles.every(([x, y]) => free(x, y))) continue;
    plate(ctx, rng, c, r, w, h);
    for (const [x, y] of tiles) for (const dc of [-1, 0, 1]) for (const dr of [-1, 0, 1]) taken.add(key(x + dc, y + dr));
    left--;
  }
}
