import type Phaser from 'phaser';
import { PROPS, type PropKind } from '../data/props';
import { imageOf } from './images';

/**
 * Things that nobody can bump into: bones, tools, plants, broken weapons.
 * They are drawn like the furniture, but with firm outlines and full colours they would promise an obstacle.
 * So they take on some of the colour of the slabs, lose the black outline and lie in a thin soft shadow.
 */

/** Room for the shadow around a drawing, in drawing pixels. */
export const HEM = 4;
/** They may be walked over, but must be noticed: one of them hurts, the other is a treasure. */
const LOUD: readonly PropKind[] = ['spikes', 'hoard'];
/** Too thin to throw a shadow. */
const THIN: readonly PropKind[] = ['web', 'puddle', 'pages'];
/** How much of the floor shows in the colour, how much light is left and how much of the outline: for what lies flat, stands up a little and glows. */
const FLAT = { floor: 0.3, light: 0.86, edge: 0.4 }, LOW = { floor: 0.24, light: 0.86, edge: 0.45 }, GLOWING = { floor: 0.18, light: 0.9, edge: 0.5 };
/** Strength of the shadow close to a thing and at its rim. */
const SHADOW = [0.34, 0.15];

/** Does this thing only lie around? */
export const lies = (kind: PropKind): boolean => !PROPS[kind].solid && !PROPS[kind].raised && !LOUD.includes(kind);

const tones = new Map<number, number[]>();
/** The mean colour of the slabs of a floor. */
function toneOf(floorNo: number): number[] {
  const known = tones.get(floorNo);
  if (known) return known;
  const img = imageOf(`floor-${floorNo}`), canvas = document.createElement('canvas'), n = 32;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!, sum = [0, 0, 0];
  ctx.drawImage(img, 0, 0, n, n);
  const { data } = ctx.getImageData(0, 0, n, n);
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += data[i + k];
  const tone = sum.map((v) => v / (n * n));
  tones.set(floorNo, tone);
  return tone;
}

/** The quiet drawing of a thing on the given floor; it is made when a room needs it for the first time. */
export function quiet(scene: Phaser.Scene, key: string, kind: PropKind, floorNo: number): string {
  const name = `${key}~${floorNo}`;
  if (scene.textures.exists(name)) return name;
  const img = scene.textures.get(key).getSourceImage() as HTMLImageElement, { width: w, height: h } = img, W = w + HEM * 2, H = h + HEM * 2;
  const tex = scene.textures.createCanvas(name, W, H)!, ctx = tex.context, tone = toneOf(floorNo), { light, upright } = PROPS[kind], q = light ? GLOWING : upright ? LOW : FLAT;
  ctx.drawImage(img, HEM, HEM);
  const data = ctx.getImageData(0, 0, W, H), px = data.data, solid = Uint8Array.from({ length: W * H }, (_, i) => (px[i * 4 + 3] > 127 ? 1 : 0));
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && solid[y * W + x] > 0, edge = (x: number, y: number) => !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
  // The shadow falls straight down, so that a mirrored drawing keeps it
  const near = (x: number, y: number, r: number) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r && at(x + dx, y - 1 + dy)) return true; return false; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, dark = px[i] + px[i + 1] + px[i + 2] < 96, shade = THIN.includes(kind) ? 0 : near(x, y, 1) ? SHADOW[0] : near(x, y, 3) ? SHADOW[1] : 0;
    if (!at(x, y)) { px[i] = 5; px[i + 1] = 3; px[i + 2] = 8; px[i + 3] = 255 * shade; continue; }
    for (let k = 0; k < 3; k++) px[i + k] = (px[i + k] * (1 - q.floor) + tone[k] * q.floor) * q.light;
    if (dark && edge(x, y)) px[i + 3] *= q.edge + (1 - q.edge) * shade;
  }
  ctx.putImageData(data, 0, 0);
  tex.refresh();
  return name;
}
