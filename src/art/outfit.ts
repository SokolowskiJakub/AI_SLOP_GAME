import type Phaser from 'phaser';
import places from '../../assets/gfx/gear/anchors.json';
import type { ArtifactId } from '../data/artifacts';
import type { FormId } from '../data/transformations';
import type { WeaponId } from '../data/weapons';
import type { Ctx } from './canvas';
import { DENSITY, DRESSED, imageOf } from './images';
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
interface Place { head: [number, number]; hands: [number, number][];
  /** Where the weapon lies and the column of its picture; two for daggers and spears. */
  hold?: [number, number, number][];
  /** Where the other hand of the Dancer holds the black ring. */
  other?: [number, number]; stance: number }
const PLACES = places as unknown as Record<WeaponId, (Place | null)[]>;

/** Cells of worn.png: things on a hero that stands like the Star Mage. */
const CELL = 72, COLUMNS = 8;
type Worn = ArtifactId | FormId;
const WORN: readonly Worn[] = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance', 'guard', 'icicle', 'chainmail', 'contract', 'soulJar', 'mirror', 'urn', 'thorns', 'gauntlet',
  'belt', 'keyring', 'bile', 'hourglass', 'dice', 'chalice', 'whetstone', 'magnet', 'ember', 'spark', 'split', 'echo', 'ironBoots', 'cuttingDodge', 'voidStep', 'fireTrail',
  // From the Witch and from the Cleric, in the order of their sheets
  'frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone', 'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed',
  'holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness', 'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil',
  'secondchance', 'pilgrim', 'cloak',
  'bottle', 'slingshot', 'loyalty', 'rabbitfoot', 'thirdHand', 'monocle', 'bracelet', 'spurs', 'potLid', 'piggy', 'crucible', 'runeGlove', 'crystalBall', 'fireflies', 'pickaxe', 'banana',
  'regenerate', 'ironBall', 'retort', 'chefhat', 'fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers', 'treasureMap', 'premium', 'tameMimic', 'pawnTicket',
  'captcha', 'trainingData', 'hamster', 'throwingHat', 'pistol', 'quiver', 'inks'];
/** From the bottom one to the top one. */
const ORDER: readonly Worn[] = ['voidStep', 'fireTrail', 'ironBall', 'chainmail', 'trousers', 'cloak', 'cuttingDodge', 'borrowed', 'stone', 'abyss',
  'thorns', 'whetstone', 'ember', 'indulgence', 'contract', 'signature', 'kiss', 'keyring', 'magnet', 'hourglass', 'dice', 'chalice', 'bile', 'belt', 'pistol', 'bread', 'frog', 'doll', 'drinkme', 'ink', 'holywater',
  'treasureMap', 'breakfast', 'slingshot', 'loyalty', 'pawnTicket', 'retort', 'tameMimic', 'trainingData', 'captcha', 'fireflies', 'coffee', 'crystalBall', 'bottle', 'piggy', 'regenerate',
  'altarbell', 'exorcism', 'gravelight', 'apple', 'penance', 'alms', 'soulJar', 'urn', 'mirror', 'crucible', 'inks', 'firstword', 'rosary', 'rabbitfoot', 'premium', 'hour', 'venom', 'moon', 'prayer', 'icicle', 'banana', 'guard', 'fang', 'vengeance',
  'sixth', 'witchfire', 'stillness', 'whitecandle', 'hood', 'veil', 'nail', 'secondchance', 'feather', 'spark', 'straw', 'chefhat', 'throwingHat', 'crown', 'candle', 'carrot', 'glasses', 'monocle', 'eye', 'halo', 'serenity'];
/** These hang on the back, from the one closest to the body: the hero and the weapon cover them. */
const ON_BACK: readonly Worn[] = ['quiver', 'potLid', 'crucible', 'hamster', 'wings', 'needle', 'pilgrim', 'pickaxe', 'thirdHand', 'broom', 'giantbone'];
/** These lie on the ground. */
const ON_GROUND: readonly Worn[] = ['voidStep', 'fireTrail', 'ironBall'];
/** These are wound around the back hand, which on the hero of the sheet is here: offset from the middle and height. */
const ON_HAND: readonly Worn[] = ['split', 'echo', 'bracelet', 'signet'];
/** Pairs of gloves, one on every hand that is seen. */
const GLOVES: readonly Worn[] = ['fingerless', 'runeGlove', 'gauntlet'];
/** On both feet; the first one is row 3 of the parts of the hero. */
const ON_FEET: readonly Worn[] = ['ironBoots', 'socks', 'spurs'];
/** These follow the head, everything else follows the body, which leans forward less in the wind-up and in the attack. */
const ON_HEAD: readonly Worn[] = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance', 'spark', 'halo', 'straw', 'nail', 'veil', 'secondchance', 'monocle', 'chefhat', 'glasses', 'carrot', 'throwingHat'];
const LAG = [0, 0, 2, 3];
/** These hang on the back; only their straps, right of these columns, cross the chest. */
const STRAPS: Partial<Record<Worn, number>> = { mirror: 34, crucible: 27 };
/** The holes of the hood are drawn this much to the left of the eyes. */
const HOOD_SHIFT = 2;
/** Last Breath: a cloud of cold air in front of the mouth, drawn with these pixels. */
const PUFF = ['   ooo ', ' ooOOOo', 'oOOOOo ', ' oOOo  ', '  oo o '];

/** Transformations that change the shape of a weapon. Their sum is the row of look-<weapon>.png, in the order in which the sheets are drawn. */
interface Shape { forms: readonly FormId[]; rows: readonly number[] }
const THREE = [0, 1, 2, 4, 3, 5, 6, 7], FOUR = [0, 1, 2, 5, 3, 6, 8, 11, 4, 7, 9, 12, 10, 13, 14, 15];
const BLADE: Shape = { forms: ['whirl', 'giantEdge', 'shockwave'], rows: THREE }, ARROWS: Shape = { forms: ['soulHunters', 'ricochet', 'blastTips', 'fan'], rows: FOUR };
const SHAPES: Partial<Record<WeaponId, Shape>> = {
  sword: BLADE, axe: BLADE, daggers: BLADE, spear: BLADE, bow: ARROWS, crossbow: ARROWS, staff: { forms: ['ricochet', 'blastTips', 'fan'], rows: THREE },
};
/** Transformations for every weapon. On the chakram and the tome the first one changes the whole weapon; everywhere else they are ornaments, in the rows after the looks. */
const MARKS: readonly FormId[] = ['vampirism', 'hungryMagic', 'rampage', 'chainLightning'];
/** Upgrades of one weapon that add an ornament to it: hooks on the guard, a ribbon on the shaft, a lens around the crystal. Their row comes after the others. */
const OWN_MARKS: readonly FormId[] = ['riposte', 'thrownAxe', 'vault', 'ray'];
/** What the hero holds at the moment: the axe may lie on the other side of the room, and so may either of two discs. */
export interface InHand { weapon: boolean; white: boolean; black: boolean }
const ALL: InHand = { weapon: true, white: true, black: true };
/** Column of look-axe.png with the whole axe. */
const FLIGHT = 4;

/** There is little grey metal on these, so glass changes the whole weapon. */
const WOODEN: readonly WeaponId[] = ['bow', 'crossbow', 'chakram', 'staff', 'tome'];

/** The row of the look, or null when the weapon still has its first shape. */
export function lookOf(weapon: WeaponId, forms: ReadonlySet<FormId>): number | null {
  const shape = SHAPES[weapon];
  if (!shape) {
    const first = weapon === 'orbs' ? -1 : MARKS.findIndex((form) => forms.has(form));
    return first < 0 ? null : first;
  }
  const sum = shape.forms.reduce((n, form, i) => n + (forms.has(form) ? 1 << i : 0), 0);
  return sum > 0 || forms.has('cannon') ? shape.rows[sum] : null;
}

/** Rows with the ornaments laid over the weapon. */
export function marksOf(weapon: WeaponId, forms: ReadonlySet<FormId>): number[] {
  if (weapon === 'orbs') return [];
  const shape = SHAPES[weapon], whole = shape ? null : lookOf(weapon, forms);
  const after = shape?.rows.length ?? MARKS.length, own = OWN_MARKS.some((form) => forms.has(form)) ? [after + MARKS.length] : [];
  return [...MARKS.flatMap((form, i) => (forms.has(form) && i !== whole ? [after + i] : [])), ...own];
}

/** The pictures of a thrown chakram or of the orbs. Several transformations of the orbs take turns. */
export function flyingLooks(item: 'chakram' | 'chakram-white' | 'chakram-black' | 'star-orb' | 'little-star', forms: ReadonlySet<FormId>): string[] {
  const own = MARKS.filter((form) => forms.has(form)).map((form) => `${item}-${form.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
  return own.length ? own : [item];
}

/** Artifacts and transformations of the dodge that can be seen on the hero. */
export const isWorn = (id: Worn): boolean => WORN.includes(id);

function canvas(w: number, h: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  draw(out.getContext('2d', { willReadFrequently: true })!);
  return out;
}

/** Other metal: red in Blood Steel, clear in a glass blade. Wood, runes and outlines stay as they are. */
function forged(img: CanvasImageSource & { width: number; height: number }, blood: boolean, glass: boolean, whole: boolean): typeof img {
  if (!blood && !glass) return img;
  return canvas(img.width, img.height, (ctx) => {
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, img.width, img.height), px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]], light = (r + g + b) / 3;
      if (!px[i + 3] || light < (whole ? 34 : 52) || (!whole && (r > b + 26 || g > r + 40))) continue;
      const q = Math.min(1, (light - (whole ? 34 : 52)) / 170);
      if (blood) [px[i], px[i + 1], px[i + 2]] = glass ? [150 + 105 * q, 40 + 150 * q, 70 + 140 * q] : [96 + 150 * q, 12 + 92 * q * q, 26 + 82 * q * q];
      else [px[i], px[i + 1], px[i + 2]] = [92 + 150 * q, 178 + 77 * q, 206 + 49 * q];
      if (glass) px[i + 3] = 165 + 75 * q;
    }
    ctx.putImageData(data, 0, 0);
  });
}

/** The same picture as a ghost, in the colour of the afterimages. */
/** From the middle of the face; it moves a little from frame to frame. */
function breathe(ctx: Ctx, x: number, y: number): void {
  PUFF.forEach((line, dy) => [...line].forEach((c, dx) => {
    if (c === ' ') return;
    ctx.fillStyle = c === 'O' ? 'rgba(236, 248, 255, 0.95)' : 'rgba(158, 202, 224, 0.8)';
    ctx.fillRect(x + dx, y + dy, 1, 1);
  }));
}

const ghostly = (img: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement => canvas(img.width, img.height, (ctx) => {
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(95, 224, 196, 0.72)';
  ctx.fillRect(0, 0, img.width, img.height);
});

/** Red, clear or both. */
const metalOf = (artifacts: ReadonlySet<ArtifactId>, forms: ReadonlySet<FormId>): [blood: boolean, glass: boolean] => [forms.has('bloodSteel'), forms.has('glassScythe') || artifacts.has('glass')];

const FLYING_AXE = 'axe-flying';
/** The whole axe with everything that has changed it, for the time it is out of the hand; the head is on the right. Returns the key of the texture. */
export function flyingAxe(scene: Phaser.Scene, artifacts: ReadonlySet<ArtifactId>, forms: ReadonlySet<FormId>): string {
  const texture = (scene.textures.exists(FLYING_AXE) ? scene.textures.get(FLYING_AXE) : scene.textures.createCanvas(FLYING_AXE, CELL, CELL)!) as Phaser.Textures.CanvasTexture;
  const { context: ctx } = texture, looks = imageOf('gear-look-axe'), draw = (img: CanvasImageSource, row: number) => ctx.drawImage(img, FLIGHT * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
  ctx.clearRect(0, 0, CELL, CELL);
  draw(forged(looks, ...metalOf(artifacts, forms), false), lookOf('axe', forms) ?? 0);
  marksOf('axe', forms).forEach((row) => draw(looks, row));
  texture.refresh();
  return FLYING_AXE;
}
/** How much a texture painted here has to be made smaller. */
export const PAINTED = 1 / DENSITY;

/** Paints the hero anew and returns the key of the texture. */
export function dressHero(scene: Phaser.Scene, weapon: WeaponId, artifacts: ReadonlySet<ArtifactId>, forms: ReadonlySet<FormId>, inHand: InHand = ALL): string {
  let texture = scene.textures.exists(DRESSED) ? scene.textures.get(DRESSED) as Phaser.Textures.CanvasTexture : null;
  if (!texture) {
    texture = scene.textures.createCanvas(DRESSED, W * FRAMES, H)!;
    for (let i = 0; i < FRAMES; i++) texture.add(`f${i}`, 0, i * W, 0, W, H);
  }
  const ctx = texture.context, hero = imageOf(`hero-${weapon}`), parts = imageOf(`gear-parts-${weapon}`), worn = imageOf('gear-worn');
  // The hero with empty hands is another drawing: there is no handle to take out of this one
  const bare = weapon === 'axe' && !inHand.weapon ? imageOf('gear-bare-axe') : null;
  const w = hero.width / FRAMES, h = hero.height, row = lookOf(weapon, forms), marks = marksOf(weapon, forms);
  const pair = forms.has('yinYang'), looks = weapon === 'orbs' ? null : imageOf(`gear-look-${pair ? 'rings' : forms.has('cannon') ? 'cannon' : weapon}`);
  const steel = forged(row === null && !pair ? parts : looks!, ...metalOf(artifacts, forms), WOODEN.includes(weapon)), ghost = forms.has('afterimage') ? ghostly(steel) : null, still = PLACES.orbs[0]!;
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
      const wear = (id: Worn, x: number, from = 0, rise = up): void => {
        const n = WORN.indexOf(id);
        ctx.drawImage(worn, (n % COLUMNS) * CELL + from, Math.floor(n / COLUMNS) * CELL, CELL - from, CELL, mid - CELL / 2 + x + from, H - CELL - rise, CELL - from, CELL);
      };
      ctx.drawImage(bare ?? hero, i * w, 0, w, h, left, H - h, w, h);
      if (!bare && (row !== null || steel !== parts)) {
        ctx.globalCompositeOperation = 'destination-out';
        part(1);
        ctx.globalCompositeOperation = 'source-over';
        part(2);
      }
      const on = (id: Worn): boolean => artifacts.has(id as ArtifactId) || forms.has(id as FormId);
      ctx.globalCompositeOperation = 'destination-over';
      if (on('mirror')) wear('mirror', bodyX - 3);
      for (const id of ON_BACK) if (on(id)) wear(id, bodyX);
      ctx.globalCompositeOperation = 'source-over';
      ON_FEET.forEach((id, n) => { if (on(id)) part(3 + n); });
      for (const id of ORDER) if (on(id)) wear(id, (ON_HEAD.includes(id) ? headX : bodyX) + (id === 'hood' ? HOOD_SHIFT : 0), STRAPS[id] ?? 0, ON_GROUND.includes(id) ? 0 : up);
      if (artifacts.has('breath')) breathe(ctx, Math.round(mid + place.head[0]) + 5 + (i % 2), Math.round(H - place.head[1]) + 15 - (i % 3 ? 0 : 1));
      const hold = (img: CanvasImageSource, dx: number, dy: number): void => {
        if (pair) lay(img, row === null ? 0 : row + 1, dx, dy);
        else if (row === null) ctx.drawImage(img, i * w, h, w, h, left + dx, H - h + dy, w, h);
        else lay(img, row, dx, dy);
      };
      // Of the two rings each hand has its own column
      const held: [number, number, number][] = !pair ? place.hold ?? [] : [...(inHand.black && place.other ? [[...place.other, 1] as [number, number, number]] : []), ...(inHand.white ? (place.hold ?? []).map(([x, y]): [number, number, number] => [x, y, 0]) : [])];
      const lay = (img: CanvasImageSource, n: number, dx = 0, dy = 0): void => {
        for (const [x, y, column] of held) ctx.drawImage(img, column * CELL, n * CELL, CELL, CELL, Math.round(mid + x) - CELL / 2 + dx, Math.round(H - y) - CELL / 2 + dy, CELL, CELL);
      };
      // A changed bow is held in front, but its limbs are behind the hood and the sleeves
      const behind = weapon === 'bow' && row !== null;
      // Echo: the blade is followed by its own ghost
      if (ghost && !bare) for (const [n, alpha] of [[2, 0.3], [1, 0.5]]) {
        ctx.globalAlpha = alpha;
        hold(ghost, -4 * n, -3 * n);
      }
      ctx.globalAlpha = 1;
      if (!bare) {
        if (behind) ctx.globalCompositeOperation = 'destination-over';
        hold(steel, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        marks.forEach((n) => lay(looks!, n + (pair ? 1 : 0)));
      }
      if (bare) part(1, bare); else part(0);
      for (const id of ON_HAND) if (on(id)) wear(id, Math.round(place.hands[0][0] - still.hands[0][0]), 0, Math.round(place.hands[0][1] - still.hands[0][1]));
      for (const id of GLOVES) if (on(id)) {
        const n = WORN.indexOf(id), half = CELL / 2, x = (n % COLUMNS) * CELL, y = Math.floor(n / COLUMNS) * CELL + half / 2;
        place.hands.forEach(([hx, hy], k) => ctx.drawImage(worn, x + (place.hands.length > 1 ? k * half : half), y, half, half, Math.round(mid + hx - half / 2), Math.round(H - hy - half / 2), half, half));
      }
    }
    ctx.restore();
  });
  texture.refresh();
  return DRESSED;
}
