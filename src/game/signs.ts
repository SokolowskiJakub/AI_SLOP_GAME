import type Phaser from 'phaser';
import { area, flow, slice, strip, type Side } from '../art/pixels';

/**
 * Signs of attacks that are about to come, all in one style: whole pixels like the drawings on the floor, faint where the blow is going to reach
 * and hot where it is already. They stay quiet for most of the wind-up, because several of them are often on the screen at once.
 * q: how much of the wind-up is behind, from 0 to 1; time: seconds, for whatever moves by itself.
 */
type Gfx = Phaser.GameObjects.Graphics;

export const DANGER = 0xff4a3a;
/** What most of them throw is violet. */
const ORB = 0x9a4fe0;
const LIGHT = 0xffe2a8;

/** The colour of what is about to happen: mixed with light. */
const hots = new Map<number, number>();
function hot(color: number): number {
  const known = hots.get(color);
  if (known !== undefined) return known;
  const mix = [16, 8, 0].reduce((sum, s) => sum | (Math.round(((color >> s) & 255) * 0.35 + ((LIGHT >> s) & 255) * 0.65) << s), 0);
  hots.set(color, mix);
  return mix;
}
const ease = (q: number): number => q * q * (3 - 2 * q);

/** An arrowhead on a strip, across its whole width: tip: distance of its point from the start. */
function chevron(gfx: Gfx, x: number, y: number, dir: number, tip: number, half: number, thick: number): void {
  const cos = Math.cos(dir), sin = Math.sin(dir), lean = 0.75, reach = Math.hypot(tip, half) + thick;
  // Its two arms; each lies between two slanted lines
  for (const s of [-1, 1]) {
    const nx = cos - s * sin * lean, ny = sin + s * cos * lean;
    const sides: Side[] = [[nx, ny, tip], [-nx, -ny, thick - tip], s > 0 ? [sin, -cos, 0] : [-sin, cos, 0], s > 0 ? [-sin, cos, half] : [sin, -cos, half]];
    area(gfx, x, y, reach, sides);
  }
}

/** A swing: the slice it is going to cover, and the trace of the blade that runs across it and gets to the other end when the blow falls. */
export function swing(gfx: Gfx, x: number, y: number, range: number, dir: number, half: number, q: number): void {
  const near = Math.min(9, range * 0.3), sides = slice(dir, half), round = true;
  for (const [from, alpha] of [[near, 0.07], [range * 0.62, 0.07], [range * 0.84, 0.08]] as const) gfx.fillStyle(DANGER, alpha * (1 + q * 0.8)), area(gfx, x, y, range, sides, { round, inner: from });
  gfx.fillStyle(DANGER, 0.45 + 0.35 * q);
  area(gfx, x, y, range, sides, { round, inner: range - 1 });
  // From the top down, whichever way it is turned
  const way = Math.cos(dir) < 0 ? -1 : 1, edge = 2.6 / range, at = half * (2 * ease(q) - 1) + edge * (1 - q), tail = Math.min(0.9, half);
  // The edge itself, and behind it the light it leaves, thinner and thinner
  let to = at;
  for (let i = 0; i < 5; i++) {
    const from = Math.max(-half, to - (i ? tail / 4 : edge));
    if (to - from > 0.01) {
      gfx.fillStyle(i ? DANGER : hot(DANGER), [0.9, 0.42, 0.3, 0.2, 0.1][i]);
      area(gfx, x, y, range - 1, slice(dir + (way * (from + to)) / 2, (to - from) / 2), { round, inner: range * (i ? 0.62 + i * 0.07 : 0.5) });
    }
    to = from;
  }
}

/** A blast out of a mouth, of air or of sparks: gusts that run away along a cone. */
export function blow(gfx: Gfx, x: number, y: number, range: number, dir: number, half: number, q: number, time: number): void {
  const sides = slice(dir, half), round = true, reach = 14 + (range - 14) * Math.min(1, q * 1.6);
  gfx.fillStyle(DANGER, 0.05 + 0.03 * q);
  area(gfx, x, y, range, sides, { round, inner: 10 });
  gfx.fillStyle(DANGER, 0.05 + 0.05 * q);
  area(gfx, x, y, reach, sides, { round, inner: 10 });
  const gap = 22;
  for (let r = 12 + (flow(time, q, 30, 16) % gap); r < range; r += gap) {
    const fade = Math.min(1, (r - 8) / 14, (range - r) / 24);
    gfx.fillStyle(r < reach ? hot(DANGER) : DANGER, (r < reach ? 0.4 : 0.22) * fade);
    area(gfx, x, y, r, slice(dir, half * 0.82), { round, inner: r - 1.5 });
  }
}

/** A charge or a throw: a strip as long as the way ahead, with arrows running along it. */
export function lane(gfx: Gfx, x: number, y: number, dir: number, length: number, half: number, q: number, time: number): void {
  const from = Math.min(8, length * 0.3), front = from + (length - from) * ease(Math.min(1, q * 1.15));
  gfx.fillStyle(DANGER, 0.07);
  area(gfx, x, y, length + half, strip(dir, from, length, -half, half));
  gfx.fillStyle(DANGER, 0.08 + 0.09 * q);
  area(gfx, x, y, length + half, strip(dir, from, front, -half, half));
  for (const side of [-half, half - 1]) {
    gfx.fillStyle(DANGER, 0.25);
    area(gfx, x, y, length + half, strip(dir, front, length, side, side + 1));
    gfx.fillStyle(DANGER, 0.5 + 0.3 * q);
    area(gfx, x, y, length + half, strip(dir, from, front, side, side + 1));
  }
  const gap = Math.max(12, half * 1.9), arm = half - 2;
  for (let d = from + arm + (flow(time, q, 24, 20) % gap); d < length - 1; d += gap) {
    const done = d < front, fade = Math.min(1, (d - from) / 16, (length - d) / 10);
    gfx.fillStyle(done ? hot(DANGER) : DANGER, (done ? 0.3 + 0.35 * q : 0.22) * fade);
    chevron(gfx, x, y, dir, d, arm, 2);
  }
}

/** A wave that will leave the body on all sides: pieces of rings run outwards, up to the given distance. */
export function wave(gfx: Gfx, x: number, y: number, size: number, q: number, color = DANGER): void {
  const count = 8, turn = q * 0.35;
  for (let ring = 0; ring < 3; ring++) {
    const r = 9 + (size - 9) * ease(q) - ring * 8;
    if (r < 8) continue;
    gfx.fillStyle(ring ? color : hot(color), [0.6, 0.38, 0.2][ring] * (0.55 + 0.45 * q));
    for (let i = 0; i < count; i++) area(gfx, x, y, r, slice(turn + (i * Math.PI * 2) / count, 0.27 - ring * 0.05), { round: true, inner: r - (ring ? 1 : 2) });
  }
}

/** A place on the floor where something is going to hurt: a mark with four bars that close in on it. */
export function spot(gfx: Gfx, x: number, y: number, radius: number, q: number, time: number, { color = DANGER, flat = 1 } = {}): void {
  const round = true, turn = time * 0.7;
  gfx.fillStyle(color, 0.1 + 0.05 * q);
  area(gfx, x, y, radius, [], { round, flat });
  gfx.fillStyle(color, 0.14 + 0.1 * q);
  area(gfx, x, y, radius * q, [], { round, flat });
  gfx.fillStyle(hot(color), 0.5);
  if (radius * q > 3) area(gfx, x, y, radius * q, [], { round, flat, inner: radius * q - 1 });
  gfx.fillStyle(color, 0.55 + 0.4 * q);
  for (let i = 0; i < 4; i++) area(gfx, x, y, radius, slice(turn + (i * Math.PI) / 2, 0.56), { round, flat, inner: radius - 1.5 });
  gfx.fillStyle(q > 0.8 ? hot(color) : color, 0.8);
  for (let i = 0; i < 4; i++) {
    const from = radius + 4 - 6 * ease(q);
    area(gfx, x, y, from + 5, strip(turn + Math.PI / 4 + (i * Math.PI) / 2, from, from + 4, -1, 1), { flat });
  }
}

/** Shots that are about to leave: a trail of dashes along the way of each, fainter the further it goes. bead: they gather in front of the shooter as drops of light. */
export function shots(gfx: Gfx, x: number, y: number, angles: readonly number[], from: number, to: number, q: number, time: number, { bead = true } = {}): void {
  const color = DANGER, front = from + (to - from) * Math.min(1, 0.25 + q), gap = 8, run = flow(time, q, 18, 14) % gap;
  // Many of them stand close to one another, and still each has to be seen
  const room = angles.length > 1 ? from * Math.abs(angles[1] - angles[0]) * 0.36 : 3, r = Math.min(1 + 2 * q, room);
  for (const a of angles) {
    const cos = Math.cos(a), sin = Math.sin(a);
    for (let d = from + 5 + run; d < front; d += gap) {
      gfx.fillStyle(color, (0.35 + 0.5 * q) * (1 - (d - from) / (to - from + 6)));
      for (let i = 0; i < 4; i++) gfx.fillRect(Math.floor(x + cos * (d + i)), Math.floor(y + sin * (d + i)), 1, 1);
    }
    if (!bead) continue;
    const bx = x + cos * from, by = y + sin * from;
    gfx.fillStyle(ORB, 0.4 + 0.4 * q);
    area(gfx, bx, by, r + 1, [], { round: true });
    gfx.fillStyle(0xe6d0ff, 0.6 + 0.4 * q);
    area(gfx, bx, by, r * 0.6, [], { round: true });
  }
}

/** The way of a beam: dashes that crawl towards its end; once it is locked, a solid line, and nothing will turn it any more. */
export function beam(gfx: Gfx, x: number, y: number, x1: number, y1: number, q: number, locked: boolean, time: number): void {
  const length = Math.hypot(x1 - x, y1 - y), dir = Math.atan2(y1 - y, x1 - x), from = 9;
  if (locked) {
    for (const [half, color, alpha] of [[2.5, DANGER, 0.3], [1.5, DANGER, 0.55], [0.5, hot(DANGER), 0.95]] as const) gfx.fillStyle(color, alpha), area(gfx, x, y, length, strip(dir, from, length, -half, half));
  } else {
    gfx.fillStyle(DANGER, 0.3 + 0.35 * q);
    for (let d = from + ((time * 26) % 9); d < length; d += 9) for (let i = 0; i < 4 && d + i < length; i++) gfx.fillRect(Math.floor(x + Math.cos(dir) * (d + i)), Math.floor(y + Math.sin(dir) * (d + i)), 1, 1);
  }
  gfx.fillStyle(locked ? hot(DANGER) : DANGER, locked ? 0.95 : 0.4 + 0.3 * q);
  area(gfx, x1, y1, 4, [], { round: true, inner: 2.5 });
}

/** Power that somebody draws in from all around: sparks on winding ways, each with a tail. */
export function gather(gfx: Gfx, x: number, y: number, size: number, q: number, color: number, count = 9): void {
  for (let i = 0; i < count; i++) {
    // Each sets out a little later than the one before
    const own = Math.min(1, Math.max(0, q * 1.45 - (i % 3) * 0.15)), a = (i * Math.PI * 2) / count + own * 1.5;
    if (own <= 0 || own >= 1) continue;
    for (let tail = 0; tail < 5; tail++) {
      const back = Math.max(0, own - tail * 0.035), r = 5 + (size - 5) * (1 - back * back), at = a - tail * 0.06, big = tail < 2 ? 2 : 1;
      gfx.fillStyle(tail ? color : hot(color), (1 - tail * 0.2) * Math.min(1, own * 5));
      gfx.fillRect(Math.round(x + Math.cos(at) * r - big / 2), Math.round(y + Math.sin(at) * r * 0.85 - big / 2), big, big);
    }
  }
  gfx.fillStyle(color, 0.08 + 0.12 * q);
  area(gfx, x, y, size * (0.1 + 0.12 * q), [], { round: true });
}

/** A wave that is already running and hurts: a hot crest with a dark red body and broken ripples behind it. */
export function surge(gfx: Gfx, x: number, y: number, r: number, fade: number): void {
  const round = true;
  gfx.fillStyle(DANGER, 0.3 * fade);
  area(gfx, x, y, r + 2, [], { round, inner: Math.max(0, r - 3) });
  gfx.fillStyle(0xffb14a, 0.95 * fade);
  area(gfx, x, y, r + 1, [], { round, inner: Math.max(0, r - 1) });
  const count = 10;
  for (const [back, half, alpha] of [[7, 0.2, 0.42], [12, 0.13, 0.24]] as const) {
    if (r < back + 6) continue;
    gfx.fillStyle(DANGER, alpha * fade);
    for (let i = 0; i < count; i++) area(gfx, x, y, r - back, slice((i * Math.PI * 2) / count + back, half), { round, inner: r - back - 1.5 });
  }
}
