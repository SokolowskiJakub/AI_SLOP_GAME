import type Phaser from 'phaser';
import { make, type Ctx } from '../art/canvas';
import { HUD_H, VIEW_W } from '../view';

/** Small frames come in these colours, cut by tools/cut_interface.py; the one of a window is always iron. */
export type Trim = 'stone' | 'gold';

/** Pictures of the interface: 1 pixel is 1 screen pixel. */
export const pic = (scene: Phaser.Scene, key: string): CanvasImageSource => scene.textures.get(`ui-${key}`).getSourceImage() as HTMLImageElement;

/** Draws a frame of any size out of a square one: its corners keep their size, everything between them is stretched. corner: in the picture, to: on the screen, inner: where the colour of the window begins, still under the frame. */
function nine(ctx: Ctx, img: CanvasImageSource, side: number, w: number, h: number, corner: number, to: number, inner: number, fill: string): void {
  const sx = [0, corner, side - corner, side], dx = [0, to, w - to, w], dy = [0, to, h - to, h];
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = fill;
  ctx.fillRect(inner, inner, w - 2 * inner, h - 2 * inner);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== 1 || j !== 1) ctx.drawImage(img, sx[i], sx[j], sx[i + 1] - sx[i], sx[j + 1] - sx[j], dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
}

/** Large window frame, anchored at the top left corner. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = '#15111c'): Phaser.GameObjects.Image {
  const key = `window-${w}x${h}-${fill}`;
  if (!scene.textures.exists(key)) make(scene, key, w, h, (ctx) => nine(ctx, pic(scene, 'window'), 168, w, h, 32, 32, 6, fill));
  return scene.add.image(x, y, key).setOrigin(0);
}

/** Small item frame, anchored at the centre. */
export const slot = (scene: Phaser.Scene, x: number, y: number, size: number, trim: Trim = 'stone'): Phaser.GameObjects.Image => setTrim(scene.add.image(x, y, 'px'), size, trim);

export function setTrim(image: Phaser.GameObjects.Image, size: number, trim: Trim): Phaser.GameObjects.Image {
  const key = `slot-${size}-${trim}`, { scene } = image, to = Math.min(20, Math.round(size / 4)), inner = Math.max(2, Math.round(to * 0.2));
  if (!scene.textures.exists(key)) make(scene, key, size, size, (ctx) => nine(ctx, pic(scene, `slot-${trim}`), 104, size, size, 20, to, inner, '#1d1826'));
  return image.setTexture(key);
}

/** The groove for experience at the bottom of the bar, and where the picture around it stands. */
export const XP = { x: 60, y: HUD_H - 13, w: 1511, h: 8 };

/** The bar at the top of the screen: a dark wall, and in front of it the long bar of experience with a flask at its beginning. */
export function hudBar(scene: Phaser.Scene): void {
  if (!scene.textures.exists('hud-bar')) make(scene, 'hud-bar', VIEW_W, HUD_H, (ctx) => {
    for (let x = 0; x < VIEW_W; x += 120) ctx.drawImage(pic(scene, 'wall'), x, 0);
    const shade = ctx.createLinearGradient(0, 0, 0, HUD_H);
    for (const [at, alpha] of [[0, 0.62], [0.35, 0.3], [0.75, 0.4], [1, 0.85]]) shade.addColorStop(at, `rgba(7, 5, 11, ${alpha})`);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
  });
  scene.add.image(0, 0, 'hud-bar').setOrigin(0);
  scene.add.image(0, XP.y - 46, 'ui-xp-bar').setOrigin(0);
}
