/**
 * How the player aims. The choice between the mouse and the arrow keys is remembered between visits;
 * a gamepad needs no choosing, because the game follows whatever was touched last.
 */
export const SCHEMES = ['mouse', 'arrows'] as const;
export type Scheme = (typeof SCHEMES)[number];
export type Steering = Scheme | 'pad';

const KEY = 'slop-and-sorcery.controls';
/** Pixels the mouse has to move at once to take over from a gamepad; a bump of the desk is not enough. */
const NUDGE = 6;

const isScheme = (id: string | null): id is Scheme => (SCHEMES as readonly (string | null)[]).includes(id);

let chosen: Scheme = 'mouse', padInHand = false;
try {
  const saved = localStorage.getItem(KEY);
  if (isScheme(saved)) chosen = saved;
} catch { /* the mouse stays */ }

const watchers = new Set<() => void>();
/** Tells everybody that shows keys. A window written anew takes its old labels away in the middle of this, so everybody is checked again. */
export const tell = (): void => { for (const watcher of [...watchers]) if (watchers.has(watcher)) watcher(); };

/** What the player chose for the keyboard. */
export const scheme = (): Scheme => chosen;
/** What the player holds right now. */
export const steering = (): Steering => (padInHand ? 'pad' : chosen);

export function chooseScheme(next: Scheme): void {
  // Some browsers block storage for files opened from disk
  try { localStorage.setItem(KEY, next); } catch { /* the choice lasts until the page is closed */ }
  if (next === chosen) return;
  chosen = next;
  tell();
}

/** The gamepad was touched, or put away for the keyboard and the mouse. */
export function holdPad(held: boolean): void {
  if (held === padInHand) return;
  padInHand = held;
  tell();
}

/** Calls back whenever the way of playing or one of its keys changes. Returns a function that ends it. */
export function onSteering(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => { watchers.delete(watcher); };
}

const putAway = (e: Event): void => { if (e.isTrusted) holdPad(false); };
window.addEventListener('keydown', putAway, true);
window.addEventListener('pointerdown', putAway, true);
window.addEventListener('pointermove', (e) => { if (Math.hypot(e.movementX, e.movementY) >= NUDGE) putAway(e); }, true);
