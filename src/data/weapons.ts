/**
 * Bronie. Czasy w sekundach, odległości w pikselach świata (kafel = 16).
 * Nazwy i opisy są w texts.ts, rysunki w art/sprites.ts pod tym samym kluczem.
 */
export type WeaponId = 'sword' | 'axe' | 'daggers' | 'spear' | 'bow' | 'staff';

export interface Swing {
  damage: number;
  cooldown: number;
  knockback: number;
  /** Doskok w stronę celu. */
  lunge: number;
  /** Ciężki cios ogłusza i uruchamia efekty ciężkich trafień. */
  heavy: boolean;
}

export interface MeleeWeapon {
  kind: 'melee';
  /** Kolejne ciosy kombinacji. */
  combo: Swing[];
  comboReset: number;
  range: number;
  /** Połowa kąta zamachu w radianach; przy pchnięciu nieużywana. */
  halfArc: number;
  /** Jak długo ostrze rani. */
  active: number;
  /** Zamach przed ciosem, który daje ciężar. */
  delay: number;
  /** Pchnięcie zamiast zamachu: połowa szerokości trafianego pasa. */
  thrust?: number;
  /** Mnożnik obrażeń przeciw wrogom, którzy szykują cios lub są ogłuszeni. */
  ambush?: number;
}

export interface BowWeapon {
  kind: 'bow';
  chargeTime: number;
  /** Zakładanie kolejnej strzały. */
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
  /** Jak szybko pocisk skręca do celu, w radianach na sekundę. */
  homing: number;
  /** Po tylu sekundach pocisk gaśnie. */
  life: number;
  /** O ile mocniejsze są zaklęcia rzucone z kosturem w dłoni. */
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

/** Bohater nosi najwyżej tyle broni naraz. */
export const WEAPON_SLOTS = 2;
/** Ile broni leży do wyboru na starcie i w nagrodę. */
export const START_WEAPONS = 3;
export const WEAPON_CHOICES = 2;
