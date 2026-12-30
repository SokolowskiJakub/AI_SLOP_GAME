import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { FLOORS } from '../data/floors';
import { make, sheet, type Ctx } from './canvas';
import { inBricks, noise } from './decay';
import { DENSITY, imageOf } from './images';
import { pebbles, rect } from './ruin';

/** The shaft between two floors as the scene of the descent shows it, in world pixels: its walls, the ledge at the top, the line where the bricks of two floors meet and the ground below. */
export const SHAFT = { w: 320, h: 475, left: 60, right: 260, top: 100, meet: 250, ground: 420 } as const;
/** Two flights of stairs with a landing between them. rise: how much lower every next step is. */
export const STAIRS = { step: 8, count: 18, rise: 160 / 18, first: 89, second: 231, middle: 260 } as const;
/** The way out at the bottom. */
export const WAY_OUT = 205;
/** Size of a drawn step; the ones above and below cover most of it. */
const BLOCK = { w: 10, h: 19, looks: 4 };
/** Rows of bricks are this high, and one brick is this long. */
const ROW = 6, BRICK = 12;

/** A wall of any size. The texture repeats, but every few rows it begins at another brick, so skulls and plates do not stand in columns. */
function bricks(ctx: Ctx, rng: Rng, floorNo: number, x0: number, y0: number, w: number, h: number): void {
  const img = imageOf(`wall-${floorNo}`), size = img.width / DENSITY, band = size / 2;
  for (let y = 0; y < h; y += band) {
    const shift = rng.int(0, size / BRICK - 1) * BRICK, high = Math.min(band, h - y);
    for (let x = -shift; x < w; x += size) {
      const from = Math.max(0, -x), wide = Math.min(size, w - x) - from;
      ctx.drawImage(img, from * DENSITY, (y % size) * DENSITY, wide * DENSITY, high * DENSITY, x0 + x + from, y0 + y, wide, high);
    }
  }
}

const stamp = (ctx: Ctx, img: HTMLImageElement | HTMLCanvasElement, x: number, bottom: number): void => ctx.drawImage(img, Math.round(x - img.width / DENSITY / 2), bottom - img.height / DENSITY, img.width / DENSITY, img.height / DENSITY);

/** The rock between two floors, and the torn edges of the bricks above and below it. */
function strata(ctx: Ctx, rng: Rng, from: number, to: number): void {
  const { w, h, meet } = SHAFT, wave = noise(rng, 26), grain = noise(rng, 3), clod = noise(rng, 9);
  const upper = (x: number) => Math.round((meet - 26 + wave(x, 5) * 30) / ROW) * ROW, lower = (x: number) => Math.round((meet + 14 + wave(x, 90) * 26) / ROW) * ROW;
  const part = (floorNo: number, y0: number, y1: number, inside: (x: number) => [number, number]) => {
    ctx.save();
    ctx.beginPath();
    for (let x = 0; x < w; x += ROW) { const [a, b] = inside(x); ctx.rect(x, a, ROW, b - a); }
    ctx.clip();
    bricks(ctx, rng, floorNo, 0, y0, w, y1 - y0);
    ctx.restore();
  };
  for (let y = meet - 40; y < meet + 50; y += 0.5) for (let x = 0; x < w; x += 0.5) {
    const c = clod(x, y), g = grain(x, y);
    rect(ctx, c > 0.62 ? (g > 0.5 ? '#4b3f3a' : '#3d3330') : g > 0.66 ? '#33292a' : c < 0.32 ? '#1b1518' : '#272021', x, y, 0.5, 0.5);
  }
  pebbles(ctx, rng, 130, () => rng.range(0, w), () => rng.range(meet - 14, meet + 26));
  part(from, 0, meet + 20, (x) => [0, upper(x)]);
  part(to, meet - (meet % ROW), h, (x) => [lower(x), h]);
  // The upper bricks throw a shadow on the rock, and the lower ones have lost their mortar
  for (let x = 0; x < w; x += ROW) {
    rect(ctx, 'rgba(4,3,7,0.6)', x, upper(x), ROW, 3);
    rect(ctx, 'rgba(4,3,7,0.75)', x, lower(x) - 1, ROW, 1);
  }
  const { fringe } = FLOORS[to - 1].shaft!;
  for (const x of [84, 128, 176, 226]) if (rng.chance(0.85)) {
    const img = imageOf(rng.pick(fringe)), at = x + rng.int(-6, 6);
    ctx.drawImage(img, at - img.width / DENSITY / 2, lower(at) - 5, img.width / DENSITY, img.height / DENSITY);
  }
}

/** The passage through which the hero comes in from the arena. */
function passage(ctx: Ctx, rng: Rng, floorNo: number): void {
  const { left, top } = SHAFT;
  bricks(ctx, rng, floorNo, 0, top - 36, left, 36);
  rect(ctx, 'rgba(5,4,10,0.78)', 0, top - 36, left, 36);
  rect(ctx, '#060409', 0, top - 38, left, 3);
  rect(ctx, FLOORS[floorNo - 1].look.rim, 0, top - 39, left, 1);
  const slab = inBricks('step', floorNo);
  for (let x = left - 29; x > -29; x -= 29) ctx.drawImage(slab, x, top - 2, 29, 8.5);
}

/** The arch at the bottom, with the light of the new floor behind it. */
function wayOut(ctx: Ctx, floorNo: number): void {
  const { ground } = SHAFT, bottom = ground - 3, { light } = FLOORS[floorNo - 1].shaft!, arch = inBricks('arch-n', floorNo);
  for (let y = 0; y < 30; y++) {
    const half = y < 12 ? Math.sqrt(144 - (12 - y) ** 2) + 1.5 : 13.5, x0 = Math.round(WAY_OUT - half), wide = Math.round(half) * 2;
    rect(ctx, '#07050b', x0, bottom - 30 + y, wide, 1);
    ctx.globalAlpha = Math.floor((y / 30) * 7) * 0.085;
    rect(ctx, light, x0, bottom - 30 + y, wide, 1);
    ctx.globalAlpha = 1;
  }
  stamp(ctx, arch, WAY_OUT, bottom);
}

function ground(ctx: Ctx, rng: Rng, floorNo: number): void {
  const { w, h, ground: y } = SHAFT, img = imageOf(`floor-${floorNo}`), size = img.width / DENSITY;
  bricks(ctx, rng, floorNo, 0, y + 9, w, h - y - 9);
  for (let i = 0; i < 9; i++) rect(ctx, `rgba(4,3,7,${0.3 + i * 0.07})`, 0, y + 9 + i * ROW, w, ROW);
  for (let x = 0; x < w; x += size) ctx.drawImage(img, 0, 0, img.width, 24, x, y - 3, size, 12);
  rect(ctx, 'rgba(255,244,230,0.14)', 0, y - 3, w, 0.5);
  rect(ctx, '#060409', 0, y + 8.5, w, 1.5);
}

/** Paints the whole shaft from one floor to the next, counted from 1, and the stones it is built of. The same seed gives the same shaft. */
export function paintShaft(scene: Phaser.Scene, from: number, to: number, seed: number): void {
  forgetShaft(scene);
  const { w, h, left, right, ground: low } = SHAFT, rng = new Rng(seed + to * 101);
  make(scene, 'shaft', w * DENSITY, h * DENSITY, (ctx) => {
    ctx.imageSmoothingEnabled = false;
    ctx.scale(DENSITY, DENSITY);
    strata(ctx, rng, from, to);
    const banner = (floorNo: number, x: number, y: number) => { const key = `banner-${FLOORS[floorNo - 1].boss}`, img = imageOf(key); ctx.drawImage(img, x, y, img.width / DENSITY, img.height / DENSITY); };
    banner(from, 152, 44);
    banner(to, 151, 372);
    rect(ctx, 'rgba(5,4,10,0.4)', left, 0, right - left, h);
    // The walls at the sides stand closer, so the far one is in their shadow
    for (let i = 0; i < 6; i++) for (const x of [left + i * 2, right - 2 - i * 2]) rect(ctx, `rgba(4,3,7,${0.5 - i * 0.08})`, x, 0, 2, h);
    for (const [x, edge, out] of [[0, left - 1.5, -1], [right, right, 1]]) {
      for (let i = 0; i < 6; i++) rect(ctx, `rgba(4,3,7,${0.12 + i * 0.13})`, out < 0 ? left - (i + 1) * 10 : right + i * 10, 0, 10, h);
      for (let y = 0; y < h; y += ROW) {
        const { rim } = FLOORS[(y < SHAFT.meet ? from : to) - 1].look, bite = rng.chance(0.12) ? 1 : 0;
        rect(ctx, rim, edge - out * -bite, y, 1.5, ROW - 0.5);
        rect(ctx, '#060409', out < 0 ? left : right - 0.5, y, 0.5, ROW);
      }
      if (!x) passage(ctx, rng, from);
    }
    ground(ctx, rng, to);
    wayOut(ctx, to);
    const things = rng.shuffle([...FLOORS[to - 1].shaft!.standing]);
    [243, 118, 76].forEach((x, i) => { if (things[i]) stamp(ctx, imageOf(things[i]), x, low - 1); });
  });
  for (const floorNo of [from, to]) {
    const slab = inBricks('step', floorNo), wall = imageOf(`wall-${floorNo}`), k = DENSITY;
    sheet(scene, `shaft-stair-${floorNo}`, BLOCK.w * k, BLOCK.h * k, BLOCK.looks, (ctx, i) => {
      ctx.drawImage(wall, i * 12, 0, BLOCK.w * k, (BLOCK.h - 8) * k, 0, 8 * k, BLOCK.w * k, (BLOCK.h - 8) * k);
      for (let y = 8; y < BLOCK.h; y++) rect(ctx, `rgba(4,3,7,${0.12 + (y - 8) * 0.035})`, 0, y * k, BLOCK.w * k, k);
      rect(ctx, '#060409', 0, (BLOCK.h - 1) * k, BLOCK.w * k, k);
      for (const x of [0, BLOCK.w * k - 1]) rect(ctx, '#060409', x, 10 * k, 1, BLOCK.h * k);
      ctx.drawImage(slab, 2 + i * 10, 0, BLOCK.w * k, 17, 0, 0, BLOCK.w * k, 17);
      rect(ctx, '#060409', 0, 17, BLOCK.w * k, 1);
    });
    make(scene, `shaft-ledge-${floorNo}`, slab.width, slab.height + 2, (ctx) => { ctx.drawImage(slab, 0, 0); rect(ctx, '#060409', 1, slab.height - 1, slab.width - 2, 2); });
  }
}

/** Frees the memory of a shaft that is already behind the hero. */
export function forgetShaft(scene: Phaser.Scene): void {
  for (const key of ['shaft', ...FLOORS.flatMap((_, i) => [`shaft-stair-${i + 1}`, `shaft-ledge-${i + 1}`])]) if (scene.textures.exists(key)) scene.textures.remove(key);
}
