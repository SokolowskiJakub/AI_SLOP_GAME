/**
 * The arena: a bell calls one wave after another, and a caged artifact waits for whoever beats them all.
 * It may turn up on any floor. The chance grows with every floor without one and starts anew once it has appeared, visited or not.
 */
export const ARENA = {
  chance: 0.2,
  /** Added for every floor in a row without an arena. */
  more: 0.2,
  /** Enemies in each wave. Everybody counts as one here, also those who usually come in packs. */
  waves: [2, 3, 4, 5, 6],
  /** Seconds to breathe between the waves, and the chance that something from the common pool drops in the meantime. */
  rest: 3,
  loot: 0.25,
};
