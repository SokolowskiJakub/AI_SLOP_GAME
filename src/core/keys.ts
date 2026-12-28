/**
 * Keys of the game itself, read straight from the browser. Phaser forgets that a key is held whenever a scene pauses,
 * and a quick tap that falls into a stop of time after a hit; here neither gets lost.
 * Codes name the place on the keyboard, such as KeyW, whatever letter the layout puts there.
 */
const held = new Set<string>();
const taps = new Map<string, number>();
/** Seconds after which a tap nobody asked about is forgotten; longer than the longest stop of time. */
const FRESH = 0.35;

window.addEventListener('keydown', (e) => {
  held.add(e.code);
  if (!e.repeat) taps.set(e.code, performance.now());
}, true);
window.addEventListener('keyup', (e) => held.delete(e.code), true);
// Outside the window nobody tells when a key goes up.
window.addEventListener('blur', () => { held.clear(); taps.clear(); });

export const isHeld = (...codes: string[]): boolean => codes.some((code) => held.has(code));

/** Whether the key was pressed since the last question; every press counts once. */
export function wasTapped(code: string): boolean {
  const at = taps.get(code);
  taps.delete(code);
  return at !== undefined && performance.now() - at < FRESH * 1000;
}

/** A key pressed in a menu must not act in the game. */
export const forgetTaps = (): void => taps.clear();
