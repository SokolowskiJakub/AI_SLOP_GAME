import type Phaser from 'phaser';
import { WEAPON_IDS } from '../data/weapons';

/** Te rysunki leżą poziomo, więc w ramkach obracamy je na ukos. */
const SLANTED = new Set<string>([...WEAPON_IDS, 'arrow']);

/** Rogi obróconego rysunku są puste, więc może lekko wystawać poza pole. */
const SLANT = Math.SQRT2 * 1.2;

/** Ustawia rysunek tak, by wypełnił pole o podanym boku. Nieobrócone skaluje całkowicie, żeby piksele były równe. */
export function fitIcon(image: Phaser.GameObjects.Image, key: string, size: number): Phaser.GameObjects.Image {
  image.setTexture(key);
  const { width: w, height: h } = image, slanted = SLANTED.has(key);
  const scale = slanted ? (size * SLANT) / (w + h) : Math.max(1, Math.floor(size / Math.max(w, h)));
  return image.setScale(scale).setAngle(slanted ? -45 : 0);
}
