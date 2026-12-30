import Phaser from 'phaser';
import { framesOf } from './poses';

/** Drawings from PNG files; the file name is the texture key and replaces a code-drawn texture with the same key. Keys from the folders in PREFIXED start with the name of the folder. */
const files = import.meta.glob<string>('../../assets/gfx/{props,items,dungeon,characters,bosses,effects,gear,life}/*.png', { eager: true, query: '?inline', import: 'default' });
/** Pictures of the menu screens and of the interface in screen pixels; their texture keys start with "menu-" and "ui-". The icon is used by index.html. */
const menu = import.meta.glob<string>(['../../assets/gfx/{menu,ui}/*', '!**/icon.png'], { eager: true, query: '?inline', import: 'default' });
/** Image pixels per world pixel (same as DENSITY in tools/sheet.py). */
export const DENSITY = 2;
/** Strips of animation frames, named f0, f1 and so on. Those of characters are in poses.ts. */
const FRAMES: Record<string, number> = {
  bosses: 4, life: 4, 'torch.png': 3, 'keeper.png': 6, 'warbell.png': 3, 'gambler.png': 2, 'obelisk.png': 2, 'prisoner.png': 8, 'witch.png': 8, 'cleric.png': 8, 'prince.png': 4, 'asleep.png': 3,
  'bile-spray.png': 2, 'bile-glob.png': 4, 'bile-splash.png': 4, 'bile-puddle.png': 2,
  'web-ball.png': 3, 'web-net.png': 3, 'crystal-star.png': 3, 'crystal-burst.png': 3,
  'gaze-eye.png': 3, 'gaze-beam.png': 4, 'gaze-hit.png': 4, 'rift-crack.png': 4, 'rift-burst.png': 4, 'fire.webp': 4,
  'vat.png': 4, 'maiden.png': 5, 'trough.png': 3,
  'soul.png': 6, 'soul-big.png': 6, 'soul-birth.png': 6, 'soul-taken.png': 6,
  'founder.png': 16, 'founder-eyes.png': 16, 'vent.png': 4, 'steam.png': 4,
  'flame-wall.png': 4, 'stone-eye.png': 4, 'tame-mimic.png': 4, 'spell-rat.png': 4, 'captcha-board.png': 4, 'staff-ray.png': 8, 'iron-ball.png': 4, 'crit-star.png': 2, 'firefly.png': 2,
};
/** Drawings with their frames in more than one row. */
const ROWS: Record<string, number> = { 'founder.png': 2, 'founder-eyes.png': 2 };
/** Folders where a file may have the same name as one somewhere else: rat.png is a guard of the shop and an animal in the background. */
const PREFIXED = ['menu', 'ui', 'gear', 'life'];
/** Frames of the bars in a door, from raised to closed. */
export const GATE_FRAMES = 5;
const images = new Map<string, { img: HTMLImageElement; frames: number; rows: number }>();

/** Decodes the images before the game starts, so textures can be created synchronously later. */
export async function loadImages(): Promise<void> {
  await Promise.all(Object.entries({ ...files, ...menu }).map(async ([path, src]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const [folder, file] = path.split('/').slice(-2), name = file.replace(/\.\w+$/, '');
    images.set(PREFIXED.includes(folder) ? `${folder}-${name}` : name, { img, rows: ROWS[file] ?? 1, frames: FRAMES[file] ?? (file.startsWith('gate') ? GATE_FRAMES : folder === 'characters' ? framesOf(name) : FRAMES[folder] ?? 1) });
  }));
}

export function addImages(scene: Phaser.Scene): void {
  for (const [key, { img, frames, rows }] of images) {
    // Parts of the heroes, which outfit.ts puts together
    if (key.startsWith('gear-')) continue;
    const texture = scene.textures.addImage(key, img)!, across = frames / rows, w = img.width / across, h = img.height / rows;
    if (/^(menu|ui)-/.test(key)) texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (frames > 1) for (let i = 0; i < frames; i++) texture.add(`f${i}`, 0, (i % across) * w, Math.floor(i / across) * h, w, h);
  }
}

const boxes = new Map<string, { x: number; y: number; w: number; h: number }>();
/** The part of the first frame that is not empty, in image pixels. */
export function boxOf(key: string): { x: number; y: number; w: number; h: number } {
  const known = boxes.get(key);
  if (known) return known;
  const { img, frames, rows } = images.get(key)!, w = (img.width * rows) / frames, h = img.height / rows, c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let left = w, top = h, right = 0, bottom = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 40) { left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
  const box = { x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) };
  boxes.set(key, box);
  return box;
}

/** A picture for drawing on a canvas. */
export const imageOf = (key: string): HTMLImageElement => images.get(key)!.img;

/** The hero with everything they wear, painted by outfit.ts. */
export const DRESSED = 'hero-dressed';
/** The scale at which a drawing has the right size in the game world. */
export const scaleOf = (key: string): number => (images.has(key) || key === DRESSED ? 1 / DENSITY : 1);
