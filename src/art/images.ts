import type Phaser from 'phaser';

/** Drawings from PNG files; the file name is the texture key and replaces a code-drawn texture with the same key. */
const files = import.meta.glob<string>('../../assets/gfx/{props,items,bosses}/*.png', { eager: true, query: '?inline', import: 'default' });
/** Image pixels per world pixel (same as DENSITY in tools/sheet.py). */
const DENSITY = 2;
const images = new Map<string, HTMLImageElement>();

/** Decodes the images before the game starts, so textures can be created synchronously later. */
export async function loadImages(): Promise<void> {
  await Promise.all(Object.entries(files).map(async ([path, src]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    images.set(path.split('/').pop()!.replace('.png', ''), img);
  }));
}

export function addImages(scene: Phaser.Scene): void {
  for (const [key, img] of images) scene.textures.addImage(key, img);
}

/** The scale at which a drawing has the right size in the game world. */
export const scaleOf = (key: string): number => (images.has(key) ? 1 / DENSITY : 1);
