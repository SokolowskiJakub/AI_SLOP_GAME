import Phaser from 'phaser';
import { framesOf } from './poses';

/** Drawings from PNG files; the file name is the texture key and replaces a code-drawn texture with the same key. */
const files = import.meta.glob<string>('../../assets/gfx/{props,items,dungeon,characters,bosses,effects,gear}/*.png', { eager: true, query: '?inline', import: 'default' });
/** Pictures of the menu screens in screen pixels; their texture keys start with "menu-". The icon is used by index.html. */
const menu = import.meta.glob<string>(['../../assets/gfx/menu/*', '!**/icon.png'], { eager: true, query: '?inline', import: 'default' });
/** Image pixels per world pixel (same as DENSITY in tools/sheet.py). */
export const DENSITY = 2;
/** Strips of animation frames, named f0, f1 and so on. Those of characters are in poses.ts. */
const FRAMES: Record<string, number> = {
  bosses: 4, 'torch.png': 3, 'keeper.png': 6, 'gambler.png': 2, 'obelisk.png': 2, 'prisoner.png': 8, 'asleep.png': 3,
  'bile-spray.png': 2, 'bile-glob.png': 4, 'bile-splash.png': 4, 'bile-puddle.png': 2,
  'web-ball.png': 3, 'web-net.png': 3, 'crystal-star.png': 3, 'crystal-burst.png': 3,
  'gaze-eye.png': 3, 'gaze-beam.png': 4, 'gaze-hit.png': 4, 'rift-crack.png': 4, 'rift-burst.png': 4, 'fire.webp': 4,
};
/** Frames of the bars in a door, from raised to closed. */
export const GATE_FRAMES = 5;
const images = new Map<string, { img: HTMLImageElement; frames: number }>();

/** Decodes the images before the game starts, so textures can be created synchronously later. */
export async function loadImages(): Promise<void> {
  await Promise.all(Object.entries({ ...files, ...menu }).map(async ([path, src]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const [folder, file] = path.split('/').slice(-2), name = file.replace(/\.\w+$/, '');
    images.set(folder === 'menu' || folder === 'gear' ? `${folder}-${name}` : name, { img, frames: FRAMES[file] ?? (file.startsWith('gate') ? GATE_FRAMES : folder === 'characters' ? framesOf(name) : FRAMES[folder] ?? 1) });
  }));
}

export function addImages(scene: Phaser.Scene): void {
  for (const [key, { img, frames }] of images) {
    // Parts of the heroes, which outfit.ts puts together
    if (key.startsWith('gear-')) continue;
    const texture = scene.textures.addImage(key, img)!, w = img.width / frames;
    if (key.startsWith('menu-')) texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (frames > 1) for (let i = 0; i < frames; i++) texture.add(`f${i}`, 0, i * w, 0, w, img.height);
  }
}

/** A picture for drawing on a canvas. */
export const imageOf = (key: string): HTMLImageElement => images.get(key)!.img;

/** The hero with everything they wear, painted by outfit.ts. */
export const DRESSED = 'hero-dressed';
/** The scale at which a drawing has the right size in the game world. */
export const scaleOf = (key: string): number => (images.has(key) || key === DRESSED ? 1 / DENSITY : 1);
