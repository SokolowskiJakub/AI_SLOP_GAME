import type { Player } from '../game/Player';
import { GUEST, WITCH } from './bargains';
import { schoolOf } from './weapons';

/** Artifacts: each appears once per run. Names and descriptions are in i18n, drawings use the same key. */
export const ARTIFACT_IDS = [
  'fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath',
  'whetstone', 'gauntlet', 'hourglass', 'mirror', 'chainmail', 'magnet', 'belt', 'keyring', 'contract', 'glass',
  'crown', 'soulJar', 'candle', 'imp', 'ironBoots', 'dice', 'hood', 'icicle', 'echo', 'chalice', 'map', 'note',
  // Goods of the Witch
  'frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone',
  'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed',
  // Gifts of the Cleric
  'holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness',
  'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil', 'secondchance', 'pilgrim', 'cloak',
  // The second shelf of the armory
  'thirdHand',
] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

/**
 * Where artifacts come from; one may be in several places. The strongest wait behind a boss and in the armory,
 * the iron chest has the more modest ones. Spells of the Grimoire are in spells.ts.
 * The Witch and the Cleric have things nobody else has; their numbers and prices are in bargains.ts.
 */
export const POOLS = {
  armory: ['whetstone', 'gauntlet', 'hourglass', 'mirror', 'chainmail', 'belt', 'contract', 'glass', 'candle', 'imp', 'hood', 'icicle', 'echo', 'chalice', 'keyring',
    'ember', 'spark', 'split', 'guard', 'urn', 'vengeance', 'feather', 'thirdHand'],
  chest: ['fang', 'thorns', 'eye', 'bile', 'breath', 'magnet', 'ironBoots', 'dice', 'whetstone', 'belt', 'chalice', 'urn', 'map', 'note'],
  boss: ['crown', 'soulJar', 'glass', 'hood', 'imp', 'mirror', 'hourglass', 'guard', 'spark'],
  witch: ['frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone',
    'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed'],
  cleric: ['holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness',
    'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil', 'secondchance', 'pilgrim', 'cloak'],
} as const satisfies Record<string, readonly ArtifactId[]>;
export type PoolId = keyof typeof POOLS;
/** Everything that may turn up in a shop, in a hidden room or as a gift. */
export const ORDINARY: readonly ArtifactId[] = [...new Set<ArtifactId>([...POOLS.armory, ...POOLS.chest])];

/** How many artifacts each place offers; the hero takes one. After a boss it is one card among the boons. */
export const CHOICES: Record<PoolId, number> = { armory: 2, chest: 1, boss: 1, witch: GUEST.goods, cleric: GUEST.goods };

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
  whetstone: 0.2,
  gauntletThrow: 1.8, gauntletEvery: 4,
  /** With the crossbow it drags everyone along: how far, for an enemy of average weight, the share of the damage for hitting a wall on the way, and how long that stuns. */
  gauntletDrag: { range: 80, crash: 0.3, stun: 0.9 },
  hourglassTime: 1.2, hourglassSlow: 0.35, hourglassBoss: 0.65,
  mirrorEvery: 5, mirrorDamage: 22,
  chainArmor: 2, chainEvery: 2,
  magnetSpeed: 110, magnetLuck: 0.15,
  beltBombs: 3, beltBlast: 1.5,
  keyringLuck: 2,
  contractDamage: 0.45, contractHp: 2,
  /** What the glass adds to the damage, and what every hit on the hero breaks off for good. */
  glassDamage: 1, glassCrack: 0.2,
  crownStep: 0.03, crownMax: 0.6,
  candleDamage: 3, candleEvery: 0.5, candleRange: 44,
  impEvery: 1.5, impDamage: 8, impRange: 150, impWrong: 0.15,
  hoodShare: 0.15,
  icicleEvery: 8, icicleTime: 1.2,
  /** Half hearts found at full health that make up half an armor. */
  chaliceHp: 2, chaliceCup: 2,
};

/** What happens at the moment of taking; everything else works through Player.has. */
export const ON_TAKE: Partial<Record<ArtifactId, (p: Player) => void>> = {
  guard: (p) => { p.shield = true; },
  whetstone: (p) => { p.mods.damage += ART.whetstone; },
  chainmail: (p) => { p.addArmor(ART.chainArmor); },
  magnet: (p) => { p.mods.luck += ART.magnetLuck; },
  belt: (p) => { p.bombs += ART.beltBombs; },
  contract: (p) => { p.mods.damage += ART.contractDamage; p.maxHp -= ART.contractHp; p.hp = Math.min(p.hp, p.maxHp); p.armor = Math.min(p.armor, p.maxHp); },
  glass: (p) => { p.mods.damage += ART.glassDamage; },
  chalice: (p) => { p.addHearts(ART.chaliceHp); p.heal(ART.chaliceHp); },
  apple: (p) => { p.addHearts(WITCH.appleHearts); p.heal(p.maxHp); },
  bread: (p) => { p.heal(p.maxHp); },
  indulgence: (p) => { p.forgive(); },
  thirdHand: (p) => { p.growHand(); },
};

/** Whether the hero can still get this artifact and make use of it. */
export function canUse(id: ArtifactId, p: Player): boolean {
  if (p.has(id) || p.spent.has(id)) return false;
  if (id === 'split') return schoolOf(p.weapon) !== 'melee';
  if (id === 'echo' || id === 'ink' || id === 'sixth' || id === 'prayer') return p.spells.some((s) => s !== null);
  if (id === 'indulgence') return p.forms.size > 0;
  if (id === 'contract') return p.maxHp > ART.contractHp * 2;
  return true;
}
