import type { Rng } from '../core/rng';
import { ARENA } from '../data/arena';
import { ENEMIES, isFull, type EnemyKind } from '../data/balance';
import { FLOORS } from '../data/floors';
import type { PropKind } from '../data/props';
import type { PropSpot, Room } from './dungeon';
import { FLOOR } from './grid';
import { lineWalls, occupied, roomy, strew, toWall } from './lining';

/** Furniture of the arena. The bell stands in the middle, everything else leaves room to run. */
const COURT: [PropKind, readonly [number, number][]][] = [
  ['warbell', [[14, 7]]], ['brazier', [[9, 5], [20, 5], [9, 10], [20, 10]]],
  ['stakes', [[2, 5], [25, 5], [2, 10], [25, 10]]], ['warbanner', [[8, 2], [21, 2]]], ['helmpole', [[1, 2], [28, 2]]],
  ['armsheap', [[2, 13], [26, 13]]],
];
/** What the fights before this one have left by the walls. */
const BY_WALLS: PropKind[] = ['leanspears', 'leanshield', 'leanhammer', 'choppost', 'dummy', 'rack', 'brokenrack', 'brokenrack', 'swords', 'armsheap', 'sacks'], ALONG: [number, number] = [6, 9];
/** Those who lost, weapons stuck in the ground, broken ones and bones, and how many of each. */
const LOST: [PropKind[], [number, number]][] = [
  [['deadknight', 'deadgladiator', 'deadshield', 'deadwarrior', 'crawler', 'helmheap', 'fallen'], [4, 5]],
  [['stuckblade', 'stuckspear', 'stuckaxe', 'stuckarrows', 'stuckhelm', 'stuckshield'], [4, 5]],
  [['brokenblade', 'brokenspear', 'brokenaxe', 'splitshield'], [3, 4]],
  [['boneheap', 'skulls', 'bones', 'bones', 'ribs', 'gnawed', 'chains'], [3, 5]],
];
/** The sign under the bell stays clear, and so does the way between the door and the bell. */
const kept = (c: number, r: number): boolean => Math.hypot((c + 0.5 - 15) / 4.6, (r + 0.5 - 8.5) / 4) < 1 || (c > 12 && c < 17) || (r > 6 && r < 10 && toWall(c, r) < 3);

/** The cage stands on the side without a door, so nobody walks into it. */
const CAGE_ROWS = [3, 12] as const, cageOf = (room: Room): PropSpot => ({ kind: 'prizecage', c: 14, r: CAGE_ROWS[room.doors.n === undefined ? 0 : 1] });

/** Moves the cage away from a cracked wall in the north, unless the door is in the south. */
export function clearCage(room: Room): void {
  if (room.cracks.n !== undefined && room.doors.s === undefined) room.props.find((p) => p.kind === 'prizecage')!.r = CAGE_ROWS[1];
}

/**
 * Who comes in each wave: enemies of the floor from the weaker half first, from the stronger half in the end.
 * Strength is what an enemy costs in a usual fight.
 */
export function arenaWaves(rng: Rng, floor: number): EnemyKind[][] {
  const kinds = [...new Set(FLOORS[floor].late)].sort((a, b) => ENEMIES[a].cost - ENEMIES[b].cost), n = kinds.length, last = ARENA.waves.length - 1;
  return ARENA.waves.map((size, wave) => {
    const fit = kinds.slice(Math.floor((n * wave) / last / 2), Math.ceil((n * (1 + wave / last)) / 2));
    const all: EnemyKind[] = [];
    while (all.length < size) all.push(rng.pick(fit.filter((kind) => !isFull(kind, all))));
    return all;
  });
}

/** Turns a dead end into an arena. Nobody is there until the bell rings. */
export function buildArena(rng: Rng, room: Room, floor: number): void {
  const props = [...COURT.flatMap(([kind, spots]) => spots.map(([c, r]) => ({ kind, c, r }))), cageOf(room)];
  Object.assign(room, { kind: 'arena', cleared: true, theme: 'hall', mood: 'court', waves: arenaWaves(rng, floor), props });
  const tiles = occupied(props);
  lineWalls(rng, props, tiles, BY_WALLS, rng.int(...ALONG));
  strew(rng, props, tiles, rng.shuffle(LOST.flatMap(([kinds, count]) => rng.shuffle([...kinds]).slice(0, rng.int(...count)))), (c, r) => c > FLOOR.c0 && c < FLOOR.c1 && !kept(c, r) && roomy(tiles, c, r));
}
