import { Rng } from '../core/rng';
import type { Decal, Room } from '../world/dungeon';
import { DOOR_TILES, FLOOR, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';

type Ctx = CanvasRenderingContext2D;

const VOID = '#100c17';
const FLOOR_SHADES = ['#4b4356', '#4f465a', '#463e51', '#524a5d'];

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function slab(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number): void {
  rect(ctx, rng.pick(FLOOR_SHADES), x, y, w, h);
  rect(ctx, '#574d63', x, y, w - 1, 1);
  rect(ctx, '#574d63', x, y, 1, h - 1);
  rect(ctx, '#3a3145', x, y + h - 1, w, 1);
  rect(ctx, '#3a3145', x + w - 1, y, 1, h);
  for (let i = 0; i < (w * h) / 36; i++)
    rect(ctx, rng.chance(0.5) ? '#433b4e' : '#574d63', x + rng.int(2, w - 3), y + rng.int(2, h - 3), rng.int(1, 2), 1);
  if (rng.chance(0.09)) {
    let cx = x + rng.int(3, w - 4), cy = y + 2;
    while (cy < y + h - 2) { rect(ctx, '#2a2333', cx, cy, 1, 1); cy++; cx = Math.min(x + w - 2, Math.max(x + 1, cx + rng.int(-1, 1))); }
  }
  if (rng.chance(0.06))
    for (let i = 0; i < 9; i++) rect(ctx, rng.chance(0.5) ? '#3f5a3a' : '#4d6b40', x + rng.int(0, w - 3), y + rng.int(0, h - 2), 2, 1);
}

function bricks(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number): void {
  rect(ctx, '#2a2234', x, y, w, h);
  for (let row = 0; row * 5 < h; row++) {
    for (let bx = row % 2 ? -5 : 0; bx < w; bx += 10) {
      const x0 = Math.max(0, bx), x1 = Math.min(w, bx + 9);
      const hh = Math.min(4, h - row * 5);
      if (x1 <= x0) continue;
      rect(ctx, rng.pick(['#5a5068', '#544a61', '#61566f', '#4e455b']), x + x0, y + row * 5, x1 - x0, hh);
      rect(ctx, '#70657e', x + x0, y + row * 5, x1 - x0, 1);
    }
  }
}

function doorway(ctx: Ctx, rng: Rng, dir: Dir): void {
  const tiles = DOOR_TILES[dir];
  for (const [c, r] of tiles) slab(ctx, rng, c * TILE, r * TILE, TILE, TILE);
  const x = tiles[0][0] * TILE, y = tiles[0][1] * TILE;
  const w = dir === 'n' || dir === 's' ? 32 : 16, h = dir === 'n' ? 32 : dir === 's' ? 16 : 32;
  // Im głębiej w przejściu, tym ciemniej
  const grad = dir === 'n' ? ctx.createLinearGradient(0, y + h, 0, y)
    : dir === 's' ? ctx.createLinearGradient(0, y, 0, y + h)
    : dir === 'w' ? ctx.createLinearGradient(x + w, 0, x, 0)
    : ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, 'rgba(10,7,15,0.25)');
  grad.addColorStop(1, 'rgba(10,7,15,0.95)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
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

/** Maluje całą komnatę: podłogę, ściany, przejścia i ślady walki. */
export function paintRoom(ctx: Ctx, room: Room): void {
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
  // Cień pod ścianami
  rect(ctx, 'rgba(8,5,12,0.45)', x0, y0, x1 - x0, 4);
  rect(ctx, 'rgba(8,5,12,0.25)', x0, y0 + 4, x1 - x0, 4);
  rect(ctx, 'rgba(8,5,12,0.35)', x0, y0, 3, y1 - y0);
  rect(ctx, 'rgba(8,5,12,0.35)', x1 - 3, y0, 3, y1 - y0);
  // Krawędź muru
  const rim = '#4b4158';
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

  for (const dir of Object.keys(room.doors) as Dir[]) doorway(ctx, rng, dir);

  if (room.kind === 'start') {
    // Szyb studni, którym bohater zszedł na dół
    ctx.fillStyle = 'rgba(190,205,230,0.10)';
    ctx.beginPath(); ctx.ellipse(240, 132, 46, 26, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(240, 132, 32, 18, 0, 0, 7); ctx.fill();
  }
  for (const d of room.decals) paintDecal(ctx, d);
}
