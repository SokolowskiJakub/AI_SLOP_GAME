/** What drops and how often. Chances are 0 to 1, weights are relative. Health and armor are counted in half hearts. */

/** Things picked up just by walking over them. */
export type Loose = 'halfHeart' | 'heart' | 'twoHearts' | 'halfArmor' | 'armor' | 'twoArmors' | 'key' | 'twoKeys' | 'bomb' | 'twoBombs' | 'charge' | Coin;
export type Coin = 'silver' | 'gold' | 'coinPile' | 'goldBar';
/** Results of a draw: a thing on the floor, souls or a random coin. */
export type Loot = Loose | 'souls' | 'coins';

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
/** Now and then two of the same thing drop together. */
export const DOUBLES: Partial<Record<Loose, Loose>> = { heart: 'twoHearts', armor: 'twoArmors', key: 'twoKeys', bomb: 'twoBombs' };
export const DOUBLE_CHANCE = 0.1;
/** The more valuable, the rarer. */
export const COINS: Record<Coin, number> = { silver: 60, gold: 26, coinPile: 10, goldBar: 4 };

/** Drop after clearing a room: first the chance that anything drops, then a weighted pick. */
export const CLEAR_CHANCE = 0.6;
export const CLEAR_LOOT: Partial<Record<Loot, number>> = { halfHeart: 5, heart: 2, halfArmor: 3, armor: 1, key: 2, bomb: 3, souls: 3, coins: 6 };
export const CLEAR_SOULS = 4;
/** Chance of a second thing next to the first one. */
export const CLEAR_SECOND = 0.06;
/** With this many half hearts and armor halves or fewer after a fight, a full heart always drops. */
export const PITY_HP = 3;

/** From a broken barrel, crate or jar. The remaining chance is nothing. */
export const BREAK_LOOT: Partial<Record<Loot, number>> = { souls: 0.14, coins: 0.07, halfHeart: 0.05, key: 0.02, bomb: 0.02, halfArmor: 0.02 };
/** A crystal rock always drops something. */
export const ORE_LOOT: Partial<Record<Loot, number>> = { souls: 3, coins: 3, heart: 2, armor: 2, key: 2, bomb: 2 };
export const ORE_SOULS = 6;
/** Loot sealed behind rocks. Never a key: progress must not depend on a bomb. */
export const VAULT_LOOT: Partial<Record<Loose, number>> = { armor: 4, heart: 3, bomb: 2 };

/** Contents of a wooden chest; weights. */
export const CHEST_LOOT = { souls: 3, coins: 3, hearts: 3, armor: 2, bombs: 2, key: 2, charge: 2 };
export type ChestLoot = keyof typeof CHEST_LOOT;
export const CHEST_SOULS = 6;
export const CHEST_COINS = 3;
/** The iron chest seldom hides an artifact. Otherwise it holds two different things from the list above, and more of each. */
export const IRON_ARTIFACT = 0.25;
export const IRON_SOULS = 12;
export const IRON_COINS = 5;
