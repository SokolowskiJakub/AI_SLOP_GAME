/**
 * Numbers that drive difficulty and pace. Weapons are in weapons.ts, spells in spells.ts,
 * upgrades in upgrades.ts and artifacts in artifacts.ts.
 * Distances are in world pixels (tile = 16), times in seconds.
 * Player health is counted in half hearts: 10 = five hearts.
 */
export const PLAYER = {
  maxHp: 10,
  speed: 95,
  dodgeSpeed: 270,
  dodgeTime: 0.22,
  /** Counted from the end of the dodge. */
  dodgeCooldown: 1.2,
  hurtInvulnerable: 0.9,
};

/** Critical hits: how often they come to a hero without anything better (see heroes.ts), and how hard they are. */
export const CRIT = { chance: 0.05, damage: 1.5 };

/** How far the hero can see. Beyond this radius there is only fog. */
export const VISION = {
  radius: 70,
  /** From this distance only the eyes of enemies are visible; they fade out gradually before it. */
  eyes: 135,
};

export type EnemyKind = 'skeleton' | 'cultist' | 'ghoul' | 'spitter' | 'knight' | 'skitter' | 'host' | 'weaver' | 'drowner' | 'toller' | 'prism' | 'mimic'
  | 'flyingbook' | 'librarian' | 'mourner' | 'lamplighter' | 'boneroller' | 'tombmoth' | 'jellyfish' | 'anchorman';

/** cost: its share of the budget of a fight; pack: how many of them come together; most: no more of them in one fight. */
export const ENEMIES = {
  skeleton: {
    hp: 34, speed: 52, radius: 6, damage: 1,
    attackRange: 22, strikeRange: 27, halfArc: 0.95,
    windup: 0.45, recover: 0.55, cost: 2, xp: 2,
  },
  cultist: {
    hp: 20, speed: 36, radius: 6, damage: 1,
    nearDistance: 85, farDistance: 140, orbSpeed: 118,
    windup: 0.55, recover: 0.4, cooldown: 1.6, cost: 2, xp: 2,
  },
  ghoul: {
    hp: 46, speed: 54, radius: 8, damage: 2,
    chargeDistance: 120, chargeSpeed: 235, chargeTime: 0.6,
    windup: 0.52, recover: 0.5, stun: 1.2, stunnedDamage: 1.5, cost: 3, xp: 3,
  },
  /** Keeps its distance and lobs bile; the corpse swells and bursts. */
  spitter: {
    hp: 52, speed: 30, radius: 8, damage: 1,
    nearDistance: 60, farDistance: 125, windup: 0.65, recover: 0.6, cooldown: 2.2, cost: 3, xp: 3,
    spit: { radius: 18, delay: 0.8, damage: 1, linger: 2.6 },
    burst: { radius: 27, delay: 0.75, damage: 2 },
  },
  /** The shield stops hits from the front until a heavy one breaks the guard. */
  knight: {
    hp: 58, speed: 40, radius: 7, damage: 2,
    attackRange: 27, strikeRange: 34, halfArc: 0.85,
    windup: 0.62, recover: 0.9, cost: 4, xp: 4,
    /** Half of the covered angle, share of damage that gets through, turning speed and stun after a broken guard. */
    guardArc: 1.2, guarded: 0.2, turn: 2.8, broken: 1.4,
  },
  /** A small spider that comes in packs, runs in zigzags and leaps. */
  skitter: {
    hp: 13, speed: 64, radius: 5, damage: 1, pack: 3,
    chargeDistance: 58, chargeSpeed: 205, chargeTime: 0.3,
    windup: 0.42, recover: 0.55, cooldown: 0.9, cost: 1, xp: 1,
  },
  /** Pretends to be a chest in one of the hidden rooms; never comes in a wave. */
  mimic: {
    hp: 105, speed: 60, radius: 9, damage: 2,
    chargeDistance: 84, chargeSpeed: 200, chargeTime: 0.42,
    windup: 0.48, recover: 0.7, cooldown: 0.9, cost: 99, xp: 9,
  },
  /** A slow corpse with eggs inside: spiders crawl out of it after death. */
  host: {
    hp: 54, speed: 30, radius: 7, damage: 2, brood: 2, hatch: 0.7,
    attackRange: 25, strikeRange: 31, halfArc: 1,
    windup: 0.68, recover: 0.8, cost: 4, xp: 3,
  },
  /** Throws webs. They slow the hero down for as long as they stand in them, a dodge tears them. */
  weaver: {
    hp: 42, speed: 32, radius: 8, damage: 1,
    nearDistance: 75, farDistance: 130, windup: 0.6, recover: 0.5, cooldown: 2.3, cost: 3, xp: 3,
    web: { speed: 135, life: 1.25, radius: 17, linger: 4.5, slow: 0.45, stuck: 0.9 },
  },
  /** Swims under the floor, out of reach, and comes up next to the hero, or for air. */
  drowner: {
    hp: 48, speed: 62, radius: 7, damage: 2,
    attackRange: 27, strikeRange: 33, halfArc: 0.9,
    windup: 0.6, recover: 1.5, breath: 4.5, gasp: 1.7, cost: 4, xp: 4,
  },
  /** Rings a hand bell; the ring of sound goes through walls, a dodge goes through the ring. */
  toller: {
    hp: 34, speed: 34, radius: 6, damage: 1,
    nearDistance: 50, farDistance: 85, windup: 0.75, recover: 0.6, cooldown: 2.8, cost: 3, xp: 3,
    ring: { speed: 105, max: 104, damage: 1 },
  },
  /** Aims with a line and fires a beam along it; for the last moment it no longer follows the hero. */
  prism: {
    hp: 36, speed: 26, radius: 7, damage: 1,
    nearDistance: 80, farDistance: 165, windup: 1.05, lock: 0.36, recover: 0.7, cooldown: 2.4, cost: 3, xp: 3,
    beam: { length: 330, half: 4 },
  },
  /** Only in the Grimoire. Flies over the shelves and throws a fan of pages; there is room for the hero between them. */
  flyingbook: {
    hp: 26, speed: 56, radius: 7, damage: 1,
    nearDistance: 60, farDistance: 115, windup: 0.65, lock: 0.25, recover: 0.5, cooldown: 2.2, cost: 2, xp: 2,
    pages: { count: 5, spread: 0.32, speed: 112, life: 1.9 },
  },
  /** Only in the Grimoire. Lays a circle of silence under the hero: it hurts whoever is in it when it closes, and no spell works there afterwards. */
  librarian: {
    hp: 56, speed: 30, radius: 7, damage: 1, most: 2,
    nearDistance: 70, farDistance: 135, windup: 0.7, recover: 0.7, cooldown: 3.2, cost: 4, xp: 4,
    hush: { radius: 34, delay: 0.95, linger: 4.5 },
  },
  /** A statue that moves only while the hero looks somewhere else. gaze: half of the angle in which the hero sees her; roused: for how long a blow lets her move in plain sight. */
  mourner: {
    hp: 60, speed: 84, radius: 7, damage: 2, most: 2,
    attackRange: 24, strikeRange: 31, halfArc: 0.9,
    windup: 0.5, recover: 0.9, cooldown: 0.5, gaze: 0.55, roused: 0.75, cost: 3, xp: 3,
  },
  /** Whoever stands in his light takes only a part of every blow. He keeps behind the others and now and then plants his lantern, which makes the light bigger. */
  lamplighter: {
    hp: 38, speed: 46, radius: 6, damage: 1, most: 1,
    attackRange: 26, strikeRange: 33, halfArc: 0.8,
    windup: 0.55, recover: 0.8, cost: 3, xp: 3,
    light: { radius: 56, planted: 84, share: 0.5 }, plant: { raise: 0.7, time: 3, every: 6 }, fear: 1.1, fires: 5,
  },
  /** Rolls a ball of bones that bounces off walls and hurts everybody on its way, then needs time to make a new one. */
  boneroller: {
    hp: 58, speed: 42, radius: 8, damage: 2, most: 2,
    range: 150, windup: 0.75, recover: 0.6, making: 2.4, stun: 2.2, cost: 4, xp: 4,
    ball: { speed: 165, radius: 8, bounces: 3, damage: 24, safe: 0.45, batted: 1.25 },
  },
  /** Sits down on the lantern of the hero and takes half of the light away until a dodge shakes it off. */
  tombmoth: {
    hp: 16, speed: 66, radius: 6, damage: 1, most: 2,
    chargeDistance: 62, chargeSpeed: 190, chargeTime: 0.42,
    windup: 0.5, recover: 0.6, cooldown: 1.3, cost: 1, xp: 2,
    dusk: 0.5, bite: 4.5, dazed: 1.6,
  },
  /** Two of them share a current that runs along the line between them. A single one only stings those who come close. */
  jellyfish: {
    hp: 32, speed: 44, radius: 7, damage: 1, pack: 2, most: 2,
    windup: 0.9, recover: 1.1, cooldown: 1.3, cost: 2, xp: 2,
    current: { time: 1.5, near: 34, far: 140, half: 4, around: 46 }, sting: 27,
  },
  /** Throws his anchor, pulls the hero in and strikes. A dodge tears the hero away. */
  anchorman: {
    hp: 78, speed: 30, radius: 7, damage: 1, most: 2,
    attackRange: 26, strikeRange: 36, halfArc: 0.8,
    windup: 0.8, lock: 0.25, recover: 1.1, cooldown: 1.6, cost: 5, xp: 5,
    anchor: { reach: 135, speed: 310, half: 5, pull: 185, hold: 0.9 }, smash: { windup: 0.6, damage: 2 },
  },
} as const;

/** Whether there are already as many of this kind in a fight as it can bear. */
export const isFull = (kind: EnemyKind, all: readonly EnemyKind[]): boolean => {
  const def = ENEMIES[kind];
  return 'most' in def && all.filter((k) => k === kind).length >= def.most;
};

/**
 * How long a blow throws an enemy off balance: a heavy one and a light one. After a heavy one it stands firm for the grace time,
 * and blows only hurt it. The grace is longer than every wind-up, so whoever comes to gets a chance to strike back, however fast the hero is.
 */
export const STAGGER = { heavy: 0.5, light: 0.18, grace: 1.2 };

/**
 * What shakes the screen: how far, in world pixels, and for how long. Only big things do, never the hero's own hits, so a shake always means something.
 * Keep it small: a few pixels are enough, and many of them in a row make people sick.
 */
export const SHAKES = {
  thud: { px: 1, time: 0.18 },
  hurt: { px: 2, time: 0.2 },
  slam: { px: 2.5, time: 0.3 },
  blast: { px: 3, time: 0.3 },
  collapse: { px: 4, time: 0.8 },
};
/** After a shake only a stronger one may follow within this time. */
export const SHAKE_REST = 0.5;

/** How many enemies may wind up an attack at once. Keeps fights fair. */
export const MAX_ATTACKERS = 3;
export const SPAWN_WARNING = 0.85;

/** How much enemy health grows with every room further from the start. Balances upgrades, artifacts and spells. */
export const HP_PER_DEPTH = 0.12;

/** Enemy budget of a regular room, depending on the distance from the start. */
export const waveBudget = (depth: number): number => 8 + depth * 2;

/** Chances in percent that a fight comes in one, two, three or four waves, on the first four floors. */
const WAVES: readonly (readonly number[])[] = [[20, 65, 15, 0], [15, 55, 24, 6], [15, 55, 22, 8], [10, 40, 34, 16]];
/** Below them every floor takes this much from the fewest waves that still happen and gives it to three and to four. */
const FEWER = 5, MORE = [0, 0, 3, 2];
export function waveChances(floor: number): number[] {
  const chances = [...WAVES[Math.min(floor, WAVES.length - 1)]];
  for (let f = WAVES.length; f <= floor; f++) {
    chances[chances.findIndex((c) => c > 0)] -= FEWER;
    MORE.forEach((more, i) => { chances[i] += more; });
  }
  return chances;
}
/** How much of the budget a fight with this many waves gets. A single wave is smaller, because everybody comes at once. */
export const WAVE_BUDGET = [0.75, 1, 1.3, 1.6];
/** The longest fight is a rare surprise: at most so many of them on a floor, and whoever survives it is luckier for a moment. */
export const LONGEST = { waves: 4, most: 1, luck: 0.35 };
