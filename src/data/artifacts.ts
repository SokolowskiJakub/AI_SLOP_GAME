/** Artifacts: each appears once per run. Names and descriptions are in i18n, drawings use the same key. */
export const ARTIFACT_IDS = [
  'fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath',
] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

/** How many are offered at once. The number of artifact rooms is in floors.ts. */
export const ARTIFACT_CHOICES = 2;

/** Numbers behind the effects. The descriptions in i18n use the same values. */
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
