/**
 * Bosses: one per floor. Distances in world pixels, times in seconds, damage in half hearts.
 * Behaviour is in game/Boss.ts, drawings in assets/gfx/bosses/<key>.png.
 */
export type BossId = 'ringer' | 'matron' | 'sleeper' | 'founder';
export type BossAttack = 'swing' | 'toll' | 'fan' | 'charge' | 'spit' | 'spiral' | 'rift' | 'gaze' | 'pour' | 'mould' | 'leap';

export const BOSSES = {
  ringer: { hp: 580, speed: 40, radius: 14, xp: 14, tall: 15 },
  matron: { hp: 1060, speed: 50, radius: 16, xp: 18, tall: 11 },
  sleeper: { hp: 1450, speed: 34, radius: 13, xp: 24, tall: 17 },
  founder: { hp: 2300, speed: 46, radius: 16, xp: 0, tall: 20 },
} as const;

/** Length of the boss entrance; the boss stands still and cannot be hurt. */
export const BOSS_INTRO = 1.5;
/** Seconds between two attacks: at first and in a rage, and up to this much more. The Bellfounder leaves less time. */
export const BOSS_PAUSE = { calm: 0.8, rage: 0.45, more: 0.4, founder: 0.3 };
/** Below this share of health the boss goes into a rage: attacks get faster and bigger. */
export const BOSS_RAGE = 0.5;
/** At these shares of health the boss calls helpers. */
export const BOSS_CALLS = [0.7, 0.35];

export const ATTACKS = {
  /** Close-range swing. */
  swing: { windup: 0.62, range: 50, halfArc: 1.15, damage: 2, recover: 0.75 },
  /** Bell strike: a ring on the floor that has to be dodged through. In a rage there are two, and the gap between them is longer than the pause between dodges. */
  toll: { windup: 0.8, speed: 135, max: 260, damage: 1, gap: 1.6, recover: 0.8 },
  /** A fan of orbs. */
  fan: { windup: 0.5, orbs: 5, rageOrbs: 7, spread: 1, speed: 122, damage: 1, recover: 0.6 },
  /** A charge up to the first wall; breaks rocks and ends in a stun. */
  charge: { windup: 0.7, speed: 255, time: 1.7, damage: 2, stun: 1.7, stunnedDamage: 1.5, recover: 0.6 },
  /** Bile falling around the hero; leaves puddles behind. */
  spit: { windup: 0.55, globs: 3, rageGlobs: 5, delay: 0.95, radius: 21, damage: 1, linger: 4.5, recover: 0.5 },
  /** A spiral of orbs for a few seconds. */
  spiral: { windup: 0.7, time: 2.4, every: 0.13, turn: 0.37, arms: 2, rageArms: 3, speed: 96, damage: 1, recover: 0.8 },
  /** A series of floor eruptions under the hero. */
  rift: { windup: 0.45, count: 5, rageCount: 8, every: 0.3, delay: 0.7, radius: 19, damage: 1, recover: 0.6 },
  /**
   * A beam from the eye in the middle of the arena that sweeps the room. turn: radians per second, slower by rageTurn when there are two;
   * lead: how far from the hero it starts; half: half of its width; eye: standing on the eye burns as well.
   * Meanwhile the Sleeper throws a single orb every now and then.
   */
  gaze: { windup: 1.15, time: 4.2, turn: 0.85, rageTurn: 0.8, lead: 1.1, half: 3, eye: 18, damage: 1, every: 0.65, speed: 110, recover: 0.8 },
  /**
   * Ladles come down over the wall and tip: molten metal runs across the whole hall where the hero stands and in one more place, in a rage in two.
   * fall: how long before the metal the ladle and the strip are seen; apart: tiles between two strips.
   */
  pour: { windup: 0.6, fall: 1.15, hot: 2.4, crust: 1.1, apart: 7, damage: 1, recover: 0.45 },
  /** Two halves of a mould close around the hero. Five strokes from inside break it, by the key and not by the weapon; whoever is slower is cast into a bell. In a rage another one follows: again. */
  mould: { windup: 0.5, delay: 1.05, radius: 15, hold: 2.6, strokes: 5, damage: 2, again: 0.7, recover: 0.8 },
  /**
   * A leap with the hammer, a wave through the floor, and drops of metal: one flies at the hero, the others fall this far from him. It ends in the water when the hero stands this close to the edge of a full trough: dip.
   * quake: the wave runs in a cone towards the place where the hero stood when he landed, up to the wall; in a rage there are three narrower ones, this far apart in radians, with room between them.
   */
  leap: { windup: 0.75, time: 0.66, radius: 34, damage: 2, dip: 18, quake: { delay: 0.35, speed: 165, halfArc: 0.48, damage: 1, rageArc: 0.23, apart: 0.8 }, drops: { radius: 14, delay: 0.85, damage: 1, linger: 1.3 }, count: 4, rageCount: 6, near: 40, far: 105, recover: 0.8 },
} as const;

/** The Bellfounder has melted into his bell: armor: the share of a blow that gets through. Quenched in water he kneels, and then his cracked shell lets through even more. refill: how long a trough stays empty. */
export const SHELL = { armor: 0.7, kneel: 2.2, cracked: 5, open: 1.5, refill: 9 };
