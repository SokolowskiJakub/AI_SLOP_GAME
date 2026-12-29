import { holdPad, steering } from './controls';

/**
 * The gamepad presses keys: every button stands for one, and which one depends on the place. So the menus, the windows and the hero
 * know nothing about it. Only the two sticks are read straight, because no key can say where they lean.
 */
export type Place = 'game' | 'menu' | 'pause' | 'cards' | 'end';
/** Numbers of the buttons in the standard layout. The four at the front are named after their place on an Xbox gamepad. */
const BUTTONS = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9 } as const;
const SIDES = { up: 12, down: 13, left: 14, right: 15 } as const;
export type Button = keyof typeof BUTTONS;
type Side = keyof typeof SIDES;

/** A key that no keyboard has: the attack, which the mouse and the arrow keys do in their own way. */
export const ATTACK = 'Attack';
const KEYS: Record<Place, Partial<Record<Button, string>>> = {
  game: { a: 'KeyF', b: 'Space', x: 'KeyR', y: 'Tab', lb: 'KeyQ', rb: 'KeyE', lt: 'Space', rt: ATTACK, back: 'Tab', start: 'Escape' },
  menu: { a: 'Enter', b: 'Escape', start: 'Enter' },
  pause: { a: 'Enter', b: 'Escape', x: 'KeyV', y: 'KeyQ', back: 'KeyC', start: 'Escape' },
  cards: { a: 'Enter', y: 'KeyF' },
  end: { a: 'Enter', x: 'KeyS', y: 'KeyH', start: 'Enter' },
};
const ARROWS: Record<Side, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
/** Phaser still knows keys by their old numbers. */
const NUMBERS: Record<string, number> = { Tab: 9, Enter: 13, Escape: 27, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };

const NAMES = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: 'View', start: 'Menu' },
  sony: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', back: 'Create', start: 'Options' },
  nintendo: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', back: '−', start: '+' },
} satisfies Record<string, Record<Button, string>>;

/** A stick at rest is never quite in the middle. In a menu it has to lean further to count as a step. */
const DEAD = 0.3, LEAN = 0.6;
/** Seconds after which a direction held in a menu repeats, and how often it does then. */
const REPEAT = { after: 0.45, every: 0.13 };

let place: () => Place = () => 'menu';
let names: Record<Button, string> = NAMES.xbox;
/** The gamepad used last. */
let mine = -1;
/** Buttons that are down, with the key each of them pressed; an empty one if it does nothing here. */
const down = new Map<Button | Side, string>();
let repeatAt = 0;
const REST = { walk: null, aim: null } as { walk: { x: number; y: number } | null; aim: { x: number; y: number } | null };
let sticks = REST;

/** The scene on the screen tells what the buttons do. */
export function setPlace(where: () => Place): void { place = where; }
/** Where the sticks lean; null when they rest. */
export const padSticks = (): typeof REST => sticks;
export const isButton = (id: string): id is Button => id in BUTTONS;
export const buttonName = (button: Button): string => names[button];

/** The name of the button that stands for a key in the given place; null if none does. */
export function buttonFor(code: string, where: Place): string | null {
  const button = (Object.keys(KEYS[where]) as Button[]).find((b) => KEYS[where][b] === code);
  return button ? names[button] : null;
}

/** Some gamepad is plugged in and was touched, because browsers do not show it earlier. */
export const padPresent = (): boolean => gamepads().length > 0;

function gamepads(): Gamepad[] {
  return [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected);
}

function press(type: 'keydown' | 'keyup', code: string, repeat = false): void {
  if (!code) return;
  const letter = code.startsWith('Key') ? code.slice(3) : null;
  const e = new KeyboardEvent(type, { code, key: letter?.toLowerCase() ?? (code === 'Space' ? ' ' : code), repeat, bubbles: true, cancelable: true });
  Object.defineProperty(e, 'keyCode', { value: letter ? letter.charCodeAt(0) : NUMBERS[code] ?? 0 });
  window.dispatchEvent(e);
}

function letGo(): void {
  for (const code of down.values()) press('keyup', code);
  down.clear();
  sticks = REST;
}

const lean = (pad: Gamepad, axis: number): { x: number; y: number } | null => {
  const x = pad.axes[axis] ?? 0, y = pad.axes[axis + 1] ?? 0;
  return Math.hypot(x, y) > DEAD ? { x, y } : null;
};
const isDown = (pad: Gamepad, button: number): boolean => !!pad.buttons[button] && (pad.buttons[button].pressed || pad.buttons[button].value > 0.4);

/** Asked once in every frame, before anything else happens. */
export function readPad(): void {
  // Another window in front means the gamepad plays another game
  if (!document.hasFocus()) return letGo();
  const pads = gamepads();
  // Axes of an unknown layout may rest anywhere, so there only a button counts as a touch
  const touched = pads.find((p) => p.buttons.some((_, i) => isDown(p, i)) || (p.mapping === 'standard' && (lean(p, 0) || lean(p, 2))));
  const pad = touched ?? pads.find((p) => p.index === mine);
  if (!pad) {
    // Unplugged in the middle of a fight, or out of battery
    const lost = steering() === 'pad' && place() === 'game';
    letGo();
    if (lost) { press('keydown', 'Escape'); press('keyup', 'Escape'); }
    return holdPad(false);
  }
  if (touched) {
    mine = touched.index;
    names = /054c|dualsense|dualshock|playstation/i.test(touched.id) ? NAMES.sony : /057e|nintendo|joy-con/i.test(touched.id) ? NAMES.nintendo : NAMES.xbox;
    holdPad(true);
  } else if (steering() !== 'pad') return letGo();

  const cross = { x: Number(isDown(pad, SIDES.right)) - Number(isDown(pad, SIDES.left)), y: Number(isDown(pad, SIDES.down)) - Number(isDown(pad, SIDES.up)) };
  const walk = cross.x || cross.y ? cross : lean(pad, 0);
  sticks = { walk, aim: lean(pad, 2) };

  const where = place();
  for (const [button, index] of Object.entries(BUTTONS) as [Button, number][]) change(button, isDown(pad, index), KEYS[where][button] ?? '');
  // Only the longer lean counts, so a stick pushed to the side does not go up a little as well
  const steep = walk && Math.abs(walk.y) > Math.abs(walk.x), far = walk && Math.max(Math.abs(walk.x), Math.abs(walk.y)) > LEAN;
  const side: Side | null = !far ? null : steep ? (walk.y < 0 ? 'up' : 'down') : walk.x < 0 ? 'left' : 'right';
  for (const s of Object.keys(SIDES) as Side[]) change(s, s === side, where === 'game' ? '' : ARROWS[s]);
  const held = side && down.get(side), now = performance.now() / 1000;
  if (held && now > repeatAt) {
    press('keydown', held, true);
    repeatAt = now + REPEAT.every;
  }
}

/** A key is let go under the same name it was pressed, even if by then the button means something else. */
function change(button: Button | Side, on: boolean, code: string): void {
  if (on === down.has(button)) return;
  if (on) {
    down.set(button, code);
    repeatAt = performance.now() / 1000 + REPEAT.after;
    press('keydown', code);
  } else {
    const was = down.get(button)!;
    down.delete(button);
    press('keyup', was);
  }
}
