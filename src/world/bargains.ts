import type { ArtifactId } from '../data/artifacts';
import { TARIFFS, type GiftId, type GuestId } from '../data/bargains';
import type { CurseId } from '../data/curses';
import type { PropKind } from '../data/props';
import type { Rng } from '../core/rng';
import { crackWalls, isFree, newRoom, onStand, STANDS, type Cost, type Room } from './dungeon';
import { DIRS, type Dir } from './grid';

/**
 * Furniture of the two rooms next to an arena. Both are laid out like the shop: whoever lives there faces the viewer, the stands are in a row
 * below, and the way in may be on any side, so the places in front of all four doors stay free. Whatever stands in the middle moves one row down
 * when the hero comes in from above.
 */
const LAYOUTS: Record<GuestId, [PropKind, readonly [number, number][]][]> = {
  witch: [
    ['witch', [[14, 4]]], ['elixirs', [[4, 2], [23, 2]]], ['alembic', [[7, 2]]], ['herbs', [[19, 2]]], ['cat', [[18, 4]]], ['spiltpot', [[9, 6]]],
    ['ratcage', [[2, 3], [25, 4]]], ['frogjar', [[27, 3], [10, 2]]], ['skullcandle', [[11, 4], [20, 6], [3, 11], [26, 11], [9, 12], [20, 12]]],
  ],
  cleric: [
    ['holyaltar', [[13, 3]]], ['cleric', [[14, 5]]], ['votives', [[9, 4], [18, 4], [3, 2], [24, 2]]], ['font', [[7, 6], [22, 6]]],
    ['kneeler', [[11, 6], [18, 6], [4, 5], [25, 5]]], ['candles', [[3, 12], [26, 12], [10, 12], [19, 12]]],
  ],
};
const STAND: Record<GuestId, 'rootstand' | 'marblestand'> = { witch: 'rootstand', cleric: 'marblestand' }, STAND_ROW = 10;

/** Puts a new room next to an arena, preferably above it, and tells on which side; null when every side is taken. */
export function addGuest(rooms: Room[], arena: Room, kind: GuestId): Dir | null {
  const dir = (['n', 'e', 'w', 's'] as const).find((d) => arena.doors[d] === undefined && isFree(rooms, arena.gx + DIRS[d].dx, arena.gy + DIRS[d].dy));
  if (!dir) return null;
  const centre = (prop: PropKind) => prop === 'witch' || prop === 'holyaltar' || prop === 'cleric';
  const room = newRoom(rooms.length, arena.gx + DIRS[dir].dx, arena.gy + DIRS[dir].dy, arena.depth + 1, arena.seed + 1 + Object.keys(arena.guests ?? {}).length);
  rooms.push(room);
  crackWalls(rooms);
  const down = dir === 's' || room.cracks.n !== undefined ? 1 : 0;
  Object.assign(room, { kind, theme: 'shrine', mood: 'still', cleared: true, props: LAYOUTS[kind].flatMap(([prop, spots]) => spots.map(([c, r]) => ({ kind: prop, c, r: r + (centre(prop) ? down : 0) }))) });
  room.doors[DIRS[dir].opposite] = arena.id;
  arena.doors[dir] = room.id;
  arena.guests = { ...arena.guests, [dir]: kind };
  return dir;
}

/** The hero has walked into one of two rooms: the gate of the other one closes, and so does every hole that leads there. Tells whose it was. */
export function shutOther(rooms: Room[], room: Room): GuestId | null {
  const arena = rooms.find((r) => r.guests), dir = (Object.keys(arena?.guests ?? {}) as Dir[]).find((d) => arena!.doors[d] !== room.id);
  if (!arena || !dir) return null;
  const other = rooms[arena.doors[dir]!];
  arena.shut = dir;
  for (const [d, { opposite }] of Object.entries(DIRS) as [Dir, (typeof DIRS)[Dir]][]) {
    const next = rooms[other.cracks[d] ?? other.doors[d] ?? -1];
    if (!next || next === arena) continue;
    for (const [here, side] of [[other, d], [next, opposite]] as const) { delete here.cracks[side]; delete here.doors[side]; }
  }
  return arena.guests![dir]!;
}

/** Lays the things on their stands. The Witch wants something for each of them; the Cleric gives away one. free: curses that the hero does not have. */
export function stockGuest(rng: Rng, room: Room, kind: GuestId, ids: readonly ArtifactId[], free: readonly CurseId[]): void {
  const curses = rng.shuffle([...free]), costOf = (id: ArtifactId): Cost => {
    const tariff = TARIFFS[id as Extract<GiftId, keyof typeof TARIFFS>], curse = tariff === 'curse' ? curses.pop() : undefined;
    return curse ? { curse } : { hearts: tariff === 'curse' ? 1 : tariff.hearts };
  };
  STANDS[ids.length]?.forEach((c, i) => {
    const stand = { kind: STAND[kind], c, r: STAND_ROW };
    room.props.push(stand);
    room.pickups.push({ kind: 'artifact', id: ids[i], offer: kind === 'cleric', ...(kind === 'witch' ? { cost: costOf(ids[i]) } : {}), ...onStand(stand) });
  });
}
