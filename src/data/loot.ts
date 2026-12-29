/** What drops and how often. Chances are 0 to 1, weights are relative. Health and armor are counted in half hearts. */

/** Things picked up just by walking over them. */
export type Loose = 'halfHeart' | 'heart' | 'twoHearts' | 'helmet' | 'armor' | 'fullArmor' | 'key' | 'twoKeys' | 'bomb' | 'twoBombs' | 'charge' | Coin;
export type Coin = 'silver' | 'gold' | 'coinPile' | 'goldBar';
/** Drawings named differently from the thing. */
export const LOOSE_ART: Partial<Record<Loose, string>> = { halfHeart: 'heartHalf', gold: 'coin' };
/**
 * What a pickup gives. Armor covers hearts and takes hits first: it does not heal and there can never be more of it than hearts.
 * A helmet is half a piece, a breastplate a whole one, and both together, `fullArmor`, one and a half.
 */
export const GAINS: Record<Loose, { heal?: number; armor?: number; keys?: number; bombs?: number; coins?: number; /** Fills all spells. */ charge?: boolean }> = {
  halfHeart: { heal: 1 }, heart: { heal: 2 }, twoHearts: { heal: 4 },
  helmet: { armor: 1 }, armor: { armor: 2 }, fullArmor: { armor: 3 },
  key: { keys: 1 }, twoKeys: { keys: 2 },
  bomb: { bombs: 1 }, twoBombs: { bombs: 2 },
  charge: { charge: true },
  silver: { coins: 1 }, gold: { coins: 5 }, coinPile: { coins: 10 }, goldBar: { coins: 20 },
};

/**
 * Everything that drops comes from this one pool, and nothing is certain: first a roll whether anything drops at all, then a draw from here.
 * Weights: the more valuable, the rarer. Things in one line are worth the same.
 */
export const POOL: Partial<Record<Loose, number>> = {
  halfHeart: 24,
  heart: 16, helmet: 16, silver: 16,
  key: 10, bomb: 10, gold: 10,
  armor: 6,
  twoHearts: 4, coinPile: 4,
  twoKeys: 2.5, twoBombs: 2.5,
  fullArmor: 1.5, goldBar: 1.5,
};
/** The better part of the pool: everything worth more than a key or a bomb. Loot sealed behind rocks and one thing in every iron chest come from here, so the bomb or the key never goes to waste. */
export const RICH_POOL = Object.fromEntries(Object.entries(POOL).filter(([, weight]) => weight < POOL.bomb!)) as typeof POOL;

/**
 * Loot after a fight depends on the luck of the hero, and 1 is normal luck. `chance` is what everybody has, every point of luck above 1 adds
 * `step` of itself to it, but never above `most`: the floor must not fill with things. The rest of luck goes into quality, `better` is the share
 * of it that becomes the chance of a thing from the better part of the pool. Twice as much luck makes loot worth about twice as much.
 */
export const LUCK = { chance: 0.4, step: 0.25, most: 0.5, better: 0.6 };
/** The chance that anything drops after a fight, and that it comes from the better part of the pool. Bad luck only makes drops rarer. */
export function spoils(luck: number): { chance: number; better: number } {
  if (luck < 1) return { chance: LUCK.chance * Math.max(0, luck), better: 0 };
  return { chance: Math.min(LUCK.most, LUCK.chance + (luck - 1) * LUCK.step), better: Math.min(1, (luck - 1) * LUCK.better) };
}
/** The chance that a second thing lies next to the first one. */
export const CLEAR_SECOND = 0.06;
/** The same for a broken barrel, crate or jar. Crystals always hold something. */
export const BREAK_CHANCE = 0.1;

/** How many things are drawn for a wooden chest, for an iron one, and for what a mimic has swallowed. */
export const CHEST_DRAWS = 2;
export const IRON_DRAWS = 4;
/** A bomb opens an iron chest without a key, but saves only this many things and never the artifact. */
export const BLOWN_DRAWS = 2;
export const MIMIC_DRAWS = 4;
/** A boss leaves this many. */
export const BOSS_DRAWS = 2;
/** An iron chest may hide an artifact instead. */
export const IRON_ARTIFACT = 0.25;
