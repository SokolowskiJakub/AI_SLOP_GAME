import { GAINS, LOOSE_ART, type Loose } from '../data/loot';
import { isItem, type PickupSpot, type Room } from './dungeon';

/** Map glyph; the drawings are in MAP_GLYPHS in art/sprites.ts. */
export type MapMark = 'start' | 'final' | 'stairs' | 'armory' | 'artifact' | 'spell' | 'chest' | 'strongbox' | 'heart' | 'armor' | 'key' | 'bomb' | 'coin';

/** A thing left in a room: a glyph on the small map and a drawing on the large one. */
export interface Left { mark: MapMark; icon: string }

export interface MapCell {
  room: Room;
  here: boolean;
  /** Room kind; the reward is known once its door has been seen and disappears after clearing. */
  mark: MapMark | null;
  left: Left[];
}

const looseMark = (kind: Loose): MapMark => {
  const { heal, armor, keys, bombs } = GAINS[kind];
  return heal ? 'heart' : armor ? 'armor' : keys ? 'key' : bombs ? 'bomb' : 'coin';
};
const leftover = (s: PickupSpot): Left => (isItem(s) ? { mark: s.kind, icon: s.id } : { mark: looseMark(s.kind), icon: LOOSE_ART[s.kind] ?? s.kind });

function markOf(room: Room): MapMark | null {
  if (room.kind === 'start') return 'start';
  if (room.kind === 'armory') return 'armory';
  if (room.kind === 'final') return room.cleared ? 'stairs' : 'final';
  return room.cleared ? null : room.reward;
}

/** Rooms the player has already seen: visited ones and those behind their doors. */
export function mapCells(rooms: Room[], here: Room): MapCell[] {
  const known = new Set<number>();
  for (const r of rooms) if (r.visited) { known.add(r.id); Object.values(r.doors).forEach((id) => known.add(id)); }
  return rooms.filter((r) => known.has(r.id)).map((room) => {
    const left = room.visited ? room.pickups.map(leftover) : [];
    if (room.visited) for (const p of room.props) if ((p.kind === 'chest' || p.kind === 'strongbox') && !p.open) left.unshift({ mark: p.kind, icon: p.kind });
    return { room, here: room === here, mark: markOf(room), left };
  });
}
