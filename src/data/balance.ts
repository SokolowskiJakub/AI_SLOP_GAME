/**
 * Wszystkie liczby wpływające na trudność i tempo gry.
 * Odległości w pikselach świata (kafel = 16), czasy w sekundach.
 * Życie gracza liczone w połówkach serc: 10 = pięć serc.
 */
export const PLAYER = {
  maxHp: 10,
  speed: 95,
  dodgeSpeed: 270,
  dodgeTime: 0.22,
  /** Liczone od końca uniku. */
  dodgeCooldown: 1.2,
  hurtInvulnerable: 0.9,
};

/** Jak daleko sięga wzrok bohatera. Za tym promieniem jest mgła. */
export const VISION = {
  radius: 88,
  /** Z tej odległości widać już same oczy wrogów, a przed nią stopniowo gasną. */
  eyes: 150,
};

export const SWORD = {
  range: 30,
  halfArc: 1.1,
  activeTime: 0.13,
  /** Kolejne ciosy kombinacji; trzeci jest ciężki i ogłusza. */
  combo: [
    { damage: 10, cooldown: 0.44, knockback: 130, lunge: 70, heavy: false },
    { damage: 10, cooldown: 0.44, knockback: 130, lunge: 70, heavy: false },
    { damage: 18, cooldown: 0.78, knockback: 260, lunge: 130, heavy: true },
  ],
  comboReset: 0.65,
};

export const BOW = {
  chargeTime: 0.85,
  /** Zakładanie kolejnej strzały. Przedmioty skrócą je mnożnikiem bowSpeed gracza. */
  cooldown: 0.85,
  minDamage: 5,
  maxDamage: 24,
  minSpeed: 230,
  maxSpeed: 400,
  slowWhileCharging: 0.45,
};

export type EnemyKind = 'skeleton' | 'cultist' | 'ghoul';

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
} as const;

/** Ilu wrogów naraz może szykować cios. Trzyma walkę w granicach uczciwości. */
export const MAX_ATTACKERS = 3;
export const SPAWN_WARNING = 0.85;

export const HEART_HEAL = 2;
export const HEART_CHANCE = 0.25;
/** Przy tylu połówkach serc lub mniej serce po walce jest pewne. */
export const HEART_PITY_HP = 3;

/** O ile rośnie życie wrogów z każdą komnatą dalej od startu. Równoważy awanse i artefakty. */
export const HP_PER_DEPTH = 0.07;

export const ROOM_COUNT = 7;

/** Budżet na wrogów w zwykłej komnacie, zależnie od odległości od startu. */
export const waveBudget = (depth: number): number => 7 + depth * 2;

export const FINAL_WAVES: EnemyKind[][] = [
  ['skeleton', 'skeleton', 'skeleton', 'cultist'],
  ['ghoul', 'skeleton', 'cultist', 'cultist'],
  ['ghoul', 'ghoul', 'skeleton', 'cultist', 'cultist'],
];
