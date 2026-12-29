import { codeOf, type Action } from '../core/bindings';
import { steering } from '../core/controls';
import { buttonName } from '../core/pad';
import { Rng } from '../core/rng';
import type { SpellId } from '../data/spells';
import type { WeaponId } from '../data/weapons';
import { nameOf } from '../ui/keyText';
import { FONT } from '../view';
import { ROOM_H, ROOM_W } from '../world/grid';
import type { Ctx } from './canvas';
import { DENSITY, imageOf } from './images';
import { framesOf, POSE, runFrame } from './poses';

const CHALK = [226, 212, 186] as const;
const INK = `rgb(${CHALK.join()})`;
/** Where the drawings lie: around the hero, who starts in the middle of the room. The keys are under the pictures. */
const AT = { move: [184, 131], attack: [296, 131], dodge: [195, 174], spell: [240, 174], bomb: [282, 174] } as const;
const UNDER = 12;
/** Places that need some light for the drawings to be seen in the dark. */
export const CONTROLS_LIGHT = [[184, 138], [296, 138], [212, 180], [270, 180]] as const;
/** Side of a key. */
const KEY = 11;

/** A drawing as if done in chalk, cut to its edges: the brighter the place, the thicker the chalk, and dark outlines stay bare. */
function chalk(name: string, frame = 0, frames = 1): HTMLCanvasElement {
  const img = imageOf(name), w = img.width / frames, canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = img.height;
  canvas.getContext('2d')!.drawImage(img, -frame * w, 0);
  const data = canvas.getContext('2d')!.getImageData(0, 0, w, img.height), px = data.data;
  let x0 = w, x1 = 0, y0 = img.height, y1 = 0, brightest = 0;
  const light = (i: number) => Math.max(px[i], px[i + 1], px[i + 2]) / 255;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) brightest = Math.max(brightest, light(i));
  for (let i = 0; i < px.length; i += 4) {
    const share = light(i) / brightest, x = (i / 4) % w, y = Math.floor(i / 4 / w);
    px.set(CHALK, i);
    px[i + 3] *= share < 0.17 ? 0 : Math.min(1, 0.45 + share * 0.7);
    if (px[i + 3] < 40) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  canvas.width = x1 - x0;
  canvas.height = y1 - y0;
  canvas.getContext('2d')!.putImageData(data, -x0, -y0);
  return canvas;
}

/** Puts a chalk drawing with its middle at the given place, no larger than the given side. */
function put(ctx: Ctx, pic: HTMLCanvasElement, x: number, y: number, side: number, angle = 0): void {
  const scale = Math.min(1 / DENSITY, side / Math.max(pic.width, pic.height)), w = pic.width * scale, h = pic.height * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(pic, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** A key seen from above; its lower edge is thicker. */
function key(ctx: Ctx, x: number, y: number, label: string, w = KEY): void {
  ctx.fillRect(x + 1, y, w - 2, 0.5);
  ctx.fillRect(x + 1, y + KEY - 1.5, w - 2, 1.5);
  ctx.fillRect(x, y + 1, 0.5, KEY - 2);
  ctx.fillRect(x + w - 0.5, y + 1, 0.5, KEY - 2);
  for (const cx of [x + 0.5, x + w - 1]) for (const cy of [y + 0.5, y + KEY - 1.5]) ctx.fillRect(cx, cy, 0.5, 0.5);
  // A name too long for its key is written narrower
  const room = Math.min(w - 2, ctx.measureText(label).width);
  ctx.fillText(label, x + Math.round((w - room) * DENSITY / 2) / DENSITY, y + 8, room);
}

/** A mouse with one of its buttons filled in: left, middle or right. */
function mouse(ctx: Ctx, x: number, y: number, pressed = 0): void {
  ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.roundRect(x - 5, y, 10, 14, 4.5); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x + [-5, -1.5, 0.5][pressed], y, [4.5, 3, 4.5][pressed], 6, [pressed === 0 ? 4.5 : 0, pressed === 2 ? 4.5 : 0, 0, 0]); ctx.fill();
  ctx.fillRect(x - 5, y + 6, 10, 0.75);
  if (pressed !== 1) ctx.fillRect(x - 0.25, y, 0.75, 6);
}

/** An arrow key; dx and dy say where it points. */
function arrowKey(ctx: Ctx, x: number, y: number, dx: number, dy: number): void {
  key(ctx, x, y, '');
  ctx.save();
  ctx.translate(x + KEY / 2, y + KEY / 2 - 0.5);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.beginPath(); ctx.moveTo(2.5, 0); ctx.lineTo(-1.5, -2.5); ctx.lineTo(-1.5, 2.5); ctx.fill();
  ctx.restore();
}

/** Widths of the marks below: a long name makes a wide key. */
const widthOf = (ctx: Ctx, code: string): number => (/^(Mouse[0-2]|Arrow)/.test(code) ? KEY : Math.max(KEY, Math.ceil(ctx.measureText(nameOf(code, true)).width) + 5));
/** Whatever the player presses: a key with its name, an arrow key or a mouse. The left edge is given, and the most there is room for. */
function mark(ctx: Ctx, x: number, y: number, code: string, w = widthOf(ctx, code)): void {
  const arrow = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[code];
  if (arrow) arrowKey(ctx, x, y, ...arrow);
  else if (/^Mouse[0-2]$/.test(code)) mouse(ctx, x + w / 2, y - 1, Number(code[5]));
  else key(ctx, x, y, nameOf(code, true), w);
}
/** Four keys in the shape of a T upside down: up, left, down, right. */
function cross(ctx: Ctx, x: number, y: number, actions: readonly Action[]): void {
  const [up, ...rest] = actions.map((action) => codeOf(action));
  mark(ctx, x - KEY / 2, y, up, KEY);
  rest.forEach((code, i) => mark(ctx, x + (i - 1.5) * (KEY + 0.5), y + KEY + 0.5, code, KEY));
}
/** One key or a few of them next to each other, with their middle at x. */
function row(ctx: Ctx, x: number, y: number, codes: string[]): void {
  let left = x - (codes.reduce((sum, code) => sum + widthOf(ctx, code), 0) + codes.length - 1) / 2;
  for (const code of codes) {
    mark(ctx, left, y, code);
    left += widthOf(ctx, code) + 1;
  }
}

/** A stick seen from above, leaning to one side, and next to it the trigger, if there is one. */
function stick(ctx: Ctx, x: number, y: number, dx: number, dy: number): void {
  ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + dx * 2.5, y + dy * 2.5, 3.5, 0, Math.PI * 2); ctx.fill();
}

/** A round button with its name. */
function button(ctx: Ctx, x: number, y: number, label: string): void {
  ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.arc(x, y + KEY / 2, KEY / 2 + 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillText(label, x - Math.round(ctx.measureText(label).width * DENSITY / 2) / DENSITY, y + 8.5);
}

/** What the keys do, drawn on the floor where the run begins. Pictures say it, so there is nothing to translate but the names of some keys. */
export function paintControls(ctx: Ctx, weapon: WeaponId, spell: SpellId): void {
  const canvas = document.createElement('canvas');
  canvas.width = ROOM_W * DENSITY;
  canvas.height = ROOM_H * DENSITY;
  const c = canvas.getContext('2d')!, by = steering(), hero = `hero-${weapon}`, frames = framesOf(hero);
  c.scale(DENSITY, DENSITY);
  c.fillStyle = c.strokeStyle = INK;
  c.font = `10px ${FONT}`;

  let [x, y]: readonly [number, number] = AT.move;
  put(c, chalk(hero, runFrame(0, 1), frames), x, y - 13, 19);
  if (by === 'pad') stick(c, x, y + 10, 0.7, 0.4);
  else cross(c, x, y, ['up', 'left', 'down', 'right']);

  [x, y] = AT.attack;
  put(c, chalk(weapon), x, y - 9 - (by === 'arrows' ? 4 : 0), 19, ['tome', 'orbs', 'chakram'].includes(weapon) ? 0 : -Math.PI / 4);
  if (by === 'mouse') row(c, x, y + 6, [codeOf('attack')]);
  else if (by === 'arrows') cross(c, x, y, ['aimUp', 'aimLeft', 'aimDown', 'aimRight']);
  else {
    stick(c, x - 10, y + 10, 0.7, -0.4);
    key(c, x + 2, y + 5, buttonName('rt'), 15);
  }

  [x, y] = AT.dodge;
  put(c, chalk(hero, POSE.roll, frames), x + 4, y, 17);
  for (const [dx, dy, w] of [[-13, -4, 6], [-15, 0, 8], [-12, 4, 5]]) c.fillRect(x + dx, y + dy, w, 0.75);
  if (by === 'pad') key(c, x - 7.5, y + UNDER, buttonName('lt'), 15);
  else row(c, x, y + UNDER, [codeOf('dodge')]);

  [x, y] = AT.spell;
  put(c, chalk(spell), x, y, 17);
  if (by === 'pad') [buttonName('lb'), buttonName('rb')].forEach((name, i) => key(c, x + (i ? 0.5 : -15.5), y + UNDER, name, 15));
  else row(c, x, y + UNDER, [codeOf('spell1'), codeOf('spell2')]);

  [x, y] = AT.bomb;
  put(c, chalk('bomb'), x, y, 15);
  if (by === 'pad') button(c, x, y + UNDER, buttonName('x'));
  else row(c, x, y + UNDER, [codeOf('bomb')]);

  // Worn by many feet
  const rng = new Rng(7);
  for (let i = 0; i < 450; i++) c.clearRect(160 + rng.int(0, 320) / DENSITY, 106 + rng.int(0, 186) / DENSITY, rng.int(1, 3) / DENSITY, 0.5);
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.drawImage(canvas, 0, 0, ROOM_W, ROOM_H);
  ctx.restore();
}
