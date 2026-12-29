// A gamepad that does not exist: the page believes it is plugged in.
const NUMBERS = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };

export async function plugIn(page, id = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)') {
  const plug = (name) => {
    window.pad = { id: name, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [null, window.pad];
  };
  await page.evaluate(plug, id);
}

const set = (page, button, on) => page.evaluate(([n, v]) => { window.pad.buttons[n] = { pressed: v, value: Number(v) }; }, [NUMBERS[button], on]);
export const padDown = (page, button) => set(page, button, true);
export const padUp = (page, button) => set(page, button, false);
export async function tap(page, button, ms = 70) {
  await padDown(page, button); await page.waitForTimeout(ms);
  await padUp(page, button); await page.waitForTimeout(ms);
}
/** side: left or right; from -1 to 1. */
export const stick = (page, side, x, y) => page.evaluate(([i, a, b]) => { window.pad.axes[i] = a; window.pad.axes[i + 1] = b; }, [side === 'left' ? 0 : 2, x, y]);
