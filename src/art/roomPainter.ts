import { Rng } from '../core/rng';
import type { BossId } from '../data/bosses';
import { FLOORS, type FloorLook } from '../data/floors';
import { doorLook, type Decal, type DoorLook, type Room } from '../world/dungeon';
import { inBricks, paintGround, paintWallDamage } from './decay';
import { DENSITY, imageOf } from './images';
import { paintIronFloor, paintRails } from './ironwork';
import { fissure, paintBlood, paintRuin, pebbles, rect } from './ruin';
import { DOOR_TILES, FLOOR, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';

type Ctx = CanvasRenderingContext2D;

const VOID = '#100c17';
/** Colours of the current floor, set at the start of painting a room. */
let look: FloorLook = FLOORS[0].look, floorNo = 1;

/** One floor slab picked from the nine in the texture of this floor. */
function slab(ctx: Ctx, rng: Rng, x: number, y: number): void {
  const side = TILE * DENSITY;
  ctx.drawImage(imageOf(`floor-${floorNo}`), rng.int(0, 2) * side, rng.int(0, 2) * side, side, side, x, y, TILE, TILE);
}

/** Height of the face of the north wall: three rows of bricks. */
const FACE = 18;
/** Three rows of bricks; every section starts in the upper or in the lower half of the texture, so skulls and cracks do not form a pattern. */
function bricks(ctx: Ctx, rng: Rng, x0: number, y: number, width: number): void {
  const img = imageOf(`wall-${floorNo}`), size = img.width / DENSITY, h = size / 2;
  for (let x = 0; x < width; x += size) {
    const w = Math.min(size, width - x);
    ctx.drawImage(img, 0, rng.int(0, 1) * h * DENSITY, w * DENSITY, FACE * DENSITY, x0 + x, y, w, FACE);
  }
}

/** A picture in world size, placed by the middle of its bottom edge. */
function stamp(ctx: Ctx, key: string, x: number, bottom: number): void {
  const img = imageOf(key), w = img.width / DENSITY, h = img.height / DENSITY;
  ctx.drawImage(img, x - w / 2, bottom - h, w, h);
}

/** A cracked wall: the only sign that something is behind it. In the side walls, seen from above, the cracks run over the floor. */
function paintCrack(ctx: Ctx, room: Room, dir: Dir): void {
  const rng = new Rng(room.seed + 55), side = dir === 'n' ? 0 : dir === 'w' ? 1 : -1, cx = dir === 'n' ? ROOM_W / 2 : dir === 'w' ? TILE : ROOM_W - TILE, cy = 8 * TILE, top = 2 * TILE - 18;
  if (!side) {
    const main = fissure(ctx, rng, cx + rng.range(-2, 2), top, 1.57, 18, 2.5);
    for (const [at, a] of [[8, 0.35], [13, 2.8], [20, 0.1], [25, 2.5], [30, 0.6]]) fissure(ctx, rng, ...main[Math.min(at, main.length - 1)], a, rng.range(8, 14), 1.4);
    // A brick has already fallen out
    const [hx, hy] = main[17];
    for (let y = -3; y < 3; y += 0.5) for (let x = -4; x < 4; x += 0.5) if (Math.hypot(x / 4, y / 3) + rng.range(-0.18, 0.18) < 0.8) rect(ctx, '#060409', Math.round(hx * 2) / 2 + x, Math.round(hy * 2) / 2 + y, 0.5, 0.5);
    pebbles(ctx, rng, 11, () => cx + rng.range(-15, 14), () => 2 * TILE + Math.pow(rng.next(), 1.6) * 8);
    return;
  }
  // Gaps in the edge of the wall and stones that have moved out of it
  for (let y = -15; y < 15; y += rng.int(2, 5)) {
    rect(ctx, '#060409', side > 0 ? cx - 2 : cx, cy + y, 2, rng.int(1, 3));
    if (rng.chance(0.4)) rect(ctx, look.rim, side > 0 ? cx - rng.int(4, 6) : cx + rng.int(2, 4), cy + y + 1, 2, 2);
  }
  for (const [y, a, length] of [[-9, 0.3, 13], [-2, -0.15, 20], [3, 0.35, 16], [10, -0.4, 11]]) {
    const [bx, by] = fissure(ctx, rng, cx, cy + y, side > 0 ? a : Math.PI - a, length, 2.2)[12];
    fissure(ctx, rng, bx, by, side > 0 ? a - 0.9 : Math.PI - a + 0.9, 6, 1);
  }
  pebbles(ctx, rng, 13, () => cx + side * Math.pow(rng.next(), 1.6) * 13 - (side < 0 ? 3 : 0), () => cy + rng.range(-15, 14));
}

/** What shines out of a passage. */
const THRESHOLD: Record<DoorLook, [r: number, g: number, b: number, strength: number] | null> = {
  plain: null, boss: [194, 58, 58, 0.34], witch: [214, 52, 66, 0.4], cleric: [255, 236, 196, 0.42],
  grimoire: [255, 206, 120, 0.3], armory: [150, 186, 226, 0.26], shop: [255, 186, 84, 0.32], arena: [214, 64, 40, 0.34], vat: [255, 146, 58, 0.4], penance: [168, 44, 58, 0.36],
};
/** The passages in the walls. */
const PASSAGE: Record<Dir, [x: number, y: number, w: number, h: number]> = { n: [224, 0, 32, 32], s: [224, ROOM_H - TILE, 32, 16], w: [0, 112, 16, 32], e: [ROOM_W - TILE, 112, 16, 32] };

/** The floor of a passage with its worn step. It is laid together with the floor of the room, so moss and water go on through the door. */
function layPassage(ctx: Ctx, seed: number, dir: Dir, hole: boolean): void {
  const rng = new Rng(seed + 33 + 'nswe'.indexOf(dir));
  for (const [c, r] of DOOR_TILES[dir]) slab(ctx, rng, c * TILE, r * TILE);
  if (hole) return;
  const img = imageOf('step'), w = img.width / DENSITY, h = img.height / DENSITY, [x, y, pw, ph] = PASSAGE[dir];
  ctx.save();
  ctx.translate(...({ n: [x + pw / 2, y + ph - h / 2 + 1], s: [x + pw / 2, y + h / 2 - 1], w: [x + pw - h / 2 + 1, y + ph / 2], e: [x + h / 2 - 1, y + ph / 2] } satisfies Record<Dir, [number, number]>)[dir]);
  if (dir === 'w' || dir === 'e') ctx.rotate(Math.PI / 2);
  ctx.scale(rng.pick([-1, 1]), 1);
  // Only its light and shade: the colour is that of the slabs of this floor
  ctx.globalCompositeOperation = 'luminosity';
  ctx.filter = 'brightness(0.5)';
  ctx.globalAlpha = 0.8;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** Height of the wall over the passage in the north, which has a round top just like its arches. */
const LINTEL = 9;

/** Adds the outline of a passage to the path; into: how far it reaches into the room. */
function outline(ctx: Ctx, dir: Dir, into = 0): void {
  const [x, y, w, h] = PASSAGE[dir];
  if (dir === 'n') ctx.roundRect(x, y + LINTEL, w, h - LINTEL + into, [12, 12, 0, 0]);
  else if (dir === 's') ctx.rect(x, y - into, w, h + into);
  else ctx.rect(dir === 'e' ? x - into : x, y, w + into, h);
}

/** Keeps the walls and their shadows out of the passages, so that the floor runs through the doors without a seam. */
function sparePassages(ctx: Ctx, ways: Dir[]): void {
  ctx.beginPath();
  ctx.rect(0, 0, ROOM_W, ROOM_H);
  for (const dir of ways) outline(ctx, dir, 8);
  ctx.clip('evenodd');
}

function doorway(ctx: Ctx, dir: Dir, whose: DoorLook, hole: boolean): void {
  const [x, y, w, h] = PASSAGE[dir];
  // The deeper into the passage, the darker; at the edge of the room there is no darkness yet
  const grad = dir === 'n' ? ctx.createLinearGradient(0, y + h, 0, y)
    : dir === 's' ? ctx.createLinearGradient(0, y, 0, y + h)
    : dir === 'w' ? ctx.createLinearGradient(x + w, 0, x, 0)
    : ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, 'rgba(10,7,15,0)');
  grad.addColorStop(0.35, 'rgba(10,7,15,0.3)');
  grad.addColorStop(1, 'rgba(10,7,15,0.95)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  const shine = THRESHOLD[whose];
  if (shine) {
    // It comes from inside and fades away on the floor of the room
    const [r, g, b, strength] = shine, cx = x + w / 2 + (dir === 'w' ? -4 : dir === 'e' ? 4 : 0), cy = y + (dir === 'n' ? 18 : dir === 's' ? h - 4 : h / 2), glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40);
    glow.addColorStop(0, `rgba(${r},${g},${b},${strength})`);
    glow.addColorStop(0.5, `rgba(${r},${g},${b},${strength * 0.42})`);
    glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.save();
    ctx.beginPath();
    outline(ctx, dir);
    ctx.rect(FLOOR.c0 * TILE, FLOOR.r0 * TILE, ROOM_W - 2 * TILE, ROOM_H - 3 * TILE);
    ctx.clip();
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 40, cy - 40, 80, 80);
    ctx.restore();
  }
  const key = hole ? `hole-${dir}` : doorKey('arch', dir, whose), img = hole ? inBricks(key, floorNo) : imageOf(key), at = doorSpot(dir, key);
  ctx.drawImage(img, at.x, at.y, img.width / DENSITY, img.height / DENSITY);
}

/** A picture on the floor, placed by its middle. */
function lay(ctx: Ctx, key: string, x: number, y: number, alpha = 1): void {
  ctx.globalAlpha = alpha;
  stamp(ctx, key, x, y + imageOf(key).height / DENSITY / 2);
  ctx.globalAlpha = 1;
}

/** What the rats have done with the place: a rug before the counter, a way down to the cellar, and their own supper on the wall. */
function paintShop(ctx: Ctx, room: Room): void {
  const open = room.doors.n !== undefined;
  lay(ctx, 'shop-rug', 240, 138);
  lay(ctx, 'trapdoor', 52, 98);
  lay(ctx, 'pawprints', 112, 122, 0.8);
  lay(ctx, 'spilledcoins', 312, 128);
  stamp(ctx, 'bottleshelf', 156, 2 * TILE - 1);
  // With a door in this wall the sign hangs where the supper would
  if (!open) stamp(ctx, 'garland', 322, 2 * TILE + 5);
  stamp(ctx, 'sign-shop', open ? 324 : 240, 2 * TILE + 1);
}

/** The thorns around the Iron Maiden, and the days that somebody has counted on the wall. */
function paintPenance(ctx: Ctx, rng: Rng, room: Room): void {
  const { c, r } = room.props.find((p) => p.kind === 'maiden')!;
  paintBlood(ctx, rng);
  lay(ctx, 'penance-circle', (c + 1) * TILE, (r + 1) * TILE - 2);
  for (const x of [72, 208, 290, 408]) if (room.doors.n === undefined || Math.abs(x - 240) > 40) lay(ctx, 'tallymarks', x, 2 * TILE - 9, 0.75);
}

/** Chalk and dried blood around the cauldron of the Witch. */
function paintCircle(ctx: Ctx, room: Room): void {
  const cx = ROOM_W / 2, cy = (room.props.find((p) => p.kind === 'witch')!.r + 1) * TILE - 6;
  ctx.save();
  ctx.lineWidth = 1;
  for (const [color, rx] of [['rgba(214,52,66,0.32)', 62], ['rgba(196,214,150,0.28)', 55]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * 0.52, 0, 0, 7); ctx.stroke();
  }
  // A star with seven points, because five would be too ordinary
  ctx.strokeStyle = 'rgba(214,52,66,0.24)';
  ctx.beginPath();
  for (let i = 0; i <= 7; i++) { const a = (i * 3 * Math.PI * 2) / 7 - Math.PI / 2; ctx.lineTo(cx + Math.cos(a) * 55, cy + Math.sin(a) * 55 * 0.52); }
  ctx.stroke();
  ctx.restore();
}

/** Tall windows of the Cleric, and the light that falls through them, although there is only rock behind the wall. */
function paintWindows(ctx: Ctx): void {
  const y = 2 * TILE;
  for (const x of [120, 176, 304, 360]) {
    stamp(ctx, 'window', x, y - 1);
    const lean = (ROOM_W / 2 - x) * 0.16, light = ctx.createLinearGradient(0, y, 0, y + 96);
    light.addColorStop(0, 'rgba(214,226,255,0.2)');
    light.addColorStop(1, 'rgba(214,226,255,0)');
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x + 15 + lean, y + 96); ctx.lineTo(x - 15 + lean, y + 96); ctx.fill();
  }
}

/** Pictures of a door: its arch and the bars that slide inside. */
export const doorKey = (part: 'arch' | 'gate', dir: Dir, whose: DoorLook): string => `${part}${whose === 'plain' ? '' : `-${whose}`}-${dir}`;

/** Upper left corner of a door picture; frames: how many of them lie side by side in it. */
export function doorSpot(dir: Dir, key: string, frames = 1): { x: number; y: number } {
  const img = imageOf(key), w = img.width / DENSITY / frames, h = img.height / DENSITY;
  switch (dir) {
    case 'n': return { x: ROOM_W / 2 - w / 2, y: 2 * TILE + 1 - h };
    case 's': return { x: ROOM_W / 2 - w / 2, y: ROOM_H - TILE - 1 };
    case 'w': return { x: TILE + 1 - w, y: 8 * TILE - h / 2 };
    case 'e': return { x: ROOM_W - TILE - 1, y: 8 * TILE - h / 2 };
  }
}

/** The sand of the arena with bald patches, and the sign of two swords under the bell. */
function paintCourt(ctx: Ctx, rng: Rng): void {
  const cx = ROOM_W / 2, cy = (ROOM_H + TILE) / 2, sand = ['#a8834f', '#96733f', '#b8935c'];
  ctx.save();
  for (let y = 2 * TILE + 6; y < ROOM_H - TILE - 6; y++)
    for (let x = TILE + 6; x < ROOM_W - TILE - 6; x++) {
      const far = Math.hypot((x - cx) / 196, (y - cy) / 84), wave = Math.sin(x * 0.09 + Math.sin(y * 0.13) * 2) * Math.sin(y * 0.11 + x * 0.03) * 0.13;
      if (!rng.chance(Math.min(0.94, (1.02 - far - wave) * 3))) continue;
      ctx.globalAlpha = rng.chance(0.06) ? 0.42 : 0.27;
      rect(ctx, rng.pick(sand), x, y, 1, 1);
    }
  ctx.globalAlpha = 1;
  paintBlood(ctx, rng);
  ctx.globalAlpha = 0.8;
  const sign = imageOf('emblem-arena'), size = sign.width / DENSITY;
  ctx.drawImage(sign, cx - size / 2, cy - size / 2 - 4, size, size);
  ctx.restore();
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

  // Carpet from the gate to the ring, worn and frayed. It comes out of the passage, in the middle of it
  const cloth = (x: number, y: number, w: number, h: number, wide: boolean) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
      const across = wide ? j : i, size = wide ? h : w, edge = across === 0 || across === size - 1, trim = across === 2 || across === size - 3;
      if (rng.chance(edge ? 0.4 : 0.03)) continue;
      rect(ctx, trim ? mid : rng.chance(0.12) ? '#4a1520' : edge ? '#3c111b' : '#5e1a27', x + i, y + j, 1, 1);
    }
  };
  const ways = Object.keys(room.doors) as Dir[];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  for (const dir of ways) outline(ctx, dir);
  ctx.clip();
  for (const dir of ways) {
    const [x, y, w, h] = PASSAGE[dir], mx = x + w / 2 - 13, my = y + h / 2 - 13;
    if (dir === 'n') cloth(mx, y, 26, cy - 60 - y, false);
    else if (dir === 's') cloth(mx, cy + 60, 26, y + h - cy - 60, false);
    else if (dir === 'w') cloth(x, my, cx - 60 - x, 26, true);
    else cloth(cx + 60, my, x + w - cx - 60, 26, true);
  }
  ctx.restore();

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

  for (const x of boss === 'founder' ? [144, 336] : [56, 136, 344, 424]) stamp(ctx, `banner-${boss}`, x, 2 * TILE + 2);
}

/** The floor around the troughs of the Bellfounder never dries. */
function paintSpills(ctx: Ctx, room: Room): void {
  for (const { c, r } of room.props.filter(({ kind }) => kind === 'trough')) {
    const rng = new Rng(room.seed + c * 7), cx = (c + 2) * TILE, cy = (r + 1) * TILE - 2, waves = [2, 3, 5, 8].map((n) => [n, rng.range(0.04, 0.1), rng.range(0, 6.28)]);
    for (let y = -20; y < 20; y += 0.5) for (let x = -54; x < 54; x += 0.5) {
      const a = Math.atan2(y / 17, x / 48), d = Math.hypot(x / 48, y / 17) - 0.86 - waves.reduce((sum, [n, high, turn]) => sum + high * Math.sin(n * a + turn), 0);
      if (d > 0.04) continue;
      const crest = Math.sin(x * 0.45 + Math.sin(y * 0.9) * 2.2) + Math.sin(y * 1.7 + x * 0.12);
      rect(ctx, d > -0.02 ? 'rgba(6,8,16,0.45)' : d > -0.05 ? 'rgba(120,176,206,0.5)' : crest > 1.72 ? 'rgba(126,186,216,0.42)' : 'rgba(22,48,72,0.62)', cx + x, cy + y, 0.5, 0.5);
    }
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

/** The bottom of the channels for molten metal, scorched and darker than the slabs around it, between rails of iron. */
function paintChannels(ctx: Ctx, tiles: readonly (readonly [number, number])[], seed: number): void {
  const img = imageOf('channel'), side = TILE * DENSITY, across = img.width / side;
  for (const [c, r] of tiles) ctx.drawImage(img, (c % across) * side, (r % across) * side, side, side, c * TILE, r * TILE, TILE, TILE);
  paintRails(ctx, tiles, seed);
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
  const ways = Object.keys(room.doors) as Dir[];
  for (const dir of ways) layPassage(ctx, room.seed, dir, room.hole === dir);
  if (room.kind === 'secret' || room.kind === 'arena') paintRuin(ctx, room, room.kind);
  if (floorNo === 4 && (room.kind === 'fight' || room.kind === 'start') && room.theme !== 'grimoire') paintIronFloor(ctx, room);
  paintGround(ctx, room, floorNo);
  if (room.kind === 'final') paintSpills(ctx, room);

  const x0 = TILE, x1 = ROOM_W - TILE, y0 = 2 * TILE, y1 = ROOM_H - TILE;
  ctx.save();
  sparePassages(ctx, ways);
  if (room.doors.n !== undefined) rect(ctx, VOID, PASSAGE.n[0], 0, PASSAGE.n[2], PASSAGE.n[3]);
  bricks(ctx, rng, x0, y0 - FACE, x1 - x0);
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
  ctx.restore();

  if (room.kind === 'final') paintArena(ctx, rng, room, FLOORS[floor].boss);
  for (const dir of ways) doorway(ctx, dir, doorLook(room, dir), room.hole === dir);

  if (room.kind === 'armory') for (const x of [112, 368]) stamp(ctx, 'banner-armory', x, 2 * TILE + 1);
  if (room.kind === 'shop') paintShop(ctx, room);
  if (room.kind === 'penance') paintPenance(ctx, rng, room);
  if (room.theme === 'grimoire') {
    for (const x of [144, 336]) stamp(ctx, 'banner-grimoire', x, 2 * TILE + 1);
    stamp(ctx, 'carpet', 240, 192);
  }

  if (room.kind === 'arena') paintCourt(ctx, rng);
  if (room.kind === 'witch') paintCircle(ctx, room);
  if (room.kind === 'cleric') paintWindows(ctx);

  if (room.kind === 'start') {
    // The well shaft the hero came down
    ctx.fillStyle = 'rgba(190,205,230,0.10)';
    ctx.beginPath(); ctx.ellipse(240, 132, 46, 26, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(240, 132, 32, 18, 0, 0, 7); ctx.fill();
  }
  if (room.channels?.length) paintChannels(ctx, room.channels, room.seed);
  paintWallDamage(ctx, room, floorNo);
  if (room.crack) paintCrack(ctx, room, room.crack.dir);
  for (const d of room.decals) paintDecal(ctx, d);
  paintPits(ctx, room);
}
