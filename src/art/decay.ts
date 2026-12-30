import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { FLOORS } from '../data/floors';
import { spouts } from '../world/channels';
import { isGuest, type Room } from '../world/dungeon';
import { DOOR_TILES, FLOOR, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';
import { northWay, torchSpots } from '../world/lining';
import { DENSITY, imageOf } from './images';

type Ctx = CanvasRenderingContext2D;
type Color = [number, number, number];

/**
 * The state of the lower floors: moss, slime and webs in the Nests, water, algae and holes in the walls under the Bell, soot, ash and rust in the Foundry.
 * It is only a look: nothing here blocks the way, slows down or hurts.
 */

/** The floor inside the walls, in world pixels and in drawing pixels. */
const X0 = FLOOR.c0 * TILE, Y0 = FLOOR.r0 * TILE, W = (FLOOR.c1 - FLOOR.c0 + 1) * TILE, H = (FLOOR.r1 - FLOOR.r0 + 1) * TILE;
/** Tiles of the passages of the current room, as numbers: what covers the floor goes on through the doors. */
const passages = new Set<number>();

/** Smooth noise from 0 to 1; cell: size of its blobs in drawing pixels. */
export function noise(rng: Rng, cell: number, stretch = 1): (x: number, y: number) => number {
  const N = 32, v = Array.from({ length: N * N }, () => rng.next()), smooth = (t: number) => t * t * (3 - 2 * t);
  return (px, py) => {
    const x = px / (cell * stretch), y = py / cell, x0 = Math.floor(x), y0 = Math.floor(y), tx = smooth(x - x0), ty = smooth(y - y0);
    const at = (c: number, r: number) => v[(r & (N - 1)) * N + (c & (N - 1))];
    return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
  };
}

/** Paints the floor and the passages pixel by pixel, counted from the corner of the room; paint returns a colour with its strength, or null to leave the slab as it is. */
function cover(ctx: Ctx, paint: (x: number, y: number) => [Color, number] | null): void {
  const canvas = document.createElement('canvas'), pw = ROOM_W * DENSITY, ph = ROOM_H * DENSITY;
  canvas.width = pw;
  canvas.height = ph;
  const c = canvas.getContext('2d')!, img = c.createImageData(pw, ph);
  for (let y = 0, i = 0; y < ph; y++)
    for (let x = 0; x < pw; x++, i += 4) {
      const col = Math.floor(x / DENSITY / TILE), row = Math.floor(y / DENSITY / TILE);
      if ((col < FLOOR.c0 || col > FLOOR.c1 || row < FLOOR.r0 || row > FLOOR.r1) && !passages.has(row * 100 + col)) continue;
      const p = paint(x - X0 * DENSITY, y - Y0 * DENSITY);
      if (!p) continue;
      [img.data[i], img.data[i + 1], img.data[i + 2]] = p[0];
      img.data[i + 3] = p[1] * 255;
    }
  c.putImageData(img, 0, 0);
  ctx.drawImage(canvas, 0, 0, ROOM_W, ROOM_H);
}

/** Water on the floor of the current room, one byte per world pixel. */
const pools = new Uint8Array(W * H);
export const inWater = (x: number, y: number): boolean => x >= X0 && y >= Y0 && x < X0 + W && y < Y0 + H && pools[(Math.floor(y) - Y0) * W + Math.floor(x) - X0] > 0;

function moss(ctx: Ctx, rng: Rng): void {
  const big = noise(rng, 90), small = noise(rng, 18), grain = noise(rng, 3), rot = noise(rng, 70);
  cover(ctx, (x, y) => {
    const m = big(x, y) * 0.66 + small(x, y) * 0.34, g = grain(x, y);
    // Frayed edges: the closer to the edge of a patch, the fewer tufts
    if (m > 0.55 && g > 0.62 - (m - 0.55) * 4) return g > 0.72 ? [[104, 128, 58], 0.62] : m > 0.64 ? [[62, 84, 38], 0.62] : [[74, 92, 44], 0.5];
    return rot(x, y) * 0.8 + small(x, y) * 0.2 > 0.6 ? [[22, 18, 14], 0.34] : null;
  });
  // Slime dried long ago, much darker than the bile that hurts
  const slime = imageOf('slime'), w = slime.width / DENSITY, h = slime.height / DENSITY;
  for (let i = rng.int(1, 3); i > 0; i--) {
    ctx.save();
    ctx.translate(Math.round(rng.range(X0 + w, X0 + W - w)), Math.round(rng.range(Y0 + h, Y0 + H - h)));
    ctx.scale(rng.pick([-1, 1]), rng.pick([-1, 1]));
    ctx.filter = 'brightness(0.5) saturate(0.7)';
    ctx.globalAlpha = 0.8;
    ctx.drawImage(slime, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

function water(ctx: Ctx, rng: Rng): void {
  const big = noise(rng, 110), small = noise(rng, 26), wave = noise(rng, 5, 7), level = rng.range(0.5, 0.58);
  cover(ctx, (x, y) => {
    const deep = big(x, y) * 0.8 + small(x, y) * 0.2 - level;
    if (deep > 0 && x % DENSITY === 0 && y % DENSITY === 0 && x >= 0 && y >= 0 && x < W * DENSITY && y < H * DENSITY) pools[(y / DENSITY) * W + x / DENSITY] = 1;
    if (deep < -0.035) return null;
    if (deep < 0) return [[6, 8, 18], 0.4];
    if (deep < 0.009) return [[104, 146, 172], 0.75];
    const crest = wave(x, y);
    if (crest > 0.86) return [[98, 146, 176], 0.6];
    if (deep < 0.05) return [[52, 88, 116], 0.62];
    return deep < 0.13 ? [[38, 68, 96], 0.72] : [[28, 52, 80], 0.8];
  });
}

/** Soot in the corners of the slabs, ash blown into drifts, and flakes that have flown off the anvils. */
function soot(ctx: Ctx, rng: Rng): void {
  const big = noise(rng, 84), small = noise(rng, 17), grain = noise(rng, 2), drift = noise(rng, 46, 2.4);
  cover(ctx, (x, y) => {
    const dark = big(x, y) * 0.68 + small(x, y) * 0.32, g = grain(x, y);
    if (dark > 0.55 && g > 0.5 - (dark - 0.55) * 5) return [[12, 9, 10], Math.min(0.5, 0.2 + (dark - 0.55) * 3)];
    const ash = drift(x, y) * 0.74 + small(x, y) * 0.26;
    if (ash > 0.6 && g > 0.74 - (ash - 0.6) * 4) return g > 0.8 ? [[136, 124, 114], 0.42] : [[100, 90, 84], 0.36];
    return g > 0.94 ? [[158, 82, 40], 0.5] : null;
  });
}

/** Nothing grows in the rooms of those who still look after them. */
const isTidy = ({ theme, kind }: Room): boolean => theme === 'grimoire' || kind === 'cleric';

/** What grows on the floor or floods it; painted right on the slabs. */
export function paintGround(ctx: Ctx, room: Room, floorNo: number): void {
  pools.fill(0);
  passages.clear();
  for (const dir of Object.keys(room.doors) as Dir[]) for (const [c, r] of DOOR_TILES[dir]) passages.add(r * 100 + c);
  // The ring of an arena has to stay readable, and books do not like water
  if (floorNo === 1 || room.kind === 'final' || isTidy(room)) return;
  const rng = new Rng(room.seed + 77);
  [moss, water, soot][floorNo - 2](ctx, rng);
}

/** The middles of the furnace doors in the north wall: only in the Foundry, away from torches, lions and the door. */
export function furnaceDoors(room: Room, floorNo: number): number[] {
  if (floorNo !== 4 || room.kind === 'secret' || isGuest(room.kind) || isTidy(room) || room.kind === 'armory' || room.kind === 'shop' || room.kind === 'vat' || room.kind === 'penance') return [];
  // Two of them in the hall of the Bellfounder, unless the door is there
  if (room.kind === 'final') return room.doors.n === undefined ? [208, 272] : [];
  const rng = new Rng(room.seed + 98), taken = [...torchSpots(room).map((x) => [x, 19]), ...spouts(room.channels).map((x) => [x, 24]), ...(northWay(room) ? [[ROOM_W / 2, 42]] : [])], out: number[] = [];
  for (let tries = 0, count = rng.int(1, 2); tries < 30 && out.length < count; tries++) {
    const x = Math.round(rng.range(X0 + 14, X0 + W - 14));
    if (taken.some(([at, half]) => Math.abs(at - x) < half)) continue;
    taken.push([x, 60]);
    out.push(x);
  }
  return out;
}

/** Vines and webs, or holes and algae, or furnaces on the north wall, away from torches and the door. */
export function paintWallDamage(ctx: Ctx, room: Room, floorNo: number): void {
  // On the first floor only the walls of hidden rooms are in such a state
  const secret = room.kind === 'secret';
  if (floorNo === 4) for (const x of furnaceDoors(room, floorNo)) furnace(ctx, x);
  if ((floorNo === 1 && !secret) || room.kind === 'final' || isTidy(room) || (floorNo === 4 && !secret)) return;
  const rng = new Rng(room.seed + 99), top = Y0 - 18, taken: [number, number][] = torchSpots(room).map((x) => [x, 8]);
  if (northWay(room)) taken.push([ROOM_W / 2, 31]);
  const hang = (key: string, count: number, y: number, trim = 0) => {
    // Nobody has drawn a hole in the walls of the Foundry, so it is one from the Crypts in its bricks
    const img = key === 'breach-4' ? inBricks('breach-1', floorNo) : imageOf(key), w = img.width / DENSITY, h = img.height / DENSITY;
    for (let tries = count * 6; tries > 0 && count > 0; tries--) {
      const x = Math.round(rng.range(X0 + w / 2, X0 + W - w / 2));
      if (taken.some(([tx, half]) => Math.abs(tx - x) < half + w / 2 - 2)) continue;
      taken.push([x, w / 2]);
      count--;
      // Rows cut from the top make every bunch hang down to another height
      const cut = rng.int(0, trim);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rng.pick([-1, 1]), 1);
      ctx.drawImage(img, 0, cut * DENSITY, img.width, img.height - cut * DENSITY, -w / 2, 0, w, h - cut);
      ctx.restore();
    }
  };
  if (secret) hang('webs', rng.int(1, 2), top);
  if (floorNo === 3 || secret) hang(floorNo === 3 ? 'breach' : `breach-${floorNo}`, rng.int(1, 3), top - 1);
  if (floorNo === 3) hang('algae', rng.int(3, 5), top, 9);
  if (floorNo === 2) hang('vines', rng.int(3, 5), top, 6);
  if (floorNo === 3 && !secret) return;
  const web = imageOf('cobweb'), w = web.width / DENSITY, h = web.height / DENSITY;
  ctx.drawImage(web, X0, top, w, h);
  ctx.save();
  ctx.translate(X0 + W, top);
  ctx.scale(-1, 1);
  ctx.drawImage(web, 0, 0, w, h);
  ctx.restore();
}

/** A furnace behind an iron door, soot over it and its light on the floor. */
function furnace(ctx: Ctx, x: number): void {
  const img = imageOf('furnacedoor'), w = img.width / DENSITY, h = img.height / DENSITY, top = Y0 - 18, glow = ctx.createRadialGradient(x + 3, Y0 + 4, 2, x + 3, Y0 + 4, 34);
  const smoke = ctx.createLinearGradient(0, top, 0, top + 9);
  smoke.addColorStop(0, 'rgba(8,6,8,0.75)');
  smoke.addColorStop(1, 'rgba(8,6,8,0)');
  ctx.fillStyle = smoke;
  ctx.fillRect(x - 13, top, 26, 9);
  ctx.drawImage(img, x - w / 2, Y0 + 1 - h, w, h);
  glow.addColorStop(0, 'rgba(255,140,50,0.34)');
  glow.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 32, Y0, 70, 40);
}

const masonry = new Map<string, HTMLCanvasElement>();
/** Mean colour of the bricks in the walls of a floor, without the joints between them. */
export function brickColor(floorNo: number): Color {
  const { data } = pixelsOf(imageOf(`wall-${floorNo}`)), sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 90) { n++; for (let k = 0; k < 3; k++) sum[k] += data[i + k]; }
  return sum.map((v) => v / n) as Color;
}

function pixelsOf(img: HTMLImageElement): ImageData {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height);
}

/** A drawing of torn masonry in the bricks of the given floor: its light and shade, their colour, and whatever grows there. */
export function inBricks(key: string, floorNo: number): HTMLCanvasElement {
  const name = `${key}@${floorNo}`, known = masonry.get(name);
  if (known) return known;
  const data = pixelsOf(imageOf(key)), px = data.data, { width: w, height: h } = data, stone = brickColor(floorNo);
  let light = 0, n = 0;
  const lightOf = (i: number) => px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] && lightOf(i) > 32) { light += lightOf(i); n++; }
  const mean = light / n, rng = new Rng(900 + floorNo), patch = noise(rng, 7), grain = noise(rng, 2);
  const green: Color[] | undefined = floorNo === 2 ? [[54, 74, 34], [84, 108, 46], [126, 150, 66]] : floorNo === 3 ? [[26, 52, 50], [44, 82, 70], [78, 116, 92]] : floorNo === 4 ? [[30, 24, 24], [66, 46, 36], [116, 70, 40]] : undefined;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!px[i + 3]) continue;
    const l = lightOf(i) / mean, p = patch(x, y), g = grain(x, y);
    // The opening itself and the joints stay dark
    const moss = green && lightOf(i) > 32 && p > 0.62 ? green[g > 0.62 ? 2 : g > 0.35 ? 1 : 0] : undefined;
    for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, (moss ? moss[k] * 0.7 + stone[k] * 0.3 : stone[k]) * l);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.putImageData(data, 0, 0);
  masonry.set(name, c);
  return c;
}

/** Furnishings known from the first floor that look worse further down. Chests and kegs stay as they are, so they are easy to spot. */
const WEATHERED = ['pillar', 'broken', 'statue', 'sarcophagus', 'shelf', 'altar', 'barrel', 'crate', 'jar', 'rock', 'rock-2', 'rock-3', 'rubble'];

/** The texture of a furnishing on the given floor. */
export const weathered = (key: string, floorNo: number): string => (floorNo > 1 && WEATHERED.includes(key) ? `${key}@${floorNo}` : key);

/** Moss grows over everything in the Nests, water has stood under the Bell for ages, and soot settles on everything in the Foundry. */
export function addWeathered(scene: Phaser.Scene): void {
  FLOORS.forEach((_, i) => scene.textures.addCanvas(`heap@${i + 1}`, inBricks('heap', i + 1)));
  for (const floorNo of [2, 3, 4])
    WEATHERED.forEach((key, n) => {
      const img = imageOf(key), { width: w, height: h } = img, tex = scene.textures.createCanvas(weathered(key, floorNo), w, h)!, ctx = tex.context;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h), px = data.data, rng = new Rng(500 + n * 7 + floorNo);
      const patch = noise(rng, 9), grain = noise(rng, 2), tide = Math.round(h * (h > 44 ? 0.62 : 0.5));
      for (let x = 0; x < w; x++) {
        // How far down from the first solid pixel of this column we are
        let under = 0;
        for (let y = 0; y < h; y++) {
          const i = (y * w + x) * 4;
          if (!px[i + 3]) { under = 0; continue; }
          under++;
          if (px[i] + px[i + 1] + px[i + 2] < 50) continue;
          const set = ([r, g, b]: Color, q: number) => { px[i] += (r - px[i]) * q; px[i + 1] += (g - px[i + 1]) * q; px[i + 2] += (b - px[i + 2]) * q; };
          const p = patch(x, y), g = grain(x, y);
          if (floorNo === 2) {
            px[i] *= 0.84; px[i + 1] *= 0.9; px[i + 2] *= 0.68;
            const tuft = under < 3 + p * 9 && p > 0.38, creeping = p > 0.66 || (y > h - 7 && p > 0.42);
            if (tuft || creeping) set(g > 0.62 ? [126, 150, 66] : g > 0.35 ? [84, 108, 46] : [54, 74, 34], tuft ? 0.85 : 0.6);
          } else if (floorNo === 4) {
            px[i] *= 0.9; px[i + 1] *= 0.8; px[i + 2] *= 0.74;
            // Ash on top, rust in patches, soot from below
            if (under < 2 + p * 4 && p > 0.42) set(g > 0.55 ? [128, 118, 110] : [92, 84, 80], 0.55);
            else if (p > 0.64) set(g > 0.55 ? [150, 82, 42] : [104, 58, 34], 0.45);
            if (y > h - 9 + p * 5) set([20, 15, 16], 0.5);
          } else {
            px[i] *= 0.7; px[i + 1] *= 0.84; px[i + 2] *= 0.98;
            const line = tide + Math.round(p * 3);
            if (y > line) set([30, 52, 58], 0.42);
            else if (y === line) set([112, 142, 128], 0.6);
            if (y > line && g > 0.7 && p > 0.45) set([58, 92, 62], 0.75);
            if (y > h - 4) set([52, 88, 116], 0.55);
          }
        }
      }
      ctx.putImageData(data, 0, 0);
      tex.refresh();
    });
}
