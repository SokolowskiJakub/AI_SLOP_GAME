import type { Rng } from '../core/rng';
import { ARENA } from '../data/arena';
import { ENEMIES, type EnemyKind } from '../data/balance';
import { FLOORS } from '../data/floors';
import type { PropKind } from '../data/props';
import type { PropSpot, Room } from './dungeon';

/** Furniture of the arena. The bell stands in the middle, everything else leaves room to run. */
const COURT: [PropKind, readonly [number, number][]][] = [
  ['warbell', [[14, 7]]], ['brazier', [[9, 5], [20, 5], [9, 10], [20, 10]]],
  ['stakes', [[2, 5], [25, 5], [2, 10], [25, 10]]], ['warbanner', [[8, 2], [21, 2]]], ['helmpole', [[3, 2], [26, 2]]],
  ['armsheap', [[2, 13], [26, 13]]], ['splitshield', [[6, 8], [21, 12]]], ['bones', [[12, 11], [18, 4], [23, 8]]],
];

/** The cage stands on the side without a door, so nobody walks into it. */
const cageOf = (room: Room): PropSpot => ({ kind: 'prizecage', c: 14, r: room.doors.n === undefined ? 3 : 12 });

/**
 * Who comes in each wave: enemies of the floor from the weaker half first, from the stronger half in the end.
 * Strength is what an enemy costs in a usual fight.
 */
export function arenaWaves(rng: Rng, floor: number): EnemyKind[][] {
  const kinds = [...new Set(FLOORS[floor].late)].sort((a, b) => ENEMIES[a].cost - ENEMIES[b].cost), n = kinds.length, last = ARENA.waves.length - 1;
  return ARENA.waves.map((size, wave) => {
    const fit = kinds.slice(Math.floor((n * wave) / last / 2), Math.ceil((n * (1 + wave / last)) / 2));
    return Array.from({ length: size }, () => rng.pick(fit));
  });
}

/** Turns a dead end into an arena. Nobody is there until the bell rings. */
export function buildArena(rng: Rng, room: Room, floor: number): void {
  Object.assign(room, {
    kind: 'arena', cleared: true, theme: 'hall', mood: 'court', waves: arenaWaves(rng, floor),
    props: [...COURT.flatMap(([kind, spots]) => spots.map(([c, r]) => ({ kind, c, r }))), cageOf(room)],
  });
}
