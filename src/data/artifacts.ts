/** Artefakty: każdy jest jeden na wyprawę. Nazwy i opisy są w texts.ts, rysunki w art/sprites.ts pod tym samym kluczem. */
export const ARTIFACT_IDS = [
  'fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath',
] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

/** Ile komnat na piętrze daje artefakt (kolejny czeka w okutej skrzyni) i ile sztuk jest do wyboru. */
export const ARTIFACT_ROOMS = 1;
export const ARTIFACT_CHOICES = 2;

/** Liczby stojące za efektami. Opisy w texts.ts korzystają z tych samych wartości. */
export const ART = {
  fangKills: 10,
  emberDamage: 4, emberTime: 2.5,
  bileDamage: 2, bileTime: 3,
  statusTick: 0.5,
  sparkEvery: 5, sparkDamage: 14, sparkRange: 95, sparkTargets: 2,
  thornsDamage: 10,
  splitAngle: 0.21, splitDamage: 0.4,
  eyeBonus: 0.3,
  urnDamage: 16, urnRadius: 38,
  vengeanceTime: 4, vengeanceBonus: 0.6,
  featherTime: 1.5,
  breathHp: 2, breathSpeed: 0.4,
};
