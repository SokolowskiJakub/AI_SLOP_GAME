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
  // The second shelf: things from the armory, the shop and iron chests
  'thirdHand', 'bottle', 'slingshot', 'loyalty', 'rabbitfoot', 'monocle', 'bracelet', 'spurs', 'potLid', 'piggy', 'crucible', 'runeGlove', 'crystalBall', 'fireflies', 'pickaxe', 'banana',
  'regenerate', 'ironBall', 'retort', 'chefhat', 'treasureMap', 'premium', 'tameMimic', 'pawnTicket', 'captcha', 'trainingData', 'hamster', 'throwingHat', 'medal',
  // Small ones, which only add a little to the numbers
  'fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers',
] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

/**
 * Where artifacts come from; one may be in several places. The strongest wait behind a boss and in the armory,
 * the iron chest has the more modest ones. The shop sells all of these and a few things of its own. Spells of the Grimoire are in spells.ts.
 * The Witch and the Cleric have things nobody else has, apart from the Medal; their numbers and prices are in bargains.ts.
 */
export const POOLS = {
  armory: ['whetstone', 'gauntlet', 'hourglass', 'mirror', 'chainmail', 'belt', 'contract', 'glass', 'candle', 'imp', 'hood', 'icicle', 'echo', 'chalice', 'keyring',
    'ember', 'spark', 'split', 'guard', 'urn', 'vengeance', 'feather', 'thirdHand',
    'bottle', 'slingshot', 'rabbitfoot', 'monocle', 'bracelet', 'spurs', 'runeGlove', 'fireflies', 'retort', 'chefhat', 'captcha', 'trainingData', 'throwingHat', 'medal'],
  chest: ['fang', 'thorns', 'eye', 'bile', 'breath', 'magnet', 'ironBoots', 'dice', 'whetstone', 'belt', 'chalice', 'urn', 'map', 'note',
    'bottle', 'rabbitfoot', 'bracelet', 'potLid', 'crucible', 'runeGlove', 'pickaxe', 'banana', 'regenerate', 'ironBall', 'retort', 'treasureMap', 'tameMimic', 'trainingData', 'hamster',
    'fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers'],
  shop: ['loyalty', 'piggy', 'crystalBall', 'premium', 'pawnTicket'],
  boss: ['crown', 'soulJar', 'glass', 'hood', 'imp', 'mirror', 'hourglass', 'guard', 'spark'],
  witch: ['frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone',
    'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed', 'medal'],
  cleric: ['holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness',
    'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil', 'secondchance', 'pilgrim', 'cloak', 'medal'],
} as const satisfies Record<string, readonly ArtifactId[]>;
export type PoolId = keyof typeof POOLS;
/** Everything that may turn up in a hidden room or as a gift, and what the shop has. */
export const ORDINARY: readonly ArtifactId[] = [...new Set<ArtifactId>([...POOLS.armory, ...POOLS.chest])];
/** The better things: what comes out of the melting vat, and what the Iron Maiden keeps to the end. */
export const FINE: readonly ArtifactId[] = [...new Set<ArtifactId>([...POOLS.armory, ...POOLS.boss])];
export const FOR_SALE: readonly ArtifactId[] = [...ORDINARY, ...POOLS.shop];
/** Weaker than the rest, so the shop asks less for them, and the armory does not have them. */
export const SMALL: readonly ArtifactId[] = ['fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers'];

/** How many artifacts each place offers; the hero takes one. After a boss it is one card among the boons. */
export const CHOICES: Record<Exclude<PoolId, 'shop'>, number> = { armory: 2, chest: 1, boss: 1, witch: GUEST.goods, cleric: GUEST.goods };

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
  /**
   * What the same thing gives one hero more. The axe: whom the Hood finishes off, and what is left of the wait for the next swing after that.
   * Daggers: how long somebody dodged through is open to them. The spear: how much further it reaches from a firm stand.
   * The staff: when the ghost repeats the first spell of a fight, and how strong it is. The chakram: how much faster it flies while time is slow.
   */
  axeHood: 0.25, axeSooner: 0.4,
  daggerThorns: 1.5,
  spearBoots: 0.2,
  staffEchoWait: 0.8, staffEcho: 0.5,
  chakramHourglass: 2,
  icicleEvery: 8, icicleTime: 1.2,
  /** Half hearts found at full health that make up half an armor. */
  chaliceHp: 2, chaliceCup: 2,
  /** Half hearts that fit into the Bottle, and with how much health left the hero drinks them. */
  bottleHolds: 2, bottleAt: 2,
  /** How far a bomb flies, how fast, and how long after landing it explodes. */
  slingRange: 150, slingSpeed: 300, slingFuse: 0.45,
  /** Every shop has this many artifacts more, and the first thing on every floor costs this share. */
  loyaltyMore: 1, loyaltyPrice: 0.5,
  /** The luck it brings, and the chance of a critical hit for every point of luck above 1. */
  rabbitLuck: 0.2, rabbitCrit: 0.1,
  monocleCrit: 0.1,
  /** Every half a second, twice as much while the enemy walks. */
  bleedDamage: 3, bleedTime: 4, bleedMoving: 2,
  spursTime: 1.5, spursPower: 0.6, spursThrow: 2.5,
  /** Behind means further than this from where the hero looks, in radians. */
  lidEvery: 6, lidAngle: 1.9,
  /** One coin for this many, but no more than that. */
  piggyEvery: 3, piggyMost: 12,
  crucibleMost: 3,
  gloveTime: 4, gloveBonus: 0.5,
  ballDaze: 1.5,
  fireflyChance: 1 / 3, firefliesMost: 3, fireflyReach: 26,
  peelEvery: 4, peelStun: 1.5, peelBoss: 0.4, peelsMost: 4,
  regenerateHold: 0.6,
  chainSlow: 0.08, chainLength: 24, chainDamage: 12, chainAgain: 0.7,
  retortStep: 0.2,
  treasureDraws: 2, treasureArtifact: 0.2,
  premiumFee: 1, premiumPower: 0.3,
  mimicDamage: 9, mimicPerFloor: 3, mimicEvery: 1.1, mimicSpeed: 78,
  pawnPrice: 8,
  /** One in this many enemies of the first wave. */
  captchaEvery: 3, captchaTime: 3,
  trainingStep: 0.1, trainingMost: 0.5,
  /** Seconds of running in a fight that make one charge. */
  hamsterRun: 14,
  hatEvery: 5, hatDamage: 22, hatRange: 160, hatSpeed: 250,
  fingerless: 0.15,
  signetDamage: 0.1, signetCrit: 0.05,
  breakfastHp: 4,
  socksRun: 0.1, socksDodge: 0.1,
  /** As with Might, only a little of it goes into the weapon of a magic hero. */
  glassesPower: 0.2, glassesWeapon: 0.05,
  carrotVision: 0.2, carrotReach: 0.1,
  coffeeRun: 0.3,
  trousersRun: 0.25, trousersTime: 3,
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
  apple: (p) => { p.borrowHearts(WITCH.appleHearts); p.heal(p.maxHp); },
  bread: (p) => { p.heal(p.maxHp); },
  indulgence: (p) => { p.forgive(); },
  thirdHand: (p) => { p.growHand(); },
  rabbitfoot: (p) => { p.mods.luck += ART.rabbitLuck; },
  monocle: (p) => { p.mods.crit += ART.monocleCrit; },
  ironBall: (p) => { p.mods.moveSpeed -= ART.chainSlow; },
  fingerless: (p) => { p.mods.attackSpeed += ART.fingerless; },
  signet: (p) => { p.mods.damage += ART.signetDamage; p.mods.crit += ART.signetCrit; },
  breakfast: (p) => { p.addHearts(ART.breakfastHp); p.heal(ART.breakfastHp); },
  socks: (p) => { p.mods.moveSpeed += ART.socksRun; p.mods.dodgeWait *= 1 - ART.socksDodge; },
  glasses: (p) => { p.mods.spellPower += ART.glassesPower; },
  carrot: (p) => { p.mods.vision += ART.carrotVision; p.mods.reach += ART.carrotReach; },
};

/** The same when the hero sells the thing: only what would otherwise stay behind. */
const ON_SALE: Partial<Record<ArtifactId, (p: Player) => void>> = {
  guard: (p) => { p.shield = false; },
  whetstone: (p) => { p.mods.damage -= ART.whetstone; },
  magnet: (p) => { p.mods.luck -= ART.magnetLuck; },
  contract: (p) => { p.mods.damage -= ART.contractDamage; p.addHearts(ART.contractHp); },
  glass: (p) => { p.mods.damage -= ART.glassDamage - p.cracks * ART.glassCrack; },
  chalice: (p) => { p.loseHearts(ART.chaliceHp); },
  crown: (p) => { p.pride = 0; },
  rabbitfoot: (p) => { p.mods.luck -= ART.rabbitLuck; },
  monocle: (p) => { p.mods.crit -= ART.monocleCrit; },
  ironBall: (p) => { p.mods.moveSpeed += ART.chainSlow; },
  fingerless: (p) => { p.mods.attackSpeed -= ART.fingerless; },
  signet: (p) => { p.mods.damage -= ART.signetDamage; p.mods.crit -= ART.signetCrit; },
  breakfast: (p) => { p.loseHearts(ART.breakfastHp); },
  socks: (p) => { p.mods.moveSpeed -= ART.socksRun; p.mods.dodgeWait /= 1 - ART.socksDodge; },
  glasses: (p) => { p.mods.spellPower -= ART.glassesPower; },
  carrot: (p) => { p.mods.vision -= ART.carrotVision; p.mods.reach -= ART.carrotReach; },
};
/** What the keeper of the shop buys back and the melting vat takes. A hand with a spell in it is too much for him, and gifts of the Witch and the Cleric he would rather not touch. */
export const canSell = (id: ArtifactId): boolean => id !== 'thirdHand' && id !== 'pawnTicket' && ([...FOR_SALE, ...POOLS.boss] as ArtifactId[]).includes(id);
export function sell(id: ArtifactId, p: Player): void {
  p.artifacts.delete(id);
  p.spent.add(id);
  ON_SALE[id]?.(p);
}

/** Whether the hero can still get this artifact and make use of it. */
export function canUse(id: ArtifactId, p: Player): boolean {
  if (p.has(id) || p.spent.has(id)) return false;
  if (id === 'split') return schoolOf(p.weapon) !== 'melee';
  if (id === 'echo' || id === 'ink' || id === 'sixth' || id === 'prayer' || id === 'hamster' || id === 'runeGlove') return p.spells.some((s) => s !== null);
  if (id === 'indulgence') return p.forms.size > 0;
  if (id === 'contract') return p.maxHp > ART.contractHp * 2;
  // Hearts are only offered where all of them fit, but the Apple also heals, so one is enough
  if (id === 'breakfast') return p.maxHp + ART.breakfastHp <= p.heartCap;
  if (id === 'chalice' || id === 'apple') return p.maxHp < p.heartCap;
  return true;
}
