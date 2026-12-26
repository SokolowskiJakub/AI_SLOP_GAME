/**
 * Weapons. Times in seconds, distances in world pixels (tile = 16).
 * Names and descriptions are in i18n, drawings use the same key.
 */
export type WeaponId = 'sword' | 'axe' | 'daggers' | 'spear' | 'bow' | 'staff';

export interface Swing {
  damage: number;
  cooldown: number;
  knockback: number;
  /** Lunge towards the target. */
  lunge: number;
  /** A heavy hit staggers and triggers heavy-hit effects. */
  heavy: boolean;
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
  /** Nocking the next arrow. */
  cooldown: number;
  minDamage: number;
  maxDamage: number;
  minSpeed: number;
  maxSpeed: number;
  slowWhileCharging: number;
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
  /** How much stronger spells are when cast with the staff in hand. */
  spellPower: number;
}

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
    combo: [{ damage: 26, cooldown: 1.05, knockback: 300, lunge: 90, heavy: true }],
  },
  daggers: {
    kind: 'melee', range: 21, halfArc: 0.85, active: 0.08, delay: 0, comboReset: 0.5, ambush: 2,
    combo: [
      { damage: 6, cooldown: 0.27, knockback: 50, lunge: 60, heavy: false },
      { damage: 6, cooldown: 0.27, knockback: 50, lunge: 60, heavy: false },
      { damage: 9, cooldown: 0.5, knockback: 90, lunge: 110, heavy: false },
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
    kind: 'bow', chargeTime: 0.85, cooldown: 0.85,
    minDamage: 5, maxDamage: 24, minSpeed: 230, maxSpeed: 400, slowWhileCharging: 0.45,
  },
  staff: { kind: 'staff', damage: 9, cooldown: 0.75, speed: 150, homing: 1.8, life: 0.9, spellPower: 0.4 },
} satisfies Record<WeaponId, MeleeWeapon | BowWeapon | StaffWeapon>;

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const isMelee = (id: WeaponId): boolean => WEAPONS[id].kind === 'melee';

/** The hero carries at most this many weapons. */
export const WEAPON_SLOTS = 2;
/** How many weapons are offered at the start and as a reward. */
export const START_WEAPONS = 3;
export const WEAPON_CHOICES = 2;
