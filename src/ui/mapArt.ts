import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { make, type Ctx } from '../art/canvas';
import type { MapLook } from '../world/map';

/** Rooms of the small maps: too small for the pictures of the large one, so they are drawn here, 1 drawing pixel for 2 screen pixels. */
export const PX = 2;
/** Room around a drawing of a room for the mark of the hero. */
const RIM = 6;
const DARK = '#07050b';

interface Colours { frame: [light: string, middle: string, shadow: string]; floor: [stone: string, joint: string, light: string] }
/** Every special room has a colour of its own, the same as in its picture on the large map (assets/gfx/ui/room-*). */
const COLOURS: Record<MapLook, Colours> = {
  plain: { frame: ['#a99db0', '#6d5f7c', '#40354e'], floor: ['#4b4257', '#3a3244', '#5a5067'] },
  start: { frame: ['#c3e08a', '#739a48', '#3c5628'], floor: ['#3d4a34', '#2e3827', '#4c5c40'] },
  final: { frame: ['#ff8a78', '#b8303a', '#5e1420'], floor: ['#4a1822', '#360f18', '#5f1f2b'] },
  armory: { frame: ['#cfe4f2', '#7497b2', '#3a5268'], floor: ['#33424f', '#25313c', '#405262'] },
  shop: { frame: ['#ffe08a', '#c8922e', '#6d4716'], floor: ['#4d3820', '#3a2916', '#5f4729'] },
  grimoire: { frame: ['#a9bcff', '#5468d6', '#29347e'], floor: ['#262d5c', '#1b2045', '#333c74'] },
  arena: { frame: ['#e8b48c', '#a8623c', '#5a3018'], floor: ['#561a1e', '#3f1114', '#6b2428'] },
  vat: { frame: ['#ffd27a', '#ee7422', '#86300e'], floor: ['#54290f', '#3e1c08', '#6b3816'] },
  penance: { frame: ['#e6b8c4', '#94485e', '#48202e'], floor: ['#33161f', '#240e15', '#431f2a'] },
  witch: { frame: ['#e2b4ff', '#9850d2', '#4c2378'], floor: ['#341c50', '#26133c', '#442768'] },
  cleric: { frame: ['#fffdf0', '#e2d298', '#8e7c48'], floor: ['#5a5440', '#454031', '#6d6650'] },
  secret: { frame: ['#a8ccba', '#577d6b', '#2b4438'], floor: ['#48605a', '#364a44', '#587168'] },
};

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** A room seen from above. seen: the hero has been inside, so its floor is lit; otherwise only the frame is known. */
function drawRoom(ctx: Ctx, w: number, h: number, look: MapLook, seen: boolean): void {
  const { frame: [light, middle, shadow], floor: [stone, joint, shine] } = COLOURS[look], thick = w > 24 ? 2 : 1, x = RIM, y = RIM, rng = new Rng(w * 31 + look.length * 97 + look.charCodeAt(0));
  rect(ctx, DARK, x, y - 1, w, h + 2);
  rect(ctx, DARK, x - 1, y, w + 2, h);
  rect(ctx, middle, x, y, w, h);
  rect(ctx, light, x, y, w, 1);
  rect(ctx, light, x, y, 1, h);
  rect(ctx, shadow, x, y + h - 1, w, 1);
  rect(ctx, shadow, x + w - 1, y, 1, h);
  const fx = x + thick, fy = y + thick, fw = w - 2 * thick, fh = h - 2 * thick;
  rect(ctx, DARK, fx, fy, fw, fh);
  if (!seen) {
    // Nobody has lit this one yet: only strokes of a pencil
    ctx.globalAlpha = 0.55;
    rect(ctx, joint, fx + 1, fy + 1, fw - 2, fh - 2);
    ctx.fillStyle = stone;
    for (let py = 1; py < fh - 1; py++) for (let px = 1; px < fw - 1; px++) if ((px + py) % 4 === 0) ctx.fillRect(fx + px, fy + py, 1, 1);
    ctx.globalAlpha = 1;
    return;
  }
  const TILE = 6;
  rect(ctx, joint, fx + 1, fy + 1, fw - 2, fh - 2);
  for (let ty = 0; ty * TILE < fh - 2; ty++) for (let tx = 0; tx * TILE < fw - 2; tx++) {
    const px = fx + 1 + tx * TILE, py = fy + 1 + ty * TILE, tw = Math.min(TILE - 1, fx + fw - 1 - px), th = Math.min(TILE - 1, fy + fh - 1 - py);
    if (tw > 0 && th > 0) rect(ctx, rng.chance(0.22) ? shine : stone, px, py, tw, th);
  }
  // Darker by the walls
  ctx.globalAlpha = 0.28;
  rect(ctx, DARK, fx + 1, fy + fh - 2, fw - 2, 1);
  rect(ctx, DARK, fx + 1, fy + 1, 1, fh - 2);
  rect(ctx, DARK, fx + fw - 2, fy + 1, 1, fh - 2);
  ctx.globalAlpha = 1;
}

/** What is known only from the Map: a dashed line and nothing inside. */
function drawOutline(ctx: Ctx, w: number, h: number): void {
  const line = '#a08a76', dash = 3;
  ctx.globalAlpha = 0.3;
  rect(ctx, DARK, RIM, RIM, w, h);
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < w; i += dash * 2) for (const y of [RIM, RIM + h - 1]) rect(ctx, line, RIM + i, y, Math.min(dash, w - i), 1);
  for (let i = 0; i < h; i += dash * 2) for (const x of [RIM, RIM + w - 1]) rect(ctx, line, x, RIM + i, 1, Math.min(dash, h - i));
  ctx.globalAlpha = 1;
}

const once = (scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): string => {
  if (!scene.textures.exists(key)) make(scene, key, w, h, draw);
  return key;
};

/** The drawing of a room; w and h are its size on the screen. */
export function roomArt(scene: Phaser.Scene, w: number, h: number, look: MapLook, state: 'seen' | 'known' | 'outline'): string {
  const aw = w / PX, ah = h / PX;
  return state === 'outline' ? once(scene, `room-${w}-outline`, aw + 2 * RIM, ah + 2 * RIM, (ctx) => drawOutline(ctx, aw, ah))
    : once(scene, `room-${w}-${look}-${state}`, aw + 2 * RIM, ah + 2 * RIM, (ctx) => drawRoom(ctx, aw, ah, look, state === 'seen'));
}

/** Golden brackets around the room where the hero is. */
export function hereArt(scene: Phaser.Scene, w: number, h: number): string {
  const aw = w / PX, ah = h / PX, off = RIM - 2, arm = 5, thick = 2;
  return once(scene, `room-${w}-here`, aw + 2 * RIM, ah + 2 * RIM, (ctx) => {
    const W = aw + 4, H = ah + 4;
    for (const right of [0, 1]) for (const low of [0, 1]) {
      const piece = (color: string, bw: number, bh: number) => rect(ctx, color, off + (right ? W - bw : 0), off + (low ? H - bh : 0), bw, bh);
      piece(DARK, arm + 1, thick + 1); piece(DARK, thick + 1, arm + 1);
      piece('#e8a93c', arm, thick); piece('#e8a93c', thick, arm);
      piece('#ffe9a3', arm, 1); piece('#ffe9a3', 1, arm);
    }
  });
}

/** A passage between two rooms, lying or standing. It lies on top of both frames and covers only their dark edges. */
export function hallArt(scene: Phaser.Scene, gap: number, wide: number, lying: boolean): string {
  const long = gap / PX + 2, across = wide / PX;
  return once(scene, `hall-${gap}-${wide}-${lying}`, lying ? long : across, lying ? across : long, (ctx) => {
    const bar = (color: string, at: number, size: number) => (lying ? rect(ctx, color, 0, at, long, size) : rect(ctx, color, at, 0, size, long));
    bar(DARK, 0, across);
    bar('#6d5f7c', 1, across - 2);
    bar('#a99db0', 1, 1);
  });
}
