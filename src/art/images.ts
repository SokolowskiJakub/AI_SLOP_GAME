import type Phaser from 'phaser';

/** Rysunki z plików PNG; nazwa pliku to klucz tekstury i zastępuje rysunek z kodu o tym samym kluczu. */
const files = import.meta.glob<string>('../../assets/gfx/{props,items,bosses}/*.png', { eager: true, query: '?inline', import: 'default' });
/** Tyle pikseli rysunku przypada na piksel świata (tak samo jak DENSITY w tools/arkusz.py). */
const DENSITY = 2;
const images = new Map<string, HTMLImageElement>();

/** Dekoduje obrazy przed startem gry, żeby tekstury dało się potem utworzyć od razu. */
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

/** Skala, w której rysunek ma właściwy rozmiar w świecie gry. */
export const scaleOf = (key: string): number => (images.has(key) ? 1 / DENSITY : 1);
