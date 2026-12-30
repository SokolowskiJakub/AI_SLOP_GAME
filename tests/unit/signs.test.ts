import { describe, expect, it } from 'vitest';
import { lane, shots, blow } from '../../src/game/signs';

/** Draws into a list instead of the screen: the bright pixels of one picture. */
function picture(draw: (gfx: never) => void): Set<string> {
  const seen = new Set<string>();
  let alpha = 0;
  const gfx = { fillStyle: (_: number, a: number) => { alpha = a; return gfx; }, fillRect: (x: number, y: number, w: number) => { for (let i = 0; i < w; i++) seen.add(`${x + i},${y},${alpha > 0.2 ? 1 : 0}`); return gfx; } };
  draw(gfx as never);
  return seen;
}
/** The share of pixels that change between two pictures. */
const change = (a: Set<string>, b: Set<string>) => [...a].filter((p) => !b.has(p)).length / a.size;

describe('signs of attacks', () => {
  const SIGNS = {
    lane: (time: number, q: number) => picture((gfx) => lane(gfx, 100, 100, 0, 120, 8, q, time)),
    shots: (time: number, q: number) => picture((gfx) => shots(gfx, 100, 100, [0, 0.6], 12, 70, q, time)),
    blow: (time: number, q: number) => picture((gfx) => blow(gfx, 100, 100, 80, 0, 0.5, q, time)),
  };
  for (const [name, draw] of Object.entries(SIGNS)) it(`${name} runs smoothly, late in a run too`, () => {
    // Two moments a hundredth of a frame apart have to look the same, however long the run has lasted
    const moment = 1 / 6000, wind = 0.7, far = Array.from({ length: 60 }, (_, i) => { const t = (i / 60) * wind; return change(draw(1200 + t, t / wind), draw(1200 + t + moment, (t + moment) / wind)); });
    expect(far.reduce((sum, n) => sum + n, 0) / far.length).toBeLessThan(0.01);
  });
});
