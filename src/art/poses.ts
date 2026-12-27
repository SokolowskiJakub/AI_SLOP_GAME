import type { EnemyKind } from '../data/balance';

/** Frames of the characters' drawings, in the same order as in tools/cut_characters.py. */

/** Heroes: three stances and the roll, then a run under each stance. */
export const POSE = { stand: 0, windup: 1, attack: 2, roll: 3 } as const;
/** Enemies: standing, two steps, wind-up, attack and a stagger, a stun or a swollen belly; those on two legs have a walk after them. */
export const FOE_POSE = { stand: 0, stepA: 1, stepB: 2, windup: 3, strike: 4, special: 5 } as const;
/** Frames of one run or walk: a step with each leg. */
export const STEPS = 8;
const HERO_STEP = 4, FOE_STEP = 6;
/** Heroes with a drawn run, who already lean forward in it. The others still have the one from tools/walk.py. */
const DRAWN_RUNS = ['hero-sword', 'hero-axe'];
export const leansItself = (name: string): boolean => DRAWN_RUNS.includes(name);
const WALKERS: readonly EnemyKind[] = ['skeleton', 'cultist', 'spitter', 'knight', 'host', 'toller'];
export const walksUpright = (kind: EnemyKind): boolean => WALKERS.includes(kind);

/** Number of frames in the drawing of a character. */
export const framesOf = (name: string): number => {
  if (name.startsWith('hero-')) return HERO_STEP + 3 * STEPS;
  return WALKERS.some((kind) => name === kind || name === `${kind}-eyes`) ? FOE_STEP + STEPS : FOE_STEP;
};

const wrap = (step: number): number => ((Math.floor(step) % STEPS) + STEPS) % STEPS;
/** The frame of a run; step may be any number, also a negative one when the hero walks backwards. */
export const runFrame = (stance: number, step: number): number => HERO_STEP + stance * STEPS + wrap(step);
/** The frame of an enemy's walk. */
export const walkFrame = (step: number): number => FOE_STEP + wrap(step);
