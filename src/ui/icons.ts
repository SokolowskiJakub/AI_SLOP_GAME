import type Phaser from 'phaser';
import { WEAPON_IDS } from '../data/weapons';

/** These drawings lie flat, so inside frames they are turned diagonally. */
const SLANTED = new Set<string>([...WEAPON_IDS, 'arrow']);

/** The corners of a rotated drawing are empty, so it may stick out of the box a little. */
const SLANT = Math.SQRT2 * 1.2;

/** Fits a drawing into a box with the given side. Unrotated ones scale by whole numbers to keep pixels even. */
export function fitIcon(image: Phaser.GameObjects.Image, key: string, size: number): Phaser.GameObjects.Image {
  image.setTexture(key);
  const { width: w, height: h } = image, slanted = SLANTED.has(key);
  const scale = slanted ? (size * SLANT) / (w + h) : Math.max(1, Math.floor(size / Math.max(w, h)));
  return image.setScale(scale).setAngle(slanted ? -45 : 0);
}
