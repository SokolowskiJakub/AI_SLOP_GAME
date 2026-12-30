import { Rng } from '../core/rng';
import type { Room } from '../world/dungeon';
import { DOOR_TILES, FLOOR, TILE, type Dir } from '../world/grid';
import type { Ctx } from './canvas';
import { DENSITY, imageOf } from './images';

/**
 * Iron set into the floor of the Foundry: rails around the channels, plates over old holes, drains, and tracks for the carts. It is only a look.
 * The pieces come from one sheet (tools/cut_foundry_plates.py) and are put together here. Everything is counted in pixels of the picture.
 */

/** Width of a rail around a channel. */
export const RAIL = 12;
const SIZE = TILE * DENSITY, DOT = 1 / DENSITY;
const LEFT = FLOOR.c0 * SIZE, TOP = FLOOR.r0 * SIZE, RIGHT = (FLOOR.c1 + 1) * SIZE, BOTTOM = (FLOOR.r1 + 1) * SIZE;
const SHADOW = 'rgba(5,3,6,0.45)';
/** Pieces in the strip of rails: two plain ones, one stained by heat and one splashed with metal. Repeating a number raises its chance. */
const RAILS = [0, 0, 0, 0, 1, 1, 1, 2, 3];

/** Turns by a quarter to the right, exact, so that the pixels stay sharp. */
const TURNS = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]] as const;
type Part = readonly [x: number, y: number, w: number, h: number];

/** Puts a piece, or a part of it, with its middle in the given place. */
function put(ctx: Ctx, key: string, cx: number, cy: number, turn = 0, part?: Part): void {
  const img = imageOf(key), [x, y, w, h] = part ?? [0, 0, img.width, img.height], [a, b, c, d] = TURNS[((turn % 4) + 4) % 4];
  ctx.save();
  ctx.transform(a, b, c, d, cx * DOT, cy * DOT);
  ctx.drawImage(img, x, y, w, h, (-w / 2) * DOT, (-h / 2) * DOT, w * DOT, h * DOT);
  ctx.restore();
}

function shade(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = SHADOW;
  ctx.fillRect(x * DOT, y * DOT, w * DOT, h * DOT);
}

/** Iron rails with rivets around the channels of a room, and a plate over every corner. */
export function paintRails(ctx: Ctx, tiles: readonly (readonly [number, number])[], seed: number): void {
  const taken = new Set(tiles.map(([c, r]) => `${c},${r}`)), rng = new Rng(seed + 311), metal = (c: number, r: number) => taken.has(`${c},${r}`), half = RAIL / 2;
  const sides: { x: number; y: number; turn: number }[] = [], corners: typeof sides = [];
  for (const [c, r] of tiles) {
    // To the left of the metal, above it, to the right and below: the edge with rivets always lies at the metal
    [[-1, 0], [0, -1], [1, 0], [0, 1]].forEach(([dc, dr], turn) => {
      if (!metal(c + dc, r + dr)) sides.push({ x: (c + 0.5) * SIZE + dc * (SIZE / 2 + half), y: (r + 0.5) * SIZE + dr * (SIZE / 2 + half), turn });
    });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dc, dr], turn) => {
      const across = metal(c + dc, r), along = metal(c, r + dr), x = (c + 0.5) * SIZE + (dc * SIZE) / 2, y = (r + 0.5) * SIZE + (dr * SIZE) / 2;
      if (metal(c + dc, r + dr)) return;
      if (!across && !along) corners.push({ x: x + dc * half, y: y + dr * half, turn });
      // The floor reaches into the metal here, so the rails meet on its corner
      else if (across && along) corners.push({ x: x + dc * half, y: y + dr * half, turn: turn + 2 });
    });
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(LEFT * DOT, TOP * DOT, (RIGHT - LEFT) * DOT, (BOTTOM - TOP) * DOT);
  for (const [c, r] of tiles) ctx.rect(c * TILE, r * TILE, TILE, TILE);
  ctx.clip('evenodd');
  for (const { x, y, turn } of sides) { const [w, h] = turn % 2 ? [SIZE, RAIL] : [RAIL, SIZE]; shade(ctx, x - w / 2 + 2, y - h / 2 + 3, w, h); }
  for (const { x, y } of corners) shade(ctx, x - half + 2, y - half + 3, RAIL, RAIL);
  for (const { x, y, turn } of sides) put(ctx, 'rail', x, y, turn, [rng.pick(RAILS) * RAIL, 0, RAIL, SIZE]);
  for (const { x, y, turn } of corners) put(ctx, 'rail-joint', x, y, turn);
  ctx.restore();
}

/** What covers the floor and its size in tiles. Repeating a plate raises its chance. */
const PLATES: readonly (readonly [string, number, number])[] = [
  ['iron-plate', 2, 2], ['iron-plate', 2, 2], ['iron-plate', 2, 1], ['iron-plate', 1, 2], ['iron-plate-worn', 2, 2], ['iron-plate-worn', 2, 2], ['iron-plate-bell', 3, 2], ['iron-drain', 1, 1], ['iron-drain', 1, 1],
];

function plate(ctx: Ctx, rng: Rng, key: string, c: number, r: number, w: number, h: number): void {
  const x = c * SIZE, y = r * SIZE, cx = x + (w * SIZE) / 2, cy = y + (h * SIZE) / 2, half = SIZE / 2, far = SIZE * 2 - half;
  shade(ctx, x + 2, y + 2, w * SIZE, h * SIZE);
  // A narrow plate is made of the two edges of a square one
  if (key === 'iron-plate' && h < 2) for (const [i, from] of [0, far].entries()) put(ctx, key, cx, y + half / 2 + i * half, 0, [0, from, SIZE * 2, half]);
  else if (key === 'iron-plate' && w < 2) for (const [i, from] of [0, far].entries()) put(ctx, key, x + half / 2 + i * half, cy, 0, [from, 0, half, SIZE * 2]);
  else put(ctx, key, cx, cy, key === 'iron-plate-worn' ? rng.int(0, 3) : 0);
}

/** Length of a piece of a track and of the one with a stop, and the side of a turntable. */
const PIECE = 40, STOP = 38, TABLE = 48;

/** Tracks from wall to wall, with a stop at one of their ends or a turntable on the way. Returns the tiles under the turntable. */
function tracks(ctx: Ctx, rng: Rng, line: number, down: boolean): [number, number][] {
  const start = down ? TOP : LEFT, end = down ? BOTTOM : RIGHT, middle = (line + 0.5) * SIZE;
  const lay = (key: string, at: number, turn: number) => (down ? put(ctx, key, middle, at, turn) : put(ctx, key, at, middle, turn + 3));
  ctx.save();
  ctx.beginPath();
  ctx.rect(LEFT * DOT, TOP * DOT, (RIGHT - LEFT) * DOT, (BOTTOM - TOP) * DOT);
  ctx.clip();
  // Laid from the end with the stop, so that the pieces fit
  const back = rng.chance(0.5), stop = rng.chance(0.5), place = (from: number) => (back ? end - from : start + from), turn = back ? 2 : 0;
  if (stop) lay('track-end', place(STOP / 2), turn);
  for (let at = stop ? STOP : 0; at < end - start; at += PIECE) lay(rng.chance(0.14) ? 'track-bent' : 'track', place(at + PIECE / 2), turn);
  const table: [number, number][] = [];
  if (rng.chance(0.5)) {
    const tile = rng.int(Math.round((start / SIZE) + 3), Math.round(end / SIZE) - 4), at = (tile + 0.5) * SIZE, [x, y] = down ? [middle, at] : [at, middle];
    shade(ctx, x - TABLE / 2 + 2, y - TABLE / 2 + 2, TABLE, TABLE);
    put(ctx, 'turntable', x, y);
    for (const dc of [-1, 0, 1]) for (const dr of [-1, 0, 1]) table.push(down ? [line + dc, tile + dr] : [tile + dc, line + dr]);
  }
  ctx.restore();
  return table;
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
    for (const [c, r] of tracks(ctx, rng, line, down)) taken.add(key(c, r));
    for (let i = 0; i < 30; i++) taken.add(down ? key(line, i) : key(i, line));
  }
  for (const dir of Object.keys(room.doors) as Dir[]) for (const [c, r] of DOOR_TILES[dir]) taken.add(key(c, r));
  for (let tries = 0, left = rng.int(3, 6); tries < 40 && left; tries++) {
    const [name, w, h] = rng.pick(PLATES), c = rng.int(FLOOR.c0, FLOOR.c1 - w + 1), r = rng.int(FLOOR.r0, FLOOR.r1 - h + 1), tiles = Array.from({ length: w * h }, (_, i) => [c + (i % w), r + Math.floor(i / w)] as const);
    if (!tiles.every(([x, y]) => free(x, y))) continue;
    plate(ctx, rng, name, c, r, w, h);
    for (const [x, y] of tiles) for (const dc of [-1, 0, 1]) for (const dr of [-1, 0, 1]) taken.add(key(x + dc, y + dr));
    left--;
  }
}
