/**
 * Two rooms where the hero gives something up: the melting vat, which only the Foundry has, and the room of penance,
 * which may turn up from the second floor on.
 */
import type { Loose } from './loot';

/** The vat takes one artifact and gives back one of a few others, once. floor: counted from zero; time: how long it boils. */
export const VAT = { floor: 3, choices: 2, time: 1.5, cards: 4 };

/** What the Iron Maiden gives when it is nothing special. */
export type Trifle = Loose | 'nothing';

/**
 * The Iron Maiden takes hearts, and armor does not protect from her. from: the first floor she may be on, counted from zero;
 * more: added to the chance for every floor without her.
 */
export const PENANCE = {
  from: 1, chance: 0.15, more: 0.15,
  /** Halves of a heart: this many first times are cheap. */
  cheap: 2, cost: { cheap: 1, full: 2 },
  /** The longer it lasts, the more often she gives an artifact. */
  artifact: { first: 0.05, step: 0.04, most: 0.25 },
  /** Added to the chance of falling apart with every use. Then she gives up the best thing she has. */
  wear: 0.05,
  /** Seconds before she can be used again. */
  busy: 0.9,
  /** Never a heart: she would only be giving back what she has taken. */
  trifles: { nothing: 20, silver: 32, gold: 14, key: 14, bomb: 13, coinPile: 7 } satisfies Partial<Record<Trifle, number>>,
};

/** What the next time costs, in halves of a heart. */
export const penanceCost = (uses: number): number => (uses < PENANCE.cheap ? PENANCE.cost.cheap : PENANCE.cost.full);
/** Chance of an artifact, uses: how many times she has been used, this one included. */
export const penanceArtifact = (uses: number): number => Math.min(PENANCE.artifact.most, PENANCE.artifact.first + PENANCE.artifact.step * (uses - 1));
export const penanceChance = (floor: number, without: number): number => (floor < PENANCE.from ? 0 : PENANCE.chance + PENANCE.more * without);
