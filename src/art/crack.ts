import { Rng } from '../core/rng';
import type { Room } from '../world/dungeon';
import { ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';
import { brickColor, inBricks } from './decay';
import { DENSITY, imageOf } from './images';
import { fissure, rect } from './ruin';

/** Cracked walls: the only sign of a hidden room. Bricks are counted in pixels of the drawings, DENSITY of them in every pixel of the world. */
type Ctx = CanvasRenderingContext2D;
type Point = [x: number, y: number];

const DARK = [6, 4, 9] as const;
/** Height of a row of bricks, and how wide a piece of the wall is loosened. */
const ROW = 12, WIDE = 112;
/** How wide the gap is in every row, from the top. In the biggest one a whole brick is gone. */
const GAPS: Record<Dir, readonly number[]> = { n: [3, 12, 5], s: [9, 3], w: [3, 9], e: [3, 9] };

/** Splits a piece of a brick wall along its joints: bricks move apart, some have fallen out, and thin cracks run away from the gap. Returns where the gap ends in the first and in the last row. */
function split(img: ImageData, rng: Rng, gaps: readonly number[]): { first: number; last: number } {
  const { width: w, height: h, data: px } = img, was = px.slice(), rows = gaps.length;
  const light = (x: number, y: number): number => { const i = (y * w + x) * 4; return was[i] * 0.3 + was[i + 1] * 0.59 + was[i + 2] * 0.11; };
  const tint = (x: number, y: number, by: number): void => { if (x >= 0 && y >= 0 && x < w && y < h) for (let i = (y * w + x) * 4, k = 0; k < 3; k++) px[i + k] = Math.min(255, px[i + k] * by); };
  // Where the gap runs in each row of bricks: it leans to one side
  const lean = rng.pick([-1, 1]), middle = w / 2 + rng.int(-3, 3), at = gaps.map((_, row) => middle + lean * ((rows - 1) / 2 - row) * rng.int(7, 10));

  for (let row = 0; row < rows; row++) {
    const y0 = row * ROW, columns = Array.from({ length: w }, (_, x) => { let sum = 0; for (let y = y0 + 2; y < y0 + ROW - 3; y++) sum += light(x, y); return sum; }), mean = columns.reduce((a, b) => a + b) / w;
    // Bricks lie between the dark joints. Those next to the gap have moved away from it, and some hang lower
    for (let x = 0, from = 0; x <= w; x++) {
      if (x < w && columns[x] > mean * 0.72) continue;
      const away = (from + x) / 2 - at[row];
      if (x - from > 4 && from > 1 && x < w - 1 && Math.abs(away) < 28) {
        const dx = Math.sign(away) * (Math.abs(away) < 16 ? 2 : 1), dy = rng.chance(0.45) ? 1 : 0, dim = rng.range(0.78, 0.96);
        for (let y = y0; y < y0 + ROW; y++) for (let c = from - 1; c <= x; c++) {
          const sx = c - dx, sy = y - dy, i = (y * w + c) * 4, j = (sy * w + sx) * 4, inside = sx >= from && sx < x && sy >= y0;
          for (let k = 0; k < 3; k++) px[i + k] = inside ? was[j + k] * dim : DARK[k] * 2 + was[i + k] * 0.18;
        }
      }
      from = x + 1;
    }
  }

  const open = new Set<number>(), gone = (x: number, y: number): boolean => open.has(y * w + x), dig = (x: number, y: number): void => { if (x >= 0 && x < w && y >= 0 && y < h) open.add(y * w + x); };
  for (let y = 0, x = at[0], wide = gaps[0]; y < h; y++) {
    const row = Math.floor(y / ROW), deep = y % ROW, whole = gaps[row] > 7;
    x += Math.sign(at[row] + rng.int(-1, 1) - x);
    // The brick that is gone leaves a square hole with broken corners
    wide += Math.sign(gaps[row] + (whole ? (deep < 1 || deep > ROW - 4 ? -4 : 0) : rng.int(-1, 1)) - wide) * (whole ? 3 : 1);
    for (let d = 0; d < Math.max(1, wide); d++) dig(Math.round(x - wide / 2 + d), y);
    // From one row to the next it runs along the joint
    if (deep >= ROW - 2 && row < rows - 1) for (let a = Math.min(x, at[row + 1]); a <= Math.max(x, at[row + 1]); a++) dig(Math.round(a), y);
  }
  const hair = (x: number, y: number, way: number, slope: number, length: number): void => {
    for (let n = 0; n < length; n++) {
      if (rng.chance(0.78)) x += way;
      if (rng.chance(slope)) y += 1; else if (rng.chance(slope * 0.4)) y -= 1;
      if (y < 0 || y >= h || gone(x, y)) continue;
      tint(x, y, 0.22);
      tint(x, y + 1, n < length * 0.5 && rng.chance(0.5) ? 0.4 : 1.22);
    }
  };
  gaps.forEach((gap, row) => {
    const x = Math.round(at[row]), out = Math.round(gap / 2);
    for (const way of row % 2 ? [-lean, lean] : [lean]) hair(x + way * out, row * ROW + rng.int(3, 7), way, rng.range(0.3, 0.45), rng.int(12, 20));
  });

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (gone(x, y)) {
      // The thickness of the wall can be seen on one side of the gap
      const face = !gone(x + 1, y) && gone(x - 1, y) && gone(x - 2, y);
      for (let k = 0; k < 3; k++) px[i + k] = face ? was[i + k] * 0.42 : DARK[k];
    } else if (gone(x - 1, y) || gone(x, y - 1)) tint(x, y, 1.4);
    else if (gone(x + 1, y) || gone(x, y + 1)) tint(x, y, 0.5);
  }
  return { first: at[0], last: at[rows - 1] };
}

/** The edge of a wall that is seen from above, where its bricks have come out into the light: two rows of them, broken off unevenly at both ends and darker further from the room. The picture is not turned yet; gap: how far from its middle the gap meets the floor. */
function edge(rng: Rng, dir: Dir, floorNo: number): { picture: HTMLCanvasElement; gap: number } {
  const gaps = GAPS[dir], w = WIDE, h = ROW * gaps.length, c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true })!, wall = imageOf(`wall-${floorNo}`), start = rng.int(0, 1) * ROW * 3;
  c.width = w;
  c.height = h;
  for (let x = 0; x < w; x += wall.width) ctx.drawImage(wall, x, -start);
  const img = ctx.getImageData(0, 0, w, h), { first, last } = split(img, rng, gaps), px = img.data, down = dir !== 's';
  for (let row = 0; row < gaps.length; row++) {
    const near = down ? row === gaps.length - 1 : row === 0, half = near ? 44 : 32, dim = near ? 0.92 : 0.6;
    const ends = [w / 2 - half - rng.int(0, 6), w / 2 + half + rng.int(0, 6)];
    for (let y = row * ROW; y < (row + 1) * ROW; y++) {
      const ragged = rng.int(0, 1);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, inside = Math.min(x - ends[0], ends[1] - x) - ragged;
        if (inside < 0) { px[i + 3] = 0; continue; }
        // The last brick is broken off, and the wall gets darker towards both ends
        const by = inside < 1 ? 0.15 : dim * Math.min(1, 0.45 + inside / 26);
        for (let k = 0; k < 3; k++) px[i + k] *= by;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return { picture: c, gap: ((down ? last : first) - w / 2) / DENSITY };
}

/** Stones that have fallen out of the wall, in the colour of its bricks, and the dust around them. spot: gives a place for each. */
function crumbs(ctx: Ctx, rng: Rng, floorNo: number, count: number, spot: () => Point): void {
  const stone = brickColor(floorNo), shade = (by: number, alpha = 1): string => `rgba(${stone.map((v) => Math.min(255, Math.round(v * by))).join()},${alpha})`;
  const place = (): Point => spot().map((v) => Math.round(v * 2) / 2) as Point;
  for (let i = 0; i < count * 10; i++) rect(ctx, shade(rng.range(0.9, 1.5), 0.42), ...place(), 0.5, 0.5);
  for (let i = 0; i < count; i++) {
    const [x, y] = place(), w = rng.pick([1, 1.5, 2, 3]), h = w > 1.5 ? 1.5 : 1;
    rect(ctx, 'rgba(6,4,9,0.65)', x, y + h, w + 0.5, 0.5);
    rect(ctx, shade(1), x, y, w, h);
    rect(ctx, shade(1.5), x, y, w - 0.5, 0.5);
    rect(ctx, shade(0.6), x + w - 0.5, y + 0.5, 0.5, h - 0.5);
  }
}

/** A drawn heap of broken bricks, by the middle of its bottom edge. */
function heap(ctx: Ctx, floorNo: number, x: number, bottom: number, flip: boolean): void {
  const img = inBricks('debris', floorNo), w = img.width / DENSITY, h = img.height / DENSITY;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(bottom));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
}

/** Turn of the picture of an edge that brings its row next to the room to the right side. */
const TURN: Record<Dir, number> = { n: 0, s: 0, w: -Math.PI / 2, e: Math.PI / 2 };
/** The way into the room from each wall. */
const INWARD: Record<Dir, number> = { n: Math.PI / 2, s: -Math.PI / 2, w: 0, e: Math.PI };

/** The cracked wall on the given side, the cracks that run from it over the floor, and what has fallen out of it. */
export function paintCrack(ctx: Ctx, room: Room, dir: Dir, floorNo: number): void {
  const rng = new Rng(room.seed + 55 + 'nswe'.indexOf(dir) * 7), side = rng.pick([-1, 1]), upright = dir === 'n' || dir === 's';
  /** From the wall into the room, and along the wall. */
  const place = (into: number, along: number): Point => ({ n: [ROOM_W / 2 + along, 2 * TILE + into], s: [ROOM_W / 2 + along, ROOM_H - TILE - into], w: [TILE + into, 8 * TILE + along], e: [ROOM_W - TILE - into, 8 * TILE + along] } satisfies Record<Dir, Point>)[dir];
  let gap: number;
  if (dir === 'n') {
    // The face of this wall is already there
    const h = ROW * GAPS.n.length, left = (ROOM_W * DENSITY - WIDE) / 2, top = 2 * TILE * DENSITY - h, img = ctx.getImageData(left, top, WIDE, h);
    gap = (split(img, rng, GAPS.n).last - WIDE / 2) / DENSITY;
    ctx.putImageData(img, left, top);
  } else {
    const { picture, gap: at } = edge(rng, dir, floorNo), w = picture.width / DENSITY, h = picture.height / DENSITY;
    // Turned to the left or to the right, it runs up or down
    gap = dir === 'w' ? -at : at;
    ctx.save();
    ctx.translate(...place(1, 0));
    ctx.rotate(TURN[dir]);
    ctx.drawImage(picture, -w / 2, dir === 's' ? 0 : -h, w, h);
    ctx.restore();
  }
  for (const [along, turn, length] of [[0, side * 0.25, upright ? 12 : 17], [side * 1, -side * 0.6, 8]]) {
    const way = fissure(ctx, rng, ...place(0, gap + along), INWARD[dir] + turn, length, 2);
    fissure(ctx, rng, ...way[Math.floor(way.length * 0.55)], INWARD[dir] + turn + rng.pick([-0.9, 0.9]), 5, 1);
  }
  crumbs(ctx, rng, floorNo, 10, () => place(1 + Math.pow(rng.next(), 1.7) * 11, gap + rng.range(-17, 16)));
  const [x, y] = place(upright ? 0 : 9, gap + side * 13);
  heap(ctx, floorNo, x, y + { n: 7, s: -1, w: 6, e: 6 }[dir], side < 0);
}
