import { Rng } from '../core/rng';
import type { BossId } from '../data/bosses';
import { FLOORS, type FloorLook } from '../data/floors';
import { isBossDoor, type Decal, type Room } from '../world/dungeon';
import { DOOR_TILES, FLOOR, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';

type Ctx = CanvasRenderingContext2D;

const VOID = '#100c17';
/** Colours of the current floor, set at the start of painting a room. */
let look: FloorLook = FLOORS[0].look;

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function slab(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number): void {
  rect(ctx, rng.pick(look.slabs), x, y, w, h);
  rect(ctx, look.light, x, y, w - 1, 1);
  rect(ctx, look.light, x, y, 1, h - 1);
  rect(ctx, look.dark, x, y + h - 1, w, 1);
  rect(ctx, look.dark, x + w - 1, y, 1, h);
  for (let i = 0; i < (w * h) / 36; i++)
    rect(ctx, rng.chance(0.5) ? look.speck : look.light, x + rng.int(2, w - 3), y + rng.int(2, h - 3), rng.int(1, 2), 1);
  if (rng.chance(0.09)) {
    let cx = x + rng.int(3, w - 4), cy = y + 2;
    while (cy < y + h - 2) { rect(ctx, look.crack, cx, cy, 1, 1); cy++; cx = Math.min(x + w - 2, Math.max(x + 1, cx + rng.int(-1, 1))); }
  }
  if (rng.chance(look.growthChance))
    for (let i = 0; i < 9; i++) rect(ctx, rng.pick(look.growth), x + rng.int(0, w - 3), y + rng.int(0, h - 2), 2, 1);
}

function bricks(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number): void {
  rect(ctx, look.mortar, x, y, w, h);
  for (let row = 0; row * 5 < h; row++) {
    for (let bx = row % 2 ? -5 : 0; bx < w; bx += 10) {
      const x0 = Math.max(0, bx), x1 = Math.min(w, bx + 9);
      const hh = Math.min(4, h - row * 5);
      if (x1 <= x0) continue;
      rect(ctx, rng.pick(look.bricks), x + x0, y + row * 5, x1 - x0, hh);
      rect(ctx, look.brickLight, x + x0, y + row * 5, x1 - x0, 1);
    }
  }
}

function doorway(ctx: Ctx, rng: Rng, dir: Dir, boss: boolean): void {
  const tiles = DOOR_TILES[dir];
  for (const [c, r] of tiles) slab(ctx, rng, c * TILE, r * TILE, TILE, TILE);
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
  if (boss) return bossGate(ctx, dir, x, y);
  const stone = '#7d718a', dark = '#3a3146';
  if (dir === 'n') {
    rect(ctx, dark, x - 5, y + 10, 5, 22); rect(ctx, stone, x - 4, y + 10, 3, 21);
    rect(ctx, dark, x + 32, y + 10, 5, 22); rect(ctx, stone, x + 33, y + 10, 3, 21);
    rect(ctx, dark, x - 6, y + 5, 44, 6); rect(ctx, stone, x - 5, y + 6, 42, 3);
    rect(ctx, '#c23a3a', x + 15, y + 6, 2, 3);
  } else if (dir === 's') {
    rect(ctx, stone, x - 3, y, 3, 16); rect(ctx, stone, x + 32, y, 3, 16);
  } else {
    rect(ctx, stone, x, y - 3, 16, 3); rect(ctx, stone, x, y + 32, 16, 3);
  }
}

const SKULL = ['.wwwww.', 'wwwwwww', 'wRRwRRw', 'wRRwRRw', 'wwwkwww', '.wwwww.', '.wkwkw.'];

function skull(ctx: Ctx, x: number, y: number): void {
  rect(ctx, '#0b0910', x - 1, y - 1, 9, 9);
  SKULL.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') rect(ctx, ch === 'w' ? '#efe6d2' : ch === 'R' ? '#c23a3a' : '#0b0910', x + c, y + r, 1, 1); }));
}

/** Boss gate: black stone with gold trim, a skull and a red glow in the passage. */
function bossGate(ctx: Ctx, dir: Dir, x: number, y: number): void {
  const flat = dir === 'n' || dir === 's', w = flat ? 32 : 16, h = dir === 'n' ? 32 : dir === 's' ? 16 : 32;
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
  if (dir === 'n') {
    block(x - 9, y + 4, 8, 28);
    block(x + 33, y + 4, 8, 28);
    block(x - 11, y + 1, 54, 8);
    // Spikes on top
    for (const i of [-10, -3, 4, 25, 32, 39]) { rect(ctx, gold, x + i, y - 2, 3, 3); rect(ctx, shine, x + i + 1, y - 4, 1, 3); }
    skull(ctx, x + 12, y + 1);
  } else if (dir === 's') {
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

/** Boss emblem in the ring at the centre of the arena; half of the drawing, the other half is a mirror. */
const SIGILS: Record<BossId, string[]> = {
  // Bell
  ringer: ['......##', '......##', '....####', '...#####', '..######', '..######', '..######', '..######', '.#######', '.#######', '########', '########', '........', '......##', '.....###', '......##'],
  // Maw
  matron: ['###.....', '#####...', '.######.', '..######', '#..#####', '##...###', '####....', '######..', '##.#####', '#..##.##', '...#..#.', '........', '...#..#.', '..##.###', '..######', '....####'],
  // Eye
  sleeper: ['.......#', '.......#', '..#....#', '...#....', '........', '....####', '..######', '.####...', '###...##', '.####...', '..######', '....####', '........', '...#....', '..#....#', '.......#'],
};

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
  SIGILS[boss].forEach((row, r) => [...row, ...[...row].reverse()].forEach((ch, c) => {
    if (ch !== '#') return;
    for (let i = 0; i < 9; i++) {
      const px = i % 3, py = Math.floor(i / 3);
      if (rng.chance(0.94)) rect(ctx, py === 0 && SIGILS[boss][r - 1]?.[c < 8 ? c : 15 - c] !== '#' ? light : mid, cx - 24 + c * 3 + px, cy - 24 + r * 3 + py, 1, 1);
    }
  }));

  // Banners on the north wall
  for (const x of [48, 128, 336, 416]) {
    rect(ctx, '#0b0910', x - 1, TILE, 18, 15);
    rect(ctx, dark, x, TILE + 1, 16, 11);
    rect(ctx, mid, x + 1, TILE + 1, 14, 10);
    rect(ctx, dark, x + 3, TILE + 1, 10, 9);
    rect(ctx, light, x + 6, TILE + 3, 4, 5); rect(ctx, dark, x + 7, TILE + 4, 2, 2);
    rect(ctx, '#e8a93c', x - 1, TILE, 18, 1);
    for (let i = 0; i < 4; i++) rect(ctx, mid, x + 1 + i * 4, TILE + 12, 2, 2);
  }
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

/** Paints the whole room: floor, walls, passages and traces of fighting. */
export function paintRoom(ctx: Ctx, room: Room, floor: number): void {
  look = FLOORS[floor].look;
  const rng = new Rng(room.seed);
  rect(ctx, VOID, 0, 0, ROOM_W, ROOM_H);

  for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
    for (let c = FLOOR.c0; c <= FLOOR.c1; c++) {
      const wide = c < FLOOR.c1 && rng.chance(0.18);
      slab(ctx, rng, c * TILE, r * TILE, wide ? 32 : 16, 16);
      if (wide) c++;
    }

  const x0 = TILE, x1 = ROOM_W - TILE, y0 = 2 * TILE, y1 = ROOM_H - TILE;
  bricks(ctx, rng, x0, TILE, x1 - x0, TILE);
  rect(ctx, '#241d2d', x0, y0 - 2, x1 - x0, 2);
  // Shadow under the walls
  rect(ctx, 'rgba(8,5,12,0.45)', x0, y0, x1 - x0, 4);
  rect(ctx, 'rgba(8,5,12,0.25)', x0, y0 + 4, x1 - x0, 4);
  rect(ctx, 'rgba(8,5,12,0.35)', x0, y0, 3, y1 - y0);
  rect(ctx, 'rgba(8,5,12,0.35)', x1 - 3, y0, 3, y1 - y0);
  // Edge of the wall
  const { rim } = look;
  rect(ctx, rim, x0 - 2, TILE - 2, x1 - x0 + 4, 2);
  rect(ctx, rim, x0 - 2, TILE - 2, 2, y1 - TILE + 4);
  rect(ctx, rim, x1, TILE - 2, 2, y1 - TILE + 4);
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
  for (const d of room.decals) paintDecal(ctx, d);
}
