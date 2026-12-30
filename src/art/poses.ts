import type { EnemyKind } from '../data/balance';

/** Frames of the characters' drawings, in the same order as in tools/cut_characters.py. */

/** Heroes: three stances and the roll, then a run under each stance. */
export const POSE = { stand: 0, windup: 1, attack: 2, roll: 3 } as const;
/** Enemies: standing, two steps, wind-up, attack and a stagger, a stun or a swollen belly; those on two legs have a walk after them. */
export const FOE_POSE = { stand: 0, stepA: 1, stepB: 2, windup: 3, strike: 4, special: 5 } as const;
/** Frames of one run or walk: a step with each leg. */
export const STEPS = 8;
const HERO_STEP = 4, FOE_STEP = 6;
/** Frames of a hero's death. */
export const DEATH_FRAMES = 8;
const WALKERS: readonly EnemyKind[] = ['skeleton', 'cultist', 'spitter', 'knight', 'host', 'toller', 'lamplighter', 'anchorman', 'bellowsman', 'casting', 'smith'];
export const walksUpright = (kind: EnemyKind): boolean => WALKERS.includes(kind);

/** Those who beat their wings: up, level, down, level. */
const WINGED: readonly EnemyKind[] = ['flyingbook', 'tombmoth'];
const STEP_BY_STEP = [FOE_POSE.stepA, FOE_POSE.stand, FOE_POSE.stepB, FOE_POSE.stand], FLAP = [FOE_POSE.stand, FOE_POSE.stepA, FOE_POSE.stepB, FOE_POSE.stepA];
/** Frames that follow one another while an enemy without a drawn walk moves. */
export const beatOf = (kind: EnemyKind): readonly number[] => (WINGED.includes(kind) ? FLAP : STEP_BY_STEP);

/** Number of frames in the drawing of a character. */
export const framesOf = (name: string): number => {
  if (name.startsWith('hero-')) return HERO_STEP + 3 * STEPS;
  if (name.startsWith('death-')) return DEATH_FRAMES;
  // The mimic also has itself waking up, with its jaws wide open and dead
  if (name.startsWith('mimic')) return FOE_STEP + 3;
  // Those made of metal also have a drawing of themselves when they are cold
  return WALKERS.some((kind) => kind === name.replace(/(-cold)?(-eyes)?$/, '')) ? FOE_STEP + STEPS : FOE_STEP;
};

const wrap = (step: number): number => ((Math.floor(step) % STEPS) + STEPS) % STEPS;
/** The frame of a run; step may be any number, also a negative one when the hero walks backwards. */
export const runFrame = (stance: number, step: number): number => HERO_STEP + stance * STEPS + wrap(step);
/** The frame of an enemy's walk. */
export const walkFrame = (step: number): number => FOE_STEP + wrap(step);
