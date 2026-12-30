import type { EnemyKind } from './balance';

/** Hidden rooms: one on every floor behind a cracked wall, never the same twice in a run. */
export const SECRET_IDS = [
  'treasury', 'remains', 'altar', 'shrine', 'empty', 'chests', 'jars', 'grotto', 'sapper',
  'maproom', 'mimic', 'lair', 'gambler', 'mirror', 'smithy', 'book', 'prisoner', 'generator',
] as const;
export type SecretId = (typeof SECRET_IDS)[number];

/** How far from the cracked wall an explosion still opens it. */
export const BREACH_REACH = 46;

/** Half hearts for an artifact on the altar. */
export const ALTAR_COST = 2;
/** Sleeping ghouls on each floor. */
export const SLEEPERS = [3, 4, 5];
/** What hides in one of the jars. */
export const JAR_FOE: EnemyKind = 'skitter';

/** Bone gambler: the first bet, how many throws he agrees to and how often the hero wins. */
export const GAMBLE = { bet: 5, throws: 3, luck: 0.55, time: 1.1 };

/** The generator: how many wishes a day, how long one takes, and what comes out; weights. */
export const GENERATOR = {
  wishes: 3, time: 1.25,
  results: { coins: 30, foe: 18, heart: 14, bomb: 12, key: 10, armor: 8, artifact: 8 },
};
export type Generated = keyof typeof GENERATOR.results;

/** The freed prisoner: lashes everybody in front of him with his chain and stays until the end of the floor. */
export const PRISONER = { speed: 92, reach: 38, halfArc: 1, damage: 15, perFloor: 6, knockback: 110, windup: 0.32, lash: 0.22, every: 1.15, sight: 150 };

/** The hero's shadow from the mirror. Every group of weapons fights its own way. */
export const SHADE = {
  hp: 150, perFloor: 70, speed: 74, damage: 1, xp: 8,
  melee: { reach: 30, halfArc: 1, windup: 0.42, recover: 0.6 },
  ranged: { near: 70, far: 130, windup: 0.5, recover: 0.35, speed: 165, cooldown: 1 },
  /** It dodges the hero's swings now and then, also in this last part of its rest after an attack. */
  dodge: { chance: 0.4, speed: 230, time: 0.24, wait: 1.6, rested: 0.3 },
};
