/**
 * Keys of the game itself and buttons of the mouse, read straight from the browser. Phaser forgets that a key is held whenever a scene pauses,
 * and a quick tap that falls into a stop of time after a hit; here neither gets lost.
 * Codes name the place on the keyboard, such as KeyW, whatever letter the layout puts there; the buttons of the mouse are Mouse0 and so on.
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
window.addEventListener('mousedown', (e) => { held.add(`Mouse${e.button}`); taps.set(`Mouse${e.button}`, performance.now()); spare(e); }, true);
window.addEventListener('mouseup', (e) => { held.delete(`Mouse${e.button}`); spare(e); }, true);
/** The wheel would scroll the page and the buttons on the side would leave it. */
function spare(e: MouseEvent): void { if (![0, 2].includes(e.button)) e.preventDefault(); }
// Outside the window nobody tells when a key goes up.
window.addEventListener('blur', () => { held.clear(); taps.clear(); });

export const isHeld = (...codes: string[]): boolean => codes.some((code) => held.has(code));

/** Whether one of the keys was pressed since the last question; every press counts once. */
export function wasTapped(...codes: string[]): boolean {
  const now = performance.now(), fresh = codes.filter((code) => now - (taps.get(code) ?? -Infinity) < FRESH * 1000);
  for (const code of codes) taps.delete(code);
  return fresh.length > 0;
}

/** A key pressed in a menu must not act in the game. */
export const forgetTaps = (): void => taps.clear();
