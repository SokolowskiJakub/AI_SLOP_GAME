import type { EnemyKind } from './balance';
import type { BossId } from './bosses';

/** Everything that can hurt the hero: enemies, bosses, the shadow from the mirror, traps and the hero's own doing. */
export const CULPRITS = [
  'skeleton', 'cultist', 'ghoul', 'spitter', 'knight', 'skitter', 'host', 'weaver', 'drowner', 'toller', 'prism', 'mimic', 'shade',
  'flyingbook', 'librarian', 'mourner', 'lamplighter', 'boneroller', 'tombmoth', 'jellyfish', 'anchorman',
  'ringer', 'matron', 'sleeper',
  'spikes', 'keg', 'bomb', 'tips', 'trail',
] as const satisfies readonly (EnemyKind | BossId | 'shade' | 'spikes' | 'keg' | 'bomb' | 'tips' | 'trail')[];
export type Culprit = (typeof CULPRITS)[number];
const TRAPS: readonly Culprit[] = ['spikes', 'keg', 'bomb', 'tips', 'trail'];
/** Not somebody but something: nobody can strike back at it. */
export const isTrap = (by: Culprit): boolean => TRAPS.includes(by);
