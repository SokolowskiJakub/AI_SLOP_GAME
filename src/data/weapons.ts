/**
 * Weapons. Times in seconds, distances in world pixels (tile = 16).
 * Names and descriptions are in i18n, drawings use the same key.
 * Every hero carries one weapon for the whole run, so each must be good at something and bad at something else.
 */
export type WeaponId = 'sword' | 'axe' | 'daggers' | 'spear' | 'bow' | 'crossbow' | 'chakram' | 'staff' | 'tome' | 'orbs';
/** Decides which upgrades the hero is offered. */
export type School = 'melee' | 'ranged' | 'magic';

export interface Swing {
  damage: number;
  cooldown: number;
  knockback: number;
  /** Lunge towards the target. */
  lunge: number;
  /** A heavy hit staggers, breaks a guard and sets on fire with Lamp Ash. */
  heavy: boolean;
  /** Slips past a shield and sets on fire with Lamp Ash, but does not stagger. */
  sly?: boolean;
}

export interface MeleeWeapon {
  kind: 'melee';
  /** Consecutive hits of the combo. */
  combo: Swing[];
  comboReset: number;
  range: number;
  /** Half of the swing angle in radians; unused by thrusts. */
  halfArc: number;
  /** How long the blade hurts. */
  active: number;
  /** Wind-up before the hit that gives it weight. */
  delay: number;
  /** A thrust instead of a swing: half the width of the strip it hits. */
  thrust?: number;
  /** Damage multiplier against enemies that are winding up or stunned. */
  ambush?: number;
}

export interface BowWeapon {
  kind: 'bow';
  chargeTime: number;
  /** An arrow let go within this time after the full draw keeps the rhythm: the next draw takes only the quick share of the time. */
  beat: number;
  quick: number;
  /** Nocking the next arrow. */
  cooldown: number;
  minDamage: number;
  maxDamage: number;
  minSpeed: number;
  maxSpeed: number;
  slowWhileCharging: number;
}

/** One great shot at once, then a long reload. */
export interface CrossbowWeapon {
  kind: 'crossbow';
  damage: number;
  /** Reloading. */
  cooldown: number;
  speed: number;
  knockback: number;
  drag: Drag;
}

/** A shot that takes everyone it hits along. */
export interface Drag {
  /** How far it drags an enemy of average weight. */
  range: number;
  /** Hitting a wall on the way: share of the shot's damage and how long it stuns. */
  crash: number;
  stun: number;
}

/** A thrown disc that hurts on the way out and on the way back. The next throw waits for its return. */
export interface ChakramWeapon {
  kind: 'chakram';
  /** For each of the two passes. */
  damage: number;
  /** Flight time to the turning point; the way back takes about as long. */
  time: number;
  /** Distance of the turning point. */
  range: number;
  knockback: number;
  /** How long it stays stuck after hitting a wall. */
  stuck: number;
  /** Pause between a catch and the next throw. */
  cooldown: number;
}

/** Runes laid on the floor that explode under enemies. */
export interface TomeWeapon {
  kind: 'tome';
  damage: number;
  cooldown: number;
  /** How many may lie at once; one more sets off the oldest. */
  limit: number;
  /** Time before a fresh rune can explode. */
  arm: number;
  /** How far from the hero a rune may be laid. */
  range: number;
  /** Distance at which an enemy sets it off, and the radius of the explosion. */
  trigger: number;
  radius: number;
  knockback: number;
}

/** Orbs that circle around the hero and hurt by touch; a click sends one away. */
export interface OrbsWeapon {
  kind: 'orbs';
  count: number;
  /** Damage by touch while circling, and how long before the same orb can hurt the same enemy again. */
  damage: number;
  again: number;
  knockback: number;
  /** Radius of the circle and its speed in radians per second. */
  radius: number;
  spin: number;
  /** A sent orb: damage, distance, flight speed, time until it is back and the pause between two of them. */
  thrown: number;
  range: number;
  speed: number;
  away: number;
  cooldown: number;
}

export interface StaffWeapon {
  kind: 'staff';
  damage: number;
  cooldown: number;
  speed: number;
  /** How fast the bolt turns towards its target, in radians per second. */
  homing: number;
  /** The bolt fades after this many seconds. */
  life: number;
  /** How much stronger the hero's spells are. */
  spellPower: number;
  /** Every fourth bolt is heavy and this many times stronger. */
  every: number;
  surge: number;
}

export type Weapon = MeleeWeapon | BowWeapon | CrossbowWeapon | ChakramWeapon | StaffWeapon | TomeWeapon | OrbsWeapon;

export const WEAPONS = {
  sword: {
    kind: 'melee', range: 30, halfArc: 1.1, active: 0.13, delay: 0, comboReset: 0.65,
    combo: [
      { damage: 10, cooldown: 0.44, knockback: 130, lunge: 70, heavy: false },
      { damage: 10, cooldown: 0.44, knockback: 130, lunge: 70, heavy: false },
      { damage: 18, cooldown: 0.78, knockback: 260, lunge: 130, heavy: true },
    ],
  },
  axe: {
    kind: 'melee', range: 34, halfArc: 1.75, active: 0.16, delay: 0.2, comboReset: 1,
    combo: [{ damage: 26, cooldown: 1.15, knockback: 300, lunge: 90, heavy: true }],
  },
  daggers: {
    kind: 'melee', range: 21, halfArc: 0.85, active: 0.08, delay: 0, comboReset: 0.5, ambush: 2,
    combo: [
      { damage: 7, cooldown: 0.27, knockback: 50, lunge: 60, heavy: false },
      { damage: 7, cooldown: 0.27, knockback: 50, lunge: 60, heavy: false },
      { damage: 10, cooldown: 0.5, knockback: 90, lunge: 110, heavy: false, sly: true },
    ],
  },
  spear: {
    kind: 'melee', range: 50, halfArc: 0, active: 0.12, delay: 0.06, comboReset: 0.8, thrust: 5,
    combo: [
      { damage: 13, cooldown: 0.58, knockback: 150, lunge: 30, heavy: false },
      { damage: 19, cooldown: 0.85, knockback: 240, lunge: 120, heavy: true },
    ],
  },
  bow: {
    kind: 'bow', chargeTime: 0.65, beat: 0.25, quick: 0.5, cooldown: 0.5,
    minDamage: 6, maxDamage: 26, minSpeed: 230, maxSpeed: 400, slowWhileCharging: 0.45,
  },
  crossbow: { kind: 'crossbow', damage: 50, cooldown: 2.5, speed: 460, knockback: 120, drag: { range: 80, crash: 0.3, stun: 0.9 } },
  chakram: { kind: 'chakram', damage: 10, time: 0.5, range: 115, knockback: 45, stuck: 0.4, cooldown: 0.12 },
  staff: { kind: 'staff', damage: 11, cooldown: 0.75, speed: 150, homing: 1.8, life: 0.9, spellPower: 0.4, every: 4, surge: 1.6 },
  tome: { kind: 'tome', damage: 17, cooldown: 0.9, limit: 4, arm: 0.5, range: 120, trigger: 9, radius: 30, knockback: 130 },
  orbs: {
    kind: 'orbs', count: 3, damage: 7.5, again: 0.5, knockback: 40, radius: 25, spin: 4.2,
    thrown: 7, range: 90, speed: 260, away: 2, cooldown: 0.45,
  },
} satisfies Record<WeaponId, Weapon>;

/** In the order of the hero selection screen. */
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

/** The weakest and the strongest hit of a weapon, before upgrades. */
export function hitRange(w: Weapon): [low: number, high: number] {
  switch (w.kind) {
    case 'melee': return [Math.min(...w.combo.map((s) => s.damage)), Math.max(...w.combo.map((s) => s.damage))];
    case 'bow': return [w.minDamage, w.maxDamage];
    case 'staff': return [w.damage, w.damage * w.surge];
    case 'orbs': return [w.thrown, w.damage];
    default: return [w.damage, w.damage];
  }
}

export const SCHOOLS: Record<School, readonly WeaponId[]> = {
  melee: ['sword', 'axe', 'daggers', 'spear'],
  ranged: ['bow', 'crossbow', 'chakram'],
  magic: ['staff', 'tome', 'orbs'],
};
export const schoolOf = (id: WeaponId): School => (Object.keys(SCHOOLS) as School[]).find((s) => SCHOOLS[s].includes(id))!;
