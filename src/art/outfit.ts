import type Phaser from 'phaser';
import places from '../../assets/gfx/gear/anchors.json';
import type { ArtifactId } from '../data/artifacts';
import type { FormId } from '../data/transformations';
import type { WeaponId } from '../data/weapons';
import type { Ctx } from './canvas';
import { DRESSED, imageOf } from './images';
import { framesOf } from './poses';

/**
 * The hero as they look in a run: artifacts on the body and the weapon changed by its transformations.
 * All frames are painted again whenever something changes, so in the game the hero stays a single picture.
 * The layers come from tools/cut_gear.py.
 */

/** Size of a painted frame. It is bigger than a frame of the plain hero: a long blade sticks out on the sides and a candle above the head. */
const W = 124, H = 74, FRAMES = framesOf('hero-');
/** The roll turns around the middle of the ball, so counted from the feet the place is the same as on the plain hero. */
export const ROLL_ORIGIN = 1 - 17.5 / H;

/** One frame: offsets from the middle of the frame and heights above the feet; null in the roll. */
interface Place { head: [number, number]; hands: [number, number][]; hold?: [number, number]; stance: number }
const PLACES = places as unknown as Record<WeaponId, (Place | null)[]>;

/** Cells of worn.png: things on a hero that stands like the Star Mage. */
const CELL = 72, COLUMNS = 8;
const WORN: readonly ArtifactId[] = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance', 'guard', 'icicle', 'chainmail', 'contract', 'soulJar', 'mirror', 'urn', 'thorns', 'gauntlet'];
/** From the bottom one to the top one. */
const ORDER: readonly ArtifactId[] = ['chainmail', 'thorns', 'contract', 'soulJar', 'urn', 'mirror', 'icicle', 'guard', 'fang', 'vengeance', 'hood', 'feather', 'crown', 'candle', 'eye'];
/** These follow the head, everything else follows the body, which leans forward less in the wind-up and in the attack. */
const ON_HEAD: readonly ArtifactId[] = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance'];
const LAG = [0, 0, 2, 3];
/** The mirror hangs on the back; only its strap, right of this column, crosses the chest. */
const STRAP = 34;
const CANDLE_ON_CROWN = 5;

/** Transformations that change the shape of a weapon. Their sum is the row of look-<weapon>.png, in the order in which the sheets are drawn. */
const SHAPES: Partial<Record<WeaponId, { forms: readonly FormId[]; rows: readonly number[] }>> = {
  sword: { forms: ['whirl', 'giantEdge', 'shockwave'], rows: [0, 1, 2, 4, 3, 5, 6, 7] },
  axe: { forms: ['whirl', 'giantEdge', 'shockwave'], rows: [0, 1, 2, 4, 3, 5, 6, 7] },
};

/** The row of the look, or null when the weapon still has its first shape. */
export function lookOf(weapon: WeaponId, forms: ReadonlySet<FormId>): number | null {
  const shape = SHAPES[weapon];
  const sum = shape?.forms.reduce((n, form, i) => n + (forms.has(form) ? 1 << i : 0), 0) ?? 0;
  return sum > 0 ? shape!.rows[sum] : null;
}

/** Artifacts that can be seen on the hero. */
export const isWorn = (id: ArtifactId): boolean => WORN.includes(id);

function canvas(w: number, h: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  draw(out.getContext('2d', { willReadFrequently: true })!);
  return out;
}

/** Other metal: red in Blood Steel, clear in a glass blade. Wood, runes and outlines stay as they are. */
function forged(img: CanvasImageSource & { width: number; height: number }, forms: ReadonlySet<FormId>): typeof img {
  const blood = forms.has('bloodSteel'), glass = forms.has('glassScythe');
  if (!blood && !glass) return img;
  return canvas(img.width, img.height, (ctx) => {
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, img.width, img.height), px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]], light = (r + g + b) / 3;
      if (!px[i + 3] || light < 52 || r > b + 26 || g > r + 40) continue;
      const q = Math.min(1, (light - 52) / 170);
      if (blood) [px[i], px[i + 1], px[i + 2]] = glass ? [150 + 105 * q, 40 + 150 * q, 70 + 140 * q] : [96 + 150 * q, 12 + 92 * q * q, 26 + 82 * q * q];
      else [px[i], px[i + 1], px[i + 2]] = [92 + 150 * q, 178 + 77 * q, 206 + 49 * q];
      if (glass) px[i + 3] = 165 + 75 * q;
    }
    ctx.putImageData(data, 0, 0);
  });
}

/** The same picture as a ghost, in the colour of the afterimages. */
const ghostly = (img: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement => canvas(img.width, img.height, (ctx) => {
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(95, 224, 196, 0.72)';
  ctx.fillRect(0, 0, img.width, img.height);
});

/** Paints the hero anew and returns the key of the texture. */
export function dressHero(scene: Phaser.Scene, weapon: WeaponId, artifacts: ReadonlySet<ArtifactId>, forms: ReadonlySet<FormId>): string {
  let texture = scene.textures.exists(DRESSED) ? scene.textures.get(DRESSED) as Phaser.Textures.CanvasTexture : null;
  if (!texture) {
    texture = scene.textures.createCanvas(DRESSED, W * FRAMES, H)!;
    for (let i = 0; i < FRAMES; i++) texture.add(`f${i}`, 0, i * W, 0, W, H);
  }
  const ctx = texture.context, hero = imageOf(`hero-${weapon}`), parts = imageOf(`gear-parts-${weapon}`), worn = imageOf('gear-worn');
  const w = hero.width / FRAMES, h = hero.height, row = lookOf(weapon, forms);
  const steel = forged(row === null ? parts : imageOf(`gear-look-${weapon}`), forms), ghost = forms.has('afterimage') ? ghostly(steel) : null, still = PLACES.orbs[0]!;
  ctx.clearRect(0, 0, W * FRAMES, H);
  PLACES[weapon].forEach((place, i) => {
    const left = i * W + (W - w) / 2, mid = i * W + W / 2;
    /** A row of the parts of the hero, or of the same picture in other metal. */
    const part = (n: number, img: CanvasImageSource = parts): void => ctx.drawImage(img, i * w, n * h, w, h, left, H - h, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * W, 0, W, H);
    ctx.clip();
    if (!place) ctx.drawImage(hero, i * w, 0, w, h, left, H - h, w, h);
    else {
      const headX = Math.round(place.head[0] - still.head[0]), bodyX = headX - LAG[place.stance], up = Math.round(place.head[1] - still.head[1]);
      const wear = (id: ArtifactId, x: number, from = 0): void => {
        const n = WORN.indexOf(id), lift = up + (id === 'candle' && artifacts.has('crown') ? CANDLE_ON_CROWN : 0);
        ctx.drawImage(worn, (n % COLUMNS) * CELL + from, Math.floor(n / COLUMNS) * CELL, CELL - from, CELL, mid - CELL / 2 + x + from, H - CELL - lift, CELL - from, CELL);
      };
      ctx.drawImage(hero, i * w, 0, w, h, left, H - h, w, h);
      if (row !== null || steel !== parts) {
        ctx.globalCompositeOperation = 'destination-out';
        part(1);
        ctx.globalCompositeOperation = 'source-over';
        part(2);
      }
      if (artifacts.has('mirror')) {
        ctx.globalCompositeOperation = 'destination-over';
        wear('mirror', bodyX - 3);
        ctx.globalCompositeOperation = 'source-over';
      }
      for (const id of ORDER) if (artifacts.has(id)) wear(id, ON_HEAD.includes(id) ? headX : bodyX, id === 'mirror' ? STRAP : 0);
      const hold = (img: CanvasImageSource, dx: number, dy: number): void => {
        if (row === null) ctx.drawImage(img, i * w, h, w, h, left + dx, H - h + dy, w, h);
        else ctx.drawImage(img, place.stance * CELL, row * CELL, CELL, CELL, Math.round(mid + place.hold![0]) - CELL / 2 + dx, Math.round(H - place.hold![1]) - CELL / 2 + dy, CELL, CELL);
      };
      // Echo: the blade is followed by its own ghost
      if (ghost) for (const [n, alpha] of [[2, 0.3], [1, 0.5]]) {
        ctx.globalAlpha = alpha;
        hold(ghost, -4 * n, -3 * n);
      }
      ctx.globalAlpha = 1;
      hold(steel, 0, 0);
      part(0);
      if (artifacts.has('gauntlet')) {
        const n = WORN.indexOf('gauntlet'), half = CELL / 2, x = (n % COLUMNS) * CELL, y = Math.floor(n / COLUMNS) * CELL + half / 2;
        place.hands.forEach(([hx, hy], k) => ctx.drawImage(worn, x + (place.hands.length > 1 ? k * half : half), y, half, half, Math.round(mid + hx - half / 2), Math.round(H - hy - half / 2), half, half));
      }
    }
    ctx.restore();
  });
  texture.refresh();
  return DRESSED;
}
