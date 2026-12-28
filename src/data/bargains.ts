import type { ArtifactId, POOLS } from './artifacts';

/** Who may be waiting behind the new gate in the arena. */
export type GuestId = 'witch' | 'cleric';

/** The gate opens only after a boss that is neither the first nor the last one, and never for certain. */
export const GUEST = {
  /** The chance, and what is added to it when the boss took no heart. */
  chance: 0.5, unhurt: 0.25,
  /** The chance that it is the Witch, and how much blood given or mercy shown on the way changes it. */
  witch: 0.5, lean: 0.25,
  /** Things to choose from. */
  goods: 3,
  /** Seconds between the last choice after the boss and the gate, and how long it takes to grow. */
  delay: 0.7, growth: 1.3,
};

/** What a thing of the Witch costs: hearts for ever or a curse. Which curse, luck decides. */
export type Tariff = { hearts: number } | 'curse';
export const TARIFFS: Record<(typeof POOLS.witch)[number], Tariff> = {
  frog: { hearts: 1 }, doll: { hearts: 1 }, drinkme: 'curse', needle: { hearts: 1 }, ink: 'curse', hour: { hearts: 1 }, venom: 'curse', sixth: { hearts: 1 }, moon: 'curse', stone: 'curse',
  abyss: { hearts: 1 }, broom: 'curse', giantbone: { hearts: 1 }, kiss: { hearts: 1 }, straw: 'curse', nail: { hearts: 1 }, signature: { hearts: 2 }, apple: 'curse', witchfire: { hearts: 1 }, borrowed: { hearts: 2 },
};
/** Whoever sells hearts keeps at least this many halves. */
export const LAST_HEART = 2;

/** Numbers behind the goods of the Witch. The descriptions in i18n use the same values. */
export const WITCH = {
  frogEvery: 8, frogReach: 115,
  dollShare: 0.3,
  drinkSize: 0.75,
  needleEvery: 6,
  inkCost: 1,
  hourTime: 6, hourPower: 1,
  venomShare: 0.5, venomBoss: 60,
  moonStep: 0.12,
  stoneStep: 0.01, stoneMost: 0.4,
  abyssEvery: 12, abyssTime: 1.7, abyssReach: 78, abyssPull: 74,
  bonePower: 0.4,
  kissEvery: 12, kissTime: 6,
  strawTime: 4,
  nailChance: 0.12, nailPower: 3,
  appleHearts: 6, appleEvery: 3, appleBite: 2,
  fireEvery: 5,
  borrowTime: 4,
};

/** Numbers behind the gifts of the Cleric. */
export const CLERIC = {
  waterHp: 0.85,
  rosaryHeal: 1,
  haloPower: 0.3,
  lightReach: 46, lightSlow: 0.8,
  candleVision: 1.25,
  serenity: 0.75,
  stillTime: 1.5, stillLeft: 1.5,
  bellEvery: 15, bellStun: 1.3, bellBoss: 0.6,
  almsPrice: 0.5,
  penance: 0.5,
  firstPower: 1,
  prayerHeal: 1,
  veilTime: 3,
  pilgrimStep: 0.02,
  cloakTime: 1.5,
};

/** Enemies that fight for the hero: a corpse raised with the Needle or somebody charmed by the Kiss. */
export const THRALL = { speed: 66, reach: 20, every: 0.9, damage: 9, perFloor: 5, knockback: 60, sight: 220 };

/** An artifact of either of them. */
export type GiftId = Extract<ArtifactId, (typeof POOLS)['witch' | 'cleric'][number]>;
