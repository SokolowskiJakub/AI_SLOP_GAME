/** What drops and how often. Chances are 0 to 1, weights are relative. Health and armor are counted in half hearts. */

/** Things picked up just by walking over them. */
export type Loose = 'halfHeart' | 'heart' | 'halfArmor' | 'armor' | 'key' | 'bomb';
/** Drawings named differently from the thing. */
export const LOOSE_ART: Partial<Record<Loose, string>> = { halfHeart: 'heartHalf', halfArmor: 'armorHalf' };
export const HEALS: Partial<Record<Loose, number>> = { halfHeart: 1, heart: 2 };
/** Armor covers hearts and takes hits first. It does not heal and there can never be more of it than hearts. */
export const ARMORS: Partial<Record<Loose, number>> = { halfArmor: 1, armor: 2 };

/** Drop after clearing a room: first the chance that anything drops, then a weighted pick. */
export const CLEAR_CHANCE = 0.6;
export const CLEAR_LOOT: Record<Loose | 'souls', number> = { halfHeart: 5, heart: 2, halfArmor: 3, armor: 1, key: 2, bomb: 3, souls: 3 };
export const CLEAR_SOULS = 4;
/** With this many half hearts and armor halves or fewer after a fight, a full heart always drops. */
export const PITY_HP = 3;

/** From a broken barrel, crate or jar. The remaining chance is nothing. */
export const BREAK_LOOT: Partial<Record<Loose | 'souls', number>> = { souls: 0.14, halfHeart: 0.05, key: 0.03, bomb: 0.03, halfArmor: 0.02 };
/** A crystal rock always drops something. */
export const ORE_LOOT: Partial<Record<Loose | 'souls', number>> = { souls: 3, heart: 2, armor: 2, key: 2, bomb: 2 };
export const ORE_SOULS = 6;
/** Loot sealed behind rocks. Never a key: progress must not depend on a bomb. */
export const VAULT_LOOT: Partial<Record<Loose, number>> = { armor: 4, heart: 3, bomb: 2 };

/** Contents of a wooden chest; weights. The iron chest always offers an artifact. */
export const CHEST_LOOT = { souls: 3, hearts: 3, armor: 2, bombs: 2, key: 2, charge: 2 };
export const CHEST_SOULS = 6;
