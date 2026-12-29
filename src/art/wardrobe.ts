import type { ArtifactId } from '../data/artifacts';

/** How many artifacts show on the hero at once. All of them together would hide who is under them. */
export const MOST_WORN = 5;
/** Only one of these fits on a head. */
const HATS: readonly ArtifactId[] = ['crown', 'hood', 'candle', 'halo', 'straw', 'nail', 'veil', 'secondchance', 'chefhat', 'throwingHat'];
/** These have no place on the body: a companion, papers, and glass, which is the colour of the weapon. */
const ELSEWHERE: readonly ArtifactId[] = ['imp', 'map', 'note', 'glass'];

/**
 * What shows on the hero: the newest things, in the order in which they were found, and only the newest hat.
 * The Guardian Skull and glass take nobody's place, because they say something about the state of the hero and of the weapon.
 */
export function visible(owned: Iterable<ArtifactId>): Set<ArtifactId> {
  const all = [...owned], shown: ArtifactId[] = all.filter((id) => id === 'guard' || id === 'glass');
  let left = MOST_WORN, hat = false;
  for (const id of all.reverse()) {
    if (!left || id === 'guard' || ELSEWHERE.includes(id) || (hat && HATS.includes(id))) continue;
    hat ||= HATS.includes(id);
    shown.push(id);
    left--;
  }
  return new Set(shown);
}
