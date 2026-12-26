import { Rng } from '../core/rng';
import type { BossId } from '../data/bosses';
import { FLOORS, type FloorLook } from '../data/floors';
import { isBossDoor, type Decal, type Room } from '../world/dungeon';
import { paintGround, paintWallDamage } from './decay';
import { DENSITY, imageOf } from './images';
import { DOOR_TILES, FLOOR, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';

type Ctx = CanvasRenderingContext2D;

const VOID = '#100c17';
/** Colours of the current floor, set at the start of painting a room. */
let look: FloorLook = FLOORS[0].look, floorNo = 1;

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** One floor slab picked from the nine in the texture of this floor. */
function slab(ctx: Ctx, rng: Rng, x: number, y: number): void {
  const side = TILE * DENSITY;
  ctx.drawImage(imageOf(`floor-${floorNo}`), rng.int(0, 2) * side, rng.int(0, 2) * side, side, side, x, y, TILE, TILE);
}

/** Three rows of bricks; every section starts at another row of the texture, so skulls and cracks do not form a pattern. */
function bricks(ctx: Ctx, rng: Rng, x0: number, y: number, width: number): void {
  const img = imageOf(`wall-${floorNo}`), size = img.width / DENSITY, h = size / 2;
  for (let x = 0; x < width; x += size) {
    const w = Math.min(size, width - x);
    ctx.drawImage(img, 0, rng.int(0, 1) * h * DENSITY, w * DENSITY, h * DENSITY, x0 + x, y, w, h);
  }
}

/** A picture in world size, placed by the middle of its bottom edge. */
function stamp(ctx: Ctx, key: string, x: number, bottom: number): void {
  const img = imageOf(key), w = img.width / DENSITY, h = img.height / DENSITY;
  ctx.drawImage(img, x - w / 2, bottom - h, w, h);
}

function doorway(ctx: Ctx, rng: Rng, dir: Dir, boss: boolean): void {
  const tiles = DOOR_TILES[dir];
  for (const [c, r] of tiles) slab(ctx, rng, c * TILE, r * TILE);
  const x = tiles[0][0] * TILE, y = tiles[0][1] * TILE;
  const w = dir === 'n' || dir === 's' ? 32 : 16, h = dir === 'n' ? 32 : dir === 's' ? 16 : 32;
  // The deeper into the passage, the darker
  const grad = dir === 'n' ? ctx.createLinearGradient(0, y + h, 0, y)
    : dir === 's' ? ctx.createLinearGradient(0, y, 0, y + h)
    : dir === 'w' ? ctx.createLinearGradient(x + w, 0, x, 0)
    : ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, 'rgba(10,7,15,0.25)');
  grad.addColorStop(1, 'rgba(10,7,15,0.95)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  if (dir === 'n') return stamp(ctx, boss ? 'arch-boss' : 'arch', x + 16, y + 33);
  if (boss) return bossPosts(ctx, dir, x, y);
  // Stone posts on both sides of the passage
  const post = (bx: number, by: number, bw: number, bh: number) => {
    rect(ctx, '#0b0910', bx - 1, by - 1, bw + 2, bh + 2);
    rect(ctx, '#6d6278', bx, by, bw, bh);
    rect(ctx, '#968ba1', bx, by, bw, 1);
    rect(ctx, '#4b4257', bx, by + bh - 2, bw, 2);
    if (bh > 8) rect(ctx, '#3a3146', bx, by + Math.floor(bh / 2), bw, 1);
  };
  if (dir === 's') { post(x - 7, y - 1, 6, 16); post(x + 33, y - 1, 6, 16); } else { post(x + 1, y - 8, 14, 7); post(x + 1, y + 33, 14, 7); }
}

const SKULL = ['.wwwww.', 'wwwwwww', 'wRRwRRw', 'wRRwRRw', 'wwwkwww', '.wwwww.', '.wkwkw.'];

function skull(ctx: Ctx, x: number, y: number): void {
  rect(ctx, '#0b0910', x - 1, y - 1, 9, 9);
  SKULL.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') rect(ctx, ch === 'w' ? '#efe6d2' : ch === 'R' ? '#c23a3a' : '#0b0910', x + c, y + r, 1, 1); }));
}

/** Sides of a boss gate in the other walls: black stone with gold trim, skulls and a red glow in the passage. */
function bossPosts(ctx: Ctx, dir: Dir, x: number, y: number): void {
  const w = dir === 's' ? 32 : 16, h = dir === 's' ? 16 : 32;
  ctx.fillStyle = 'rgba(194,58,58,0.22)';
  ctx.fillRect(x, y, w, h);
  const black = '#15101b', gold = '#a8702c', shine = '#ffe9a3', blood = '#7a1f2b';
  const block = (bx: number, by: number, bw: number, bh: number) => {
    rect(ctx, '#0b0910', bx - 1, by - 1, bw + 2, bh + 2);
    rect(ctx, black, bx, by, bw, bh);
    rect(ctx, blood, bx + 1, by + 1, bw - 2, bh - 2);
    rect(ctx, black, bx + 2, by + 2, bw - 4, bh - 4);
    rect(ctx, gold, bx, by, bw, 1);
    rect(ctx, shine, bx, by, 2, 1);
    rect(ctx, shine, bx + bw - 2, by, 2, 1);
  };
  if (dir === 's') {
    block(x - 9, y - 1, 8, 16);
    block(x + 33, y - 1, 8, 16);
    skull(ctx, x - 9, y + 3);
    skull(ctx, x + 34, y + 3);
  } else {
    const inner = dir === 'w' ? x : x + 2;
    block(inner, y - 10, 14, 9);
    block(inner, y + 33, 14, 9);
    skull(ctx, inner + 3, y - 9);
    skull(ctx, inner + 3, y + 34);
  }
}

/** Arena floor: dark border, carpet from the gate, ring with the boss emblem and banners on the wall. */
function paintArena(ctx: Ctx, rng: Rng, room: Room, boss: BossId): void {
  const [light, mid, dark] = look.accent, x0 = TILE, x1 = ROOM_W - TILE, y0 = 2 * TILE, y1 = ROOM_H - TILE, cx = ROOM_W / 2, cy = (y0 + y1) / 2;
  ctx.fillStyle = 'rgba(8,5,12,0.3)';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const frame = (inset: number, color: string) => {
    rect(ctx, color, x0 + inset, y0 + inset, x1 - x0 - 2 * inset, 1); rect(ctx, color, x0 + inset, y1 - inset - 1, x1 - x0 - 2 * inset, 1);
    rect(ctx, color, x0 + inset, y0 + inset, 1, y1 - y0 - 2 * inset); rect(ctx, color, x1 - inset - 1, y0 + inset, 1, y1 - y0 - 2 * inset);
  };
  frame(7, dark); frame(8, mid); frame(11, dark);
  for (let x = x0 + 14; x < x1 - 14; x += 12) for (const y of [y0 + 9, y1 - 11]) rect(ctx, rng.chance(0.8) ? mid : dark, x, y, 5, 1);

  // Carpet from the gate to the ring, worn and frayed
  const cloth = (x: number, y: number, w: number, h: number, wide: boolean) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
      const across = wide ? j : i, size = wide ? h : w, edge = across === 0 || across === size - 1, trim = across === 2 || across === size - 3;
      if (rng.chance(edge ? 0.4 : 0.03)) continue;
      rect(ctx, trim ? mid : rng.chance(0.12) ? '#4a1520' : edge ? '#3c111b' : '#5e1a27', x + i, y + j, 1, 1);
    }
  };
  for (const dir of Object.keys(room.doors) as Dir[]) {
    if (dir === 'n') cloth(cx - 13, y0, 26, cy - 60 - y0, false);
    else if (dir === 's') cloth(cx - 13, cy + 60, 26, y1 - cy - 60, false);
    else if (dir === 'w') cloth(x0, cy - 21, cx - 60 - x0, 26, true);
    else cloth(cx + 60, cy - 21, x1 - cx - 60, 26, true);
  }

  for (let y = -60; y <= 60; y++)
    for (let x = -60; x <= 60; x++) {
      const d = Math.hypot(x, y), a = Math.atan2(y, x);
      const ring = (d < 59 && d >= 56) || (d < 46 && d >= 45), notch = d < 56 && d >= 46 && Math.abs(((a / Math.PI) * 12 + 24) % 1 - 0.5) < 0.09;
      if (d < 45) { ctx.fillStyle = 'rgba(8,5,12,0.35)'; ctx.fillRect(cx + x, cy + y, 1, 1); }
      if ((ring || notch) && rng.chance(0.93)) rect(ctx, d >= 57.5 ? light : ring ? mid : dark, cx + x, cy + y, 1, 1);
    }
  // The emblem is a worn inlay in the floor, so the fight stays readable on top of it
  ctx.globalAlpha = 0.62;
  const emblem = imageOf(`emblem-${boss}`), size = emblem.width / DENSITY;
  ctx.drawImage(emblem, cx - size / 2, cy - size / 2, size, size);
  ctx.globalAlpha = 1;

  for (const x of [56, 136, 344, 424]) stamp(ctx, `banner-${boss}`, x, 2 * TILE + 2);
}

export function paintDecal(ctx: Ctx, d: Decal): void {
  const rng = new Rng(d.seed);
  if (d.kind === 'bone') {
    for (let i = 0; i < 6; i++) {
      const x = Math.round(d.x + rng.range(-8, 8)), y = Math.round(d.y + rng.range(-4, 4));
      const long = rng.chance(0.5);
      rect(ctx, '#241d2d', x, y + 1, long ? 4 : 2, 1);
      rect(ctx, rng.chance(0.6) ? '#c2b6ab' : '#93867f', x, y, long ? 4 : 2, 1);
    }
    return;
  }
  const colors = { blood: ['#5e1a25', '#74202b'], ichor: ['#3b4a24', '#50642c'], scorch: ['#2d1f40', '#3a2753'] }[d.kind];
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, 6.28), q = Math.pow(rng.next(), 1.5) * 11;
    const size = q < 4 ? rng.int(2, 4) : rng.int(1, 2);
    rect(ctx, rng.pick(colors), Math.round(d.x + Math.cos(a) * q), Math.round(d.y + Math.sin(a) * q * 0.6), size, Math.max(1, size - 1));
  }
}

/** Pits: a glimpse of the brick shaft under the far edge, darkness below and a chipped stone rim. */
export function paintPits(ctx: Ctx, room: Room): void {
  if (!room.pits.length) return;
  const rng = new Rng(room.seed + 1), pit = new Set(room.pits.map(([c, r]) => `${c},${r}`)), at = (c: number, r: number) => pit.has(`${c},${r}`);
  const wall = imageOf(`wall-${floorNo}`);
  for (const [c, r] of room.pits) {
    const x = c * TILE, y = r * TILE;
    rect(ctx, '#050308', x, y, TILE, TILE);
    if (at(c, r - 1)) continue;
    ctx.drawImage(wall, ((c * TILE * DENSITY) % (wall.width - TILE * DENSITY)), 0, TILE * DENSITY, 11 * DENSITY, x, y + 2, TILE, 11);
    const fade = ctx.createLinearGradient(0, y + 2, 0, y + 13);
    fade.addColorStop(0, 'rgba(5,3,8,0.35)');
    fade.addColorStop(1, 'rgba(5,3,8,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(x, y + 2, TILE, 11.5);
  }
  const [light, dark] = ['#8a7f96', '#3a3146'];
  for (const [c, r] of room.pits) {
    const x = c * TILE, y = r * TILE;
    // Uneven stones along every edge that meets the floor
    for (let i = 0; i < TILE; i += 2) {
      const deep = rng.int(1, 3);
      if (!at(c, r - 1)) { rect(ctx, light, x + i, y, 2, 1); rect(ctx, dark, x + i, y + 1, 2, deep); }
      if (!at(c, r + 1)) { rect(ctx, dark, x + i, y + TILE - deep, 2, deep); rect(ctx, light, x + i, y + TILE - 1, 2, 1); }
      if (!at(c - 1, r)) { rect(ctx, dark, x, y + i, deep, 2); rect(ctx, light, x, y + i, 1, 2); }
      if (!at(c + 1, r)) { rect(ctx, dark, x + TILE - deep, y + i, deep, 2); rect(ctx, light, x + TILE - 1, y + i, 1, 2); }
    }
  }
}

/** Paints the whole room: floor, walls, passages and traces of fighting. The canvas has DENSITY pixels per world pixel. */
export function paintRoom(ctx: Ctx, room: Room, floor: number): void {
  look = FLOORS[floor].look;
  floorNo = floor + 1;
  ctx.imageSmoothingEnabled = false;
  const rng = new Rng(room.seed);
  rect(ctx, VOID, 0, 0, ROOM_W, ROOM_H);

  for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
    for (let c = FLOOR.c0; c <= FLOOR.c1; c++) slab(ctx, rng, c * TILE, r * TILE);
  paintGround(ctx, room, floorNo);

  const x0 = TILE, x1 = ROOM_W - TILE, y0 = 2 * TILE, y1 = ROOM_H - TILE;
  bricks(ctx, rng, x0, y0 - 18, x1 - x0);
  rect(ctx, '#241d2d', x0, y0 - 2, x1 - x0, 2);
  // Shadow under the walls
  rect(ctx, 'rgba(8,5,12,0.45)', x0, y0, x1 - x0, 4);
  rect(ctx, 'rgba(8,5,12,0.25)', x0, y0 + 4, x1 - x0, 4);
  rect(ctx, 'rgba(8,5,12,0.35)', x0, y0, 3, y1 - y0);
  rect(ctx, 'rgba(8,5,12,0.35)', x1 - 3, y0, 3, y1 - y0);
  // Edge of the wall
  const { rim } = look;
  rect(ctx, rim, x0 - 2, y0 - 20, x1 - x0 + 4, 2);
  rect(ctx, rim, x0 - 2, y0 - 20, 2, y1 - y0 + 22);
  rect(ctx, rim, x1, y0 - 20, 2, y1 - y0 + 22);
  rect(ctx, rim, x0 - 2, y1, x1 - x0 + 4, 2);
  for (let i = 0; i < 70; i++) {
    const vertical = rng.chance(0.4);
    const x = vertical ? rng.pick([rng.int(1, 10), ROOM_W - rng.int(5, 12)]) : rng.int(2, ROOM_W - 8);
    const y = vertical ? rng.int(4, ROOM_H - 6) : rng.pick([rng.int(1, 10), ROOM_H - rng.int(3, 11)]);
    rect(ctx, '#1b1525', x, y, rng.int(2, 6), 1);
  }

  if (room.kind === 'final') paintArena(ctx, rng, room, FLOORS[floor].boss);
  for (const dir of Object.keys(room.doors) as Dir[]) doorway(ctx, rng, dir, isBossDoor(room, dir));

  if (room.kind === 'start') {
    // The well shaft the hero came down
    ctx.fillStyle = 'rgba(190,205,230,0.10)';
    ctx.beginPath(); ctx.ellipse(240, 132, 46, 26, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(240, 132, 32, 18, 0, 0, 7); ctx.fill();
  }
  paintWallDamage(ctx, room, floorNo);
  for (const d of room.decals) paintDecal(ctx, d);
  paintPits(ctx, room);
}
