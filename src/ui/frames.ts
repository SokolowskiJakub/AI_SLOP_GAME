import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { make, type Ctx } from '../art/canvas';
import { HUD_H, VIEW_W } from '../view';

/** Frame trims: light edge, middle, shadow. */
const TRIMS = {
  iron: ['#8799a6', '#4b5a6b', '#2b3440'],
  dim: ['#372d45', '#2a2234', '#1d1826'],
  stone: ['#857a90', '#574a64', '#372d45'],
  gold: ['#ffe9a3', '#e8a93c', '#8a5a22'],
  violet: ['#c79bf0', '#7a49ad', '#43295f'],
  blood: ['#e8655a', '#a02c34', '#5e1a25'],
} as const;
export type Trim = keyof typeof TRIMS;

/** Interface elements are drawn like the rest of the art: 1 drawing pixel is 2 screen pixels. */
const PX = 2;
const DARK = '#07050b';

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** A frame with a 2-pixel trim and a sunken middle; large ones have riveted corner plates. lining: what lies in the middle instead of a plain colour. */
export function drawFrame(ctx: Ctx, w: number, h: number, trim: Trim, fill: string, corners: boolean, lining?: HTMLCanvasElement): void {
  const [hi, mid, lo] = TRIMS[trim];
  rect(ctx, DARK, 1, 0, w - 2, h);
  rect(ctx, DARK, 0, 1, w, h - 2);
  rect(ctx, mid, 1, 1, w - 2, h - 2);
  rect(ctx, hi, 1, 1, w - 2, 1);
  rect(ctx, hi, 1, 1, 1, h - 2);
  rect(ctx, lo, 1, h - 2, w - 2, 1);
  rect(ctx, lo, w - 2, 1, 1, h - 2);
  rect(ctx, DARK, 3, 3, w - 6, h - 6);
  if (lining) ctx.drawImage(lining, 4, 4); else rect(ctx, fill, 4, 4, w - 8, h - 8);
  ctx.globalAlpha = 0.35;
  rect(ctx, DARK, 4, 4, w - 8, 2);
  rect(ctx, DARK, 4, 4, 2, h - 8);
  ctx.globalAlpha = 1;
  if (!corners) return;
  for (const [x, y] of [[0, 0], [w - 9, 0], [0, h - 9], [w - 9, h - 9]]) {
    rect(ctx, DARK, x, y, 9, 9);
    rect(ctx, mid, x + 1, y + 1, 7, 7);
    rect(ctx, hi, x + 1, y + 1, 7, 1);
    rect(ctx, lo, x + 1, y + 7, 7, 1);
    rect(ctx, DARK, x + 3, y + 3, 3, 3);
    rect(ctx, TRIMS.gold[1], x + 3, y + 3, 2, 2);
    rect(ctx, TRIMS.gold[0], x + 3, y + 3, 1, 1);
  }
}

/** Frame texture of the given screen size; created once and reused. */
function frameKey(scene: Phaser.Scene, w: number, h: number, trim: Trim, fill: string, corners: boolean): string {
  const key = `frame-${w}x${h}-${trim}-${fill}-${corners}`;
  if (!scene.textures.exists(key)) make(scene, key, w / PX, h / PX, (ctx) => drawFrame(ctx, w / PX, h / PX, trim, fill, corners));
  return key;
}

/** Large window frame, anchored at the top left corner. */
export const panel = (scene: Phaser.Scene, x: number, y: number, w: number, h: number, trim: Trim = 'iron', fill = '#15111c'): Phaser.GameObjects.Image =>
  scene.add.image(x, y, frameKey(scene, w, h, trim, fill, true)).setOrigin(0).setScale(PX);

/** Small item frame, anchored at the centre. */
export const slot = (scene: Phaser.Scene, x: number, y: number, size: number, trim: Trim = 'dim'): Phaser.GameObjects.Image =>
  setTrim(scene.add.image(x, y, 'px').setScale(PX), size, trim);

export const setTrim = (image: Phaser.GameObjects.Image, size: number, trim: Trim): Phaser.GameObjects.Image =>
  image.setTexture(frameKey(image.scene, size, size, trim, trim === 'dim' ? '#0e0b14' : '#1d1826', false));

/** The bar at the top of the screen: stone blocks and an iron strip with a groove for experience. */
export const XP_Y = HUD_H - 12, XP_H = 8;

export function hudBar(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const w = VIEW_W / PX, h = HUD_H / PX;
  if (!scene.textures.exists('hud-bar')) make(scene, 'hud-bar', w, h, (ctx) => {
    const rng = new Rng(77);
    rect(ctx, DARK, 0, 0, w, h);
    for (let row = 0; row < 3; row++)
      for (let x = row % 2 ? -22 : 0; x < w; ) {
        const len = rng.int(34, 58), y = row * 18 - 1, shade = rng.pick(['#15111c', '#17131f', '#1a1523']);
        rect(ctx, shade, x, y, len - 1, 17);
        rect(ctx, '#221c2c', x, y, len - 1, 1);
        rect(ctx, '#0f0c15', x, y + 16, len - 1, 1);
        for (let i = 0; i < 5; i++) rect(ctx, rng.chance(0.5) ? '#1e1828' : '#110e17', x + rng.int(1, len - 4), y + rng.int(2, 14), rng.int(1, 3), 1);
        x += len;
      }
    const [hi, mid, lo] = TRIMS.iron;
    rect(ctx, DARK, 0, h - 9, w, 9);
    rect(ctx, hi, 0, h - 8, w, 1);
    rect(ctx, mid, 0, h - 7, w, 6);
    rect(ctx, lo, 0, h - 1, w, 1);
    rect(ctx, DARK, 0, h - 6, w, XP_H / PX);
    for (let x = 0; x <= w; x += w / 10) { rect(ctx, DARK, x - 3, h - 9, 6, 9); rect(ctx, mid, x - 2, h - 8, 4, 7); rect(ctx, hi, x - 1, h - 6, 2, 1); rect(ctx, lo, x - 1, h - 5, 2, 2); }
  });
  return scene.add.image(0, 0, 'hud-bar').setOrigin(0).setScale(PX);
}
