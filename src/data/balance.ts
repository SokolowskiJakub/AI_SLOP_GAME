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

/** How far the hero can see. Beyond this radius there is only fog. */
export const VISION = {
  radius: 82,
  /** From this distance only the eyes of enemies are visible; they fade out gradually before it. */
  eyes: 150,
};

export type EnemyKind = 'skeleton' | 'cultist' | 'ghoul' | 'spitter' | 'knight';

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
} as const;

/** How many enemies may wind up an attack at once. Keeps fights fair. */
export const MAX_ATTACKERS = 3;
export const SPAWN_WARNING = 0.85;

/** How much enemy health grows with every room further from the start. Balances upgrades, artifacts and spells. */
export const HP_PER_DEPTH = 0.12;

export const ROOM_COUNT = 9;

/** Enemy budget of a regular room, depending on the distance from the start. */
export const waveBudget = (depth: number): number => 8 + depth * 2;
