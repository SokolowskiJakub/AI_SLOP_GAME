import type { Loose } from './loot';

/** The shop: what is for sale and for how much. A hero finds about 15 coins on a floor, a lucky one more than 20. */
export type Ware = Extract<Loose, 'heart' | 'armor' | 'key' | 'bomb' | 'charge'>;

/** Prices of small things, in coins. */
export const WARES: Record<Ware, number> = { heart: 4, armor: 5, key: 5, bomb: 3, charge: 6 };
/** The lowest and the highest price of an artifact. */
export const ARTIFACT_PRICE: [number, number] = [18, 22];
/** The same for the small ones (SMALL in artifacts.ts). */
export const SMALL_PRICE: [number, number] = [10, 12];
/** How many artifacts and small things lie on the cushions. */
export const SHOP_ARTIFACTS = 2, SHOP_WARES = 3;
/** Coins left in the coat after a bomb has scared the keeper away. */
export const COAT_COINS = 4;
