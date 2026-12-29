/** What drops and how often. Chances are 0 to 1, weights are relative. Health and armor are counted in half hearts. */

/** Things picked up just by walking over them. */
export type Loose = 'halfHeart' | 'heart' | 'twoHearts' | 'halfArmor' | 'armor' | 'twoArmors' | 'key' | 'twoKeys' | 'bomb' | 'twoBombs' | 'charge' | Coin;
export type Coin = 'silver' | 'gold' | 'coinPile' | 'goldBar';
/** Drawings named differently from the thing. */
export const LOOSE_ART: Partial<Record<Loose, string>> = { halfHeart: 'heartHalf', halfArmor: 'armorHalf', gold: 'coin' };
/**
 * What a pickup gives. Armor covers hearts and takes hits first: it does not heal and there can never be more of it than hearts.
 */
export const GAINS: Record<Loose, { heal?: number; armor?: number; keys?: number; bombs?: number; coins?: number; /** Fills all spells. */ charge?: boolean }> = {
  halfHeart: { heal: 1 }, heart: { heal: 2 }, twoHearts: { heal: 4 },
  halfArmor: { armor: 1 }, armor: { armor: 2 }, twoArmors: { armor: 4 },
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
  heart: 16, halfArmor: 16, silver: 16,
  key: 10, bomb: 10, gold: 10,
  armor: 6,
  twoHearts: 4, coinPile: 4,
  twoKeys: 2.5, twoBombs: 2.5,
  twoArmors: 1.5, goldBar: 1.5,
};
/** The better part of the pool: everything worth more than a key or a bomb. Loot sealed behind rocks and one thing in every iron chest come from here, so the bomb or the key never goes to waste. */
export const RICH_POOL = Object.fromEntries(Object.entries(POOL).filter(([, weight]) => weight < POOL.bomb!)) as typeof POOL;

/** Chance that anything drops after clearing a room, and that a second thing lies next to it. */
export const CLEAR_CHANCE = 0.45;
export const CLEAR_SECOND = 0.06;
/**
 * The chance of loot can be raised above 100%, and what exceeds it is not lost: this share of it is the chance that the thing comes
 * from the better part of the pool. With one half, a point above 100% is worth as much as a point below.
 */
export const SURPLUS = 0.5;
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
