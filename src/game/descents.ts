import type Phaser from 'phaser';
import { POSE, runFrame } from '../art/poses';
import { SHAFT, STAIRS } from '../art/shaft';
import { flyingLooks } from '../art/outfit';
import { sfx } from '../core/sfx';
import type { WeaponId } from '../data/weapons';
import type { DescentScene } from '../scenes/DescentScene';

/**
 * How every hero goes down to the next floor. Everything is counted from the time since the scene began, in seconds,
 * so it looks the same on a slow computer and can be stopped at any moment.
 */

/** Where the hero is: the place of the feet, and the frame of the drawing. turn: in degrees; the roll turns around its middle, every other pose around the feet. */
export interface Pose { x: number; y: number; frame: number; left?: boolean; turn?: number; alpha?: number }
type Cue = [at: number, run: (at: Pose) => void];
export interface Descent {
  pose(t: number): Pose;
  /** Moves everything else. */
  update?(t: number, at: Pose): void;
  /** What happens once, in the order of time. */
  cues: Cue[];
  /** Colour of the light the hero carries. */
  aura?: number;
}

const { top: TOP, ground: GROUND, left: LEFT, right: RIGHT } = SHAFT;
/** Where the hero comes in, and the place at the edge from which most of them jump. */
const DOOR = 24, EDGE = 86;
/** Pixels of the way for one frame of a run. */
const PACE = 7;
/** Ledges for those who need them, from the top down. */
export const LEDGES = [[238, 162], [82, 226], [238, 290], [82, 354]] as const;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const share = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
const mix = (a: number, b: number, q: number): number => a + (b - a) * q;
const smooth = (q: number): number => q * q * (3 - 2 * q);
/** A jump between two places; high: how far above the straight line it goes. */
const arc = (x0: number, y0: number, x1: number, y1: number, high: number, q: number): { x: number; y: number } => ({ x: mix(x0, x1, q), y: mix(y0, y1, q) - 4 * high * q * (1 - q) });
const enter = (t: number, until: number, to = EDGE): Pose => { const x = mix(DOOR, to, share(t, 0, until)); return { x, y: TOP, frame: runFrame(POSE.stand, (x - DOOR) / PACE) }; };
const stand = (x: number, left = false): Pose => ({ x, y: GROUND, frame: POSE.stand, left });
const dust = (d: DescentScene, x: number, y: number, count = 10): void => d.fx.burst('dust', x, y, count);
const land = (d: DescentScene) => ({ x, y }: Pose): void => { sfx.landing(); dust(d, x, y, 14); };

/** Things thrown into the air: they fly, turn and fall. */
class Debris {
  private readonly pieces: { image: Phaser.GameObjects.Image; at: number; x: number; y: number; vx: number; vy: number; spin: number; turn: number }[] = [];

  throw(image: Phaser.GameObjects.Image, at: number, vx: number, vy: number, spin: number): void {
    this.pieces.push({ image, at, x: image.x, y: image.y, vx, vy, spin, turn: image.angle });
  }

  update(t: number): void {
    for (const { image, at, x, y, vx, vy, spin, turn } of this.pieces) {
      const age = t - at;
      if (age > 0) image.setPosition(x + vx * age, y + vy * age + 460 * age * age).setAngle(turn + spin * age).setVisible(image.y < GROUND + 12);
    }
  }
}

/** Stones of the floor above, which fall together with whoever broke it. */
function rubble(d: DescentScene, debris: Debris, at: number, x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const image = d.put(i % 3 ? 'debris' : 'grindstone-rubble', x + d.rng.range(-26, 26), y + d.rng.range(-4, 6), 90 + (i % 2) * 20);
    image.setScale(image.scale * d.rng.range(0.45, 0.8));
    debris.throw(image, at, d.rng.range(-70, 70), d.rng.range(-120, 30), d.rng.range(-400, 400));
  }
}

/** A place on the stairs, counted in pixels to the side from the first step, and which way it leads. */
function onStairs(way: number): Pose {
  const { step, count, rise, first, second, middle } = STAIRS, flight = step * count, drop = (n: number) => { const k = Math.floor(n); return rise * (k + clamp((n - k) * 2)); };
  const frame = runFrame(POSE.stand, way / PACE);
  if (way < flight) return { x: first + way, y: TOP + drop(way / step), frame };
  way -= flight;
  if (way < 20) return { x: way < 10 ? second + 2 + way : second + 22 - way, y: middle, frame, left: way > 10 };
  way -= 20;
  return { x: second - way, y: middle + drop(Math.min(count, way / step)), frame, left: true };
}

/** The Wanderer runs down, and the sword draws sparks from the wall. */
function wanderer(d: DescentScene): Descent {
  const START = 0.3, LEAP = 1.72, END = 2.1, FROM = 63, whole = STAIRS.step * STAIRS.count * 2 + 20, scratch = d.gfx(6), last = onStairs(whole - 52);
  const way = (t: number) => mix(0, whole - 52, share(t, START, LEAP));
  let drawn = 0;
  return {
    pose(t) {
      if (t < START) return enter(t, START, DOOR + FROM);
      if (t < LEAP) { const at = onStairs(way(t)); return { ...at, frame: at.left ? at.frame : runFrame(POSE.attack, way(t) / PACE) }; }
      // The last steps at one bound
      if (t < END) return { ...arc(last.x, last.y, 84, GROUND, 18, share(t, LEAP, END)), frame: runFrame(POSE.stand, 2), left: true, turn: -8 };
      const q = share(t, END + 0.06, END + 0.36);
      return { ...stand(84 + 30 * q), frame: q > 0 && q < 1 ? runFrame(POSE.stand, (30 * q) / 4) : POSE.stand };
    },
    update(t, at) {
      if (t < START || t > LEAP) return;
      const flight = STAIRS.step * STAIRS.count;
      for (; drawn < Math.min(way(t), flight - 6); drawn += 0.5) {
        const { x, y } = onStairs(drawn), high = Math.round((y - 11 + Math.sin(drawn * 0.7) * 1.2) * 2) / 2;
        if ((drawn * 2) % 13 > 2) scratch.fillStyle(0x0b0812, 0.85).fillRect(x + 20, high, 0.5, 1).fillStyle(0xc2b6ab, 0.35).fillRect(x + 20, high + 1, 0.5, 0.5);
      }
      if (way(t) < flight - 6 && d.every(0.035)) d.fx.burst('spark', at.x + 21, at.y - 11, 3);
      if (d.every(0.12, 1)) dust(d, at.x, at.y, 1);
    },
    cues: [[START, () => sfx.swing()], [0.62, () => sfx.block()], [0.95, () => sfx.swing()], [LEAP, () => sfx.leap()], [END, land(d)]],
  };
}

/** The Executioner goes down heavily. The stairs do not last that long. */
function executioner(d: DescentScene): Descent {
  const START = 0.42, STEP = 0.2, STOMPS = 5, BREAK = START + STEP * STOMPS, FALL = BREAK + 0.1, debris = new Debris();
  const { step, first, second, middle, rise } = STAIRS, x0 = first + step * (STOMPS * 2 - 0.5), y0 = TOP + rise * STOMPS * 2;
  const under = Math.floor((second - x0) / step), crash = middle + rise * (under + 1), G = 1150, at = (y: number) => FALL + Math.sqrt((y - y0) / (G / 2)), HIT = at(crash), END = at(GROUND);
  /** The steps next to the given one break off. */
  const smash = (flight: number, from: number, to: number, t: number) => d.stairs[flight].slice(from, to).forEach((image) => debris.throw(image, t, d.rng.range(-55, 55), d.rng.range(-90, 0), d.rng.range(-300, 300)));
  return {
    pose(t) {
      if (t < START) return { ...enter(t, START, first - 4), frame: runFrame(POSE.stand, t * 14) };
      if (t < FALL) {
        // A step, and a moment of rest after it
        const n = Math.min(STOMPS, (t - START) / STEP), k = Math.min(STOMPS - 1, Math.floor(n)), q = smooth(clamp((n - k) / 0.6)), from = k ? first + step * (k * 2 - 0.5) : first - 4;
        return { x: mix(from, first + step * (k * 2 + 1.5), q), y: TOP + rise * 2 * (k + q) - Math.sin(q * Math.PI) * 3, frame: t > BREAK ? POSE.windup : runFrame(POSE.stand, k * 4 + q * 4), turn: q < 1 ? 0 : 3 };
      }
      const y = Math.min(GROUND, y0 + (G / 2) * (t - FALL) ** 2);
      if (t < END) return { x: x0, y, frame: POSE.windup, turn: -6 };
      return t < END + 0.45 ? { x: x0, y: GROUND, frame: POSE.attack, turn: 5 } : stand(x0);
    },
    update(t, now) { debris.update(t); if (t > FALL && t < END && d.every(0.04)) dust(d, now.x, now.y - 20, 2); },
    cues: [
      ...Array.from({ length: STOMPS }, (_, k): Cue => [START + STEP * (k + 0.6), ({ x, y }) => {
        sfx.stonestep(); d.shake(1 + k * 0.4, 0.14); dust(d, x, y, 8); d.fx.burst('stone', x, y + 3, 4 + k);
        for (const image of d.stairs[0].slice(k * 2, k * 2 + 2)) image.setTint(0xa89aa8).setAngle(d.rng.range(-5, 5)).setY(image.y + 1);
      }]),
      [BREAK, ({ x, y }) => { sfx.wallbreak(); d.shake(3, 0.3); smash(0, STOMPS * 2 - 4, STAIRS.count, BREAK); d.fx.burst('stone', x, y, 26); dust(d, x, y, 20); rubble(d, debris, BREAK, x, y, 6); }],
      [HIT, ({ x, y }) => { sfx.crumble(); d.shake(3, 0.2); smash(1, under - 2, under + 3, HIT); d.fx.burst('stone', x, y, 24); dust(d, x, y, 14); }],
      [END, ({ x, y }) => { sfx.slam(); d.shake(6, 0.45); d.put('floor-crack', x + 6, y + 2, 20); d.fx.burst('stone', x + 6, y, 30); dust(d, x, y, 34); }],
    ],
  };
}

/** The Shade is on one ledge, and then on the next, and nobody sees the way between them. */
function shade(d: DescentScene): Descent {
  const START = 0.5, EVERY = 0.34, GONE = 0.1, places = [[EDGE, TOP], ...LEDGES, [146, GROUND]], END = START + EVERY * (places.length - 1);
  const cloud = ({ x, y }: { x: number; y: number }, count: number) => { d.fx.burst('violet', x, y - 12, count); dust(d, x, y, 5); };
  return {
    aura: 0x7a49ad,
    pose(t) {
      if (t < 0.3) return enter(t, 0.3);
      const n = (t - START) / EVERY, k = Math.max(0, Math.min(places.length - 1, Math.floor(n) + 1)), into = (n - Math.floor(n)) * EVERY, [x, y] = places[k];
      const alpha = !k || n > places.length - 1 ? 1 : clamp(into / GONE - 0.5), out = k < places.length - 1 && EVERY - into < 0.05 ? 0.4 : 1;
      return t > END + 0.25 ? stand(x) : { x, y, frame: k ? POSE.attack : POSE.windup, left: k < places.length - 1 && k % 2 === 1, alpha: alpha * out };
    },
    cues: places.slice(1).map(([x, y], i): Cue => [START + EVERY * i, () => {
      const [x0, y0] = places[i];
      if (i % 2) sfx.dodge(); else sfx.blink();
      cloud({ x: x0, y: y0 }, 16);
      cloud({ x, y }, 12);
      // A thread of smoke is all there is to see
      for (let q = 0.08; q < 0.95; q += 0.025) d.fx.burst(d.rng.chance(0.3) ? 'dust' : 'violet', mix(x0, x, q) + d.rng.range(-3, 3), mix(y0, y, q) - 12 - Math.sin(q * Math.PI) * 10 + d.rng.range(-3, 3), 1);
    }]),
  };
}

/** The Warden drives the spear into the wall and lets it carry the weight. */
function warden(d: DescentScene): Descent {
  const JUMP = 0.36, HOLD = 0.64, SLIDE = 0.74, OFF = 1.92, END = 2.22, X = RIGHT - 13, FROM = 146, TO = 392, TIP = 17, groove = d.gfx(8);
  const height = (t: number) => { const q = share(t, SLIDE, OFF); return mix(FROM, TO, 1 - (1 - q) ** 1.7); };
  let cut = FROM - TIP;
  return {
    pose(t) {
      if (t < JUMP) return enter(t, JUMP);
      if (t < HOLD) return { ...arc(EDGE, TOP, X, FROM, 26, share(t, JUMP, HOLD)), frame: t < HOLD - 0.1 ? POSE.windup : POSE.attack, turn: -10 };
      if (t < OFF) return { x: X, y: height(t) + Math.sin(t * 60) * 0.35, frame: POSE.attack, turn: -14 };
      if (t < END) return { ...arc(X, TO, 164, GROUND, 16, share(t, OFF, END)), frame: runFrame(POSE.stand, 6), left: true };
      return stand(164);
    },
    update(t) {
      if (t < SLIDE || t > OFF) return;
      const y = height(t) - TIP;
      for (; cut < y; cut += 0.5) { const deep = d.rng.int(3, 6) / 2; groove.fillStyle(0x060409, 1).fillRect(RIGHT - 0.5, cut, deep, 0.5).fillStyle(0xd8ccc0, 0.3).fillRect(RIGHT - 0.5 + deep, cut, 0.5, 0.5); }
      if (d.every(0.025)) { d.fx.burst('spark', RIGHT - 1, y, 3); if (d.every(0.05, 1)) d.fx.burst('stone', RIGHT - 1, y, 2); }
    },
    cues: [
      [JUMP, () => sfx.leap()], [HOLD, () => { sfx.spear(); sfx.block(); d.shake(2.5, 0.2); d.fx.burst('stone', RIGHT, FROM - TIP, 18); d.fx.burst('spark', RIGHT, FROM - TIP, 10); }],
      [SLIDE, () => d.hum(sfx.grind())], [OFF, () => { d.hush(); sfx.leap(); }], [END, land(d)],
    ],
  };
}

/** The Hunter sends an arrow with a rope down the shaft and slides after it. */
function hunter(d: DescentScene): Descent {
  const DRAW = 0.32, SHOT = 0.62, STUCK = 0.82, GO = 0.92, OFF = 1.86, END = 2.14, HOLD = 19, line = d.gfx(95), A = { x: LEFT + 2, y: TOP - 32 }, B = { x: RIGHT - 1, y: GROUND - 24 };
  const arrow = d.put('arrow', EDGE + 12, TOP - 13, 96).setVisible(false).setRotation(Math.atan2(B.y - TOP + 13, B.x - EDGE - 12));
  const along = (t: number) => mix(0.1, 0.86, share(t, GO, OFF) ** 1.5), on = (q: number) => ({ x: mix(A.x, B.x, q), y: mix(A.y, B.y, q) });
  /** A rope out of twisted pixels. */
  const rope = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) * 1.2);
    for (let i = 0; i < n; i++) {
      const x = Math.round(mix(p.x, q.x, i / n) * 2) / 2, y = Math.round(mix(p.y, q.y, i / n) * 2) / 2;
      line.fillStyle(0x0b0910, 1).fillRect(x - 0.5, y, 2, 1).fillStyle(i % 4 < 2 ? 0xc9a270 : 0x8a6440, 1).fillRect(x, y, 1, 1);
    }
  };
  return {
    pose(t) {
      if (t < DRAW) return enter(t, DRAW);
      if (t < GO) return { x: EDGE, y: TOP, frame: t < SHOT ? POSE.windup : POSE.attack, turn: t < SHOT ? 14 : 6 };
      const { x, y } = on(along(Math.min(t, OFF)));
      if (t < OFF) { const q = smooth(share(t, GO, GO + 0.12)); return { x: mix(EDGE, x, q), y: mix(TOP, y + HOLD, q), frame: POSE.windup, turn: -16 + Math.sin(t * 13) * 3 }; }
      if (t < END) return { ...arc(x, y + HOLD, 176, GROUND, 12, share(t, OFF, END)), frame: runFrame(POSE.stand, 6), left: true };
      return stand(176);
    },
    update(t, at) {
      line.clear();
      if (t < SHOT) return;
      const q = share(t, SHOT, STUCK), tip = { x: mix(EDGE + 12, B.x, q), y: mix(TOP - 13, B.y, q) };
      arrow.setVisible(true).setPosition(tip.x - 3, tip.y - 4);
      if (t > GO && t < OFF) { const hand = on(along(t)); rope(A, { x: hand.x, y: hand.y + 2 }); rope({ x: hand.x, y: hand.y + 2 }, tip); if (d.every(0.05)) dust(d, hand.x, hand.y, 1); }
      // Once nobody hangs on it, it shivers for a moment
      else { const sag = t < OFF ? (1 - q) * 14 : Math.sin((t - OFF) * 40) * 5 * Math.exp(-(t - OFF) * 5), mid = { x: (A.x + tip.x) / 2, y: (A.y + tip.y) / 2 + sag }; rope(A, mid); rope(mid, tip); }
      if (t > GO && t < GO + 0.05) dust(d, at.x, at.y, 2);
    },
    cues: [[DRAW, () => sfx.charged()], [SHOT, () => sfx.bow()], [STUCK, () => { sfx.thud(); d.fx.burst('stone', B.x, B.y, 10); }], [GO, () => sfx.leap()], [1.2, () => sfx.dodge()], [END, land(d)]],
  };
}

/** The Sapper does not look for the stairs. */
function sapper(d: DescentScene): Descent {
  const PUT = 0.3, BOOM = 0.92, FLOOR = 262, G = 940, UP = 70, debris = new Debris(), X = 74, bomb = d.put('bomb', X + 22, TOP - 5, 98).setVisible(false);
  // Up a little, down through one more floor, and on
  const CRASH = BOOM + (UP + Math.sqrt(UP * UP + 2 * G * (FLOOR - TOP))) / G, SLOWED = 170, END = CRASH + (-SLOWED + Math.sqrt(SLOWED * SLOWED + 2 * G * (GROUND - FLOOR))) / G, ROLLED = END + 0.3;
  const floor = Array.from({ length: 7 }, (_, i) => d.put(`shaft-ledge-${d.to}`, LEFT + 14.5 + i * 28.6, FLOOR + 4, 30));
  return {
    pose(t) {
      if (t < PUT) return enter(t, PUT, X);
      if (t < BOOM) return { x: X - 6 * share(t, PUT + 0.1, PUT + 0.3), y: TOP, frame: POSE.stand, left: t > PUT + 0.12 };
      const x = mix(X - 6, 132, share(t, BOOM, END)), spin = (t - BOOM) * 620;
      if (t < CRASH) return { x, y: TOP - UP * (t - BOOM) + (G / 2) * (t - BOOM) ** 2, frame: POSE.roll, turn: spin };
      if (t < END) return { x, y: FLOOR + SLOWED * (t - CRASH) + (G / 2) * (t - CRASH) ** 2, frame: POSE.roll, turn: spin };
      if (t < ROLLED) { const q = share(t, END, ROLLED); return { x: mix(132, 168, 1 - (1 - q) ** 2), y: GROUND, frame: POSE.roll, turn: spin }; }
      return stand(168);
    },
    update(t, at) {
      debris.update(t);
      if (t > PUT + 0.05 && t < BOOM && d.every(0.05)) d.fx.burst('spark', bomb.x + 5, bomb.y - 6, 2);
      if (t > BOOM && t < END && d.every(0.03)) d.fx.burst(d.every(0.06, 1) ? 'ember' : 'dust', at.x, at.y - 8, 2);
      // A coat that has not quite stopped burning
      if (t > ROLLED && d.every(0.14)) dust(d, at.x, at.y - 22, 1);
    },
    cues: [
      [PUT, () => { bomb.setVisible(true); d.hum(sfx.fuse()); }],
      [BOOM, () => {
        d.hush(); sfx.explosion(); d.shake(7, 0.45); bomb.setVisible(false);
        d.fx.blast(bomb.x, bomb.y, 60); d.fx.burst('stone', bomb.x, bomb.y, 34); dust(d, bomb.x, bomb.y, 30);
        d.landing.forEach((image, i) => debris.throw(image, BOOM, 20 + i * 45, -110, 160 + i * 120));
        rubble(d, debris, BOOM, bomb.x, TOP, 10);
      }],
      [CRASH, ({ x, y }) => { sfx.crumble(); d.shake(4, 0.25); floor.slice(1, 4).forEach((image, i) => debris.throw(image, CRASH, (i - 1) * 50, -60, (i - 1) * 260 + 90)); d.fx.burst('stone', x, y, 26); dust(d, x, y, 18); rubble(d, debris, CRASH, x, FLOOR, 5); }],
      [END, ({ x, y }) => { sfx.slam(); d.shake(3, 0.25); d.fx.burst('stone', x, y, 14); dust(d, x, y, 26); }],
    ],
  };
}

/** The Dancer goes from ledge to ledge in somersaults, and bows to nobody at the end. */
function dancer(d: DescentScene): Descent {
  const START = 0.32, AIR = 0.29, REST = 0.06, places = [[EDGE, TOP], ...LEDGES, [150, GROUND]], leaps = places.length - 1, END = START + leaps * (AIR + REST) - REST, SPIN = 0.44;
  return {
    pose(t) {
      if (t < START) return enter(t, START);
      if (t >= END) {
        // The last turn, and the hand that shows whatever there is to see
        const n = Math.floor((t - END) / 0.055);
        return t < END + SPIN ? { x: 150, y: GROUND, frame: n % 4 < 2 ? POSE.windup : POSE.attack, left: n % 2 === 1 } : { ...stand(150), frame: t < END + SPIN + 0.35 ? POSE.attack : POSE.stand };
      }
      const n = Math.floor((t - START) / (AIR + REST)), into = t - START - n * (AIR + REST), [x0, y0] = places[n], [x1, y1] = places[n + 1], left = x1 < x0;
      if (into > AIR) return { x: x1, y: y1, frame: runFrame(POSE.stand, 2), left: !left };
      const q = into / AIR, ball = q > 0.14 && q < 0.88;
      return { ...arc(x0, y0, x1, y1, 26, q), frame: ball ? POSE.roll : runFrame(POSE.attack, q < 0.5 ? 2 : 6), left, turn: ball ? (left ? -1 : 1) * (q - 0.14) * 490 : 0 };
    },
    update(t) { if (t > START && t < END && d.every(0.045)) d.fx.ghost(d.hero); },
    cues: [
      ...places.slice(1).flatMap(([x, y], i): Cue[] => [[START + i * (AIR + REST), () => sfx.dodge()], [START + i * (AIR + REST) + AIR, () => { dust(d, x, y, 5); if (i < leaps - 1) sfx.leap(); }]]),
      [END, () => { sfx.chakram(); d.fx.burst('spark', 150, GROUND - 14, 8); dust(d, 150, GROUND, 12); }],
    ],
  };
}

/** The dead carry the Medium down, slowly and with care. */
function medium(d: DescentScene): Descent {
  const START = 0.38, END = 2.3, souls = Array.from({ length: 4 }, () => d.put('soul-big', EDGE, TOP - 10, 99, 'f0').setAlpha(0));
  const drop = (t: number) => { const q = share(t, START, END); return smooth(q) * 0.7 + q * 0.3; };
  return {
    aura: 0x5fe0c4,
    pose(t) {
      if (t < START) return enter(t, START);
      if (t > END) return stand(158);
      const q = drop(t);
      return { x: mix(EDGE, 158, smooth(clamp(q * 1.6))) + Math.sin(q * 9) * 7 * (1 - q), y: mix(TOP, GROUND, q) - Math.sin(share(t, START, START + 0.4) * Math.PI) * 8, frame: q < 0.9 ? POSE.windup : POSE.stand, turn: Math.sin(t * 4) * 5 };
    },
    update(t, { x, y }) {
      souls.forEach((soul, i) => {
        const a = t * 4.4 + (i * Math.PI) / 2, away = Math.max(0, t - END), before = share(t, START - 0.25, START), wide = 17 + (1 - before) * 40 + away * 60;
        // They come out of the walls, and when they are done they rise back to where they lie
        soul.setPosition(x + Math.cos(a) * wide, y - 13 + Math.sin(a) * 7 + (i % 2 ? 7 : -5) - away * 130).setFrame(`f${Math.floor(t * 11 + i) % 6}`).setFlipX(Math.sin(a) > 0)
          .setAlpha(before * Math.max(0, 0.95 - away * 1.7)).setDepth(Math.sin(a) > 0 ? 101 : 99);
        if (away < 0.5 && before && d.every(0.07, i)) d.fx.burst('soul', soul.x, soul.y, 1);
      });
    },
    cues: [[START - 0.2, () => sfx.spirits()], [1.3, () => sfx.soul()], [END, ({ x, y }) => { sfx.soul(); dust(d, x, y, 5); }]],
  };
}

/** Pages leave the book of the Scribe and lie down in the air, one step after another. */
function scribe(d: DescentScene): Descent {
  const START = 0.36, HOP = 0.165, places = [[EDGE, TOP], [116, 132], [148, 162], [180, 192], [212, 222], [234, 252], [206, 282], [174, 312], [142, 342], [112, 374], [130, GROUND]], hops = places.length - 1, END = START + HOP * hops;
  const pages = places.slice(1, -1).map(([x, y]) => ({ x, y, image: d.put('page', x, y, 97).setVisible(false) }));
  return {
    aura: 0xe8c878,
    pose(t) {
      if (t < START) return enter(t, START);
      if (t >= END) return stand(130);
      const n = Math.floor((t - START) / HOP), q = (t - START) / HOP - n, [x0, y0] = places[n], [x1, y1] = places[n + 1], flat = clamp(q / 0.8);
      return { ...arc(x0, y0, x1, y1, 9, flat), frame: runFrame(POSE.stand, n * 4 + flat * 4), left: x1 < x0 };
    },
    update(t, at) {
      pages.forEach(({ x, y, image }, i) => {
        const there = START + HOP * (i + 1), q = share(t, there - 0.42, there - 0.06), gone = Math.max(0, t - there - HOP);
        if (q <= 0) return;
        const from = { x: at.x, y: at.y - 14 }, now = arc(from.x, from.y, x, y, 14, smooth(q)), k = 0.62;
        image.setVisible(true);
        if (q < 1) image.setPosition(now.x, now.y).setAngle((1 - q) * 500).setScale(k, k * (0.5 + 0.5 * Math.abs(Math.cos(q * 12))));
        // Flat under the feet; once it has done its work it is only a page again
        else if (!gone) image.setPosition(x, y + 2 + (t > there ? 1 : 0)).setAngle(0).setScale(0.95, 0.46);
        else image.setPosition(x + Math.sin(gone * 7 + i) * 9, y + gone * 46).setAngle(Math.sin(gone * 7 + i) * 40).setScale(k).setAlpha(clamp(1.3 - gone));
      });
      if (t > START - 0.2 && t < END - 0.3 && d.every(0.09)) d.fx.burst('paper', at.x + 6, at.y - 14, 1);
    },
    cues: [[START - 0.12, () => sfx.pagefan()], [START + HOP * 4, () => sfx.bookflap()], [START + HOP * 7, () => sfx.pagefan()], [END, land(d)], [END + 0.35, () => sfx.pageturn()]],
  };
}

/** The stars of the Stargazer have carried heavier things. */
function stargazer(d: DescentScene): Descent {
  const START = 0.5, END = 2.16, X = 148, looks = flyingLooks('star-orb', d.forms), stars = Array.from({ length: 3 }, (_, i) => d.put(looks[i % looks.length], EDGE, TOP, 99).setAlpha(0));
  const drop = (t: number) => { const q = share(t, START, END); return q * q * (3 - 2 * q); };
  return {
    aura: 0x9a6fe0,
    pose(t) {
      if (t < 0.34) return enter(t, 0.34);
      if (t > END) return stand(X);
      const q = drop(t), up = smooth(share(t, 0.38, START)) * 5;
      return { x: mix(EDGE, X, smooth(clamp(q * 1.8))), y: mix(TOP, GROUND, q) - up * (1 - share(q, 0.9, 1)), frame: t < START + 0.15 || q > 0.93 ? POSE.windup : POSE.stand };
    },
    update(t, { x, y }) {
      const under = smooth(share(t, 0.3, START)) * (1 - smooth(share(t, END, END + 0.35)));
      stars.forEach((star, i) => {
        const a = t * (under > 0.5 ? 7 : 4) + (i * Math.PI * 2) / 3, wide = mix(18, 9, under), front = Math.sin(a) > 0;
        star.setAlpha(share(t, 0.15, 0.35)).setPosition(x + Math.cos(a) * wide, y - mix(12, -3, under) + Math.sin(a) * mix(9, 2.5, under)).setDepth(front ? 101 : 99);
        if (t > START && t < END && d.every(0.05, i)) d.fx.burst('violet', star.x, star.y - 3, 1);
      });
    },
    cues: [[0.3, () => sfx.orb()], [START, () => sfx.orbs()], [1.35, () => sfx.chime()], [END, ({ x, y }) => { sfx.landing(); d.fx.burst('violet', x, y, 16); dust(d, x, y, 6); }]],
  };
}

/** What the shaft is built with for every hero, and how they go down in it. */
export const DESCENTS: Record<WeaponId, { built: 'stairs' | 'ledges' | 'bare'; begin: (d: DescentScene) => Descent }> = {
  sword: { built: 'stairs', begin: wanderer }, axe: { built: 'stairs', begin: executioner }, daggers: { built: 'ledges', begin: shade }, spear: { built: 'bare', begin: warden }, bow: { built: 'bare', begin: hunter },
  crossbow: { built: 'bare', begin: sapper }, chakram: { built: 'ledges', begin: dancer }, staff: { built: 'bare', begin: medium }, tome: { built: 'bare', begin: scribe }, orbs: { built: 'bare', begin: stargazer },
};
