import type { ArtifactId } from '../data/artifacts';
import type { PropKind } from '../data/props';
import type { Rng } from '../core/rng';
import { onStand, STANDS, type PropSpot, type Room } from './dungeon';
import { lineWalls, occupied, strew } from './lining';

export type RiteId = 'vat' | 'penance';

/**
 * Furniture of the two rooms. Both face the viewer and may be entered from any side, so the places in front of all four doors stay free,
 * and whatever stands in the middle moves one row down when the hero comes in from above.
 */
const CENTRE: Record<RiteId, [PropKind, readonly [number, number][]][]> = {
  vat: [['vat', [[13, 5]]]],
  penance: [['maiden', [[14, 5]]], ['thorncandles', [[11, 4], [18, 4], [11, 8], [18, 8]]], ['bloodbowl', [[12, 6], [17, 6]]]],
};
const WALLS: Record<RiteId, [PropKind, readonly [number, number][]][]> = {
  vat: [
    ['smelter', [[2, 2], [26, 2]]], ['toolrack', [[6, 2]]], ['workbench', [[22, 2]]], ['ingots', [[9, 2]]], ['crackedbell', [[19, 2]]],
    ['coalheap', [[2, 13]]], ['coalbarrow', [[26, 12]]], ['waterbutt', [[1, 11], [28, 4]]], ['chainhook', [[12, 2], [17, 2]]], ['floorhook', [[24, 5]]], ['brokenmould', [[8, 12], [22, 11]]], ['coals', [[4, 13], [24, 13]]], ['looseingots', [[10, 4]]], ['coldslag', [[5, 5], [18, 12]]], ['swarf', [[21, 4], [10, 9]]],
  ],
  penance: [['handbanner', [[7, 2], [10, 2], [19, 2], [22, 2]]], ['irons', [[5, 11], [22, 4], [7, 5]]], ['kneeler', [[9, 11], [20, 11]]], ['thorncandles', [[2, 3], [27, 3], [2, 12], [27, 12]]]],
};
/** What those who came before have left behind in the room of penance. */
const LEFT: { along: PropKind[]; litter: PropKind[] } = { along: ['tombstone', 'webbed', 'broken', 'urns'], litter: ['bones', 'skulls', 'chains', 'chains', 'stubs', 'gnawed'] };
const TABLE_ROW = 10;

/** Turns a dead end into one of these rooms. */
export function buildRite(rng: Rng, room: Room, kind: RiteId): void {
  const down = room.doors.n === undefined ? 0 : 1;
  const props: PropSpot[] = [...CENTRE[kind].flatMap(([prop, spots]) => spots.map(([c, r]) => ({ kind: prop, c, r: r + down }))), ...WALLS[kind].flatMap(([prop, spots]) => spots.map(([c, r]) => ({ kind: prop, c, r })))];
  Object.assign(room, { kind, cleared: true, theme: kind === 'vat' ? 'foundry' : 'shrine', mood: kind === 'vat' ? 'calm' : 'still', props });
  if (kind === 'vat') return;
  const tiles = occupied(props);
  lineWalls(rng, props, tiles, LEFT.along, 3);
  strew(rng, props, tiles, rng.shuffle([...LEFT.litter]).slice(0, 5), (c, r) => Math.abs(c - 14.5) > 5 && r > 3);
}

/** Tables where the things from the vat will lie. */
export function placeTables(room: Room, count: number): void {
  for (const c of STANDS[count]) room.props.push({ kind: 'vattable', c, r: TABLE_ROW });
}

/** Lays on the tables what has come out of the vat; the hero may take one of them. */
export function castAgain(room: Room, ids: readonly ArtifactId[]): void {
  room.props.filter((p) => p.kind === 'vattable').forEach((table, i) => { if (ids[i]) room.pickups.push({ kind: 'artifact', id: ids[i], offer: true, ...onStand(table) }); });
}
