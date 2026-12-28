import { GAINS, LOOSE_ART, type Loose } from '../data/loot';
import { isChest } from '../data/props';
import { isItem, type PickupSpot, type Room } from './dungeon';

/** Map glyph; the drawings are in MAP_GLYPHS in art/sprites.ts. */
export type MapMark = 'start' | 'final' | 'stairs' | 'armory' | 'shop' | 'lock' | 'secret' | 'artifact' | 'spell' | 'chest' | 'strongbox' | 'heart' | 'armor' | 'key' | 'bomb' | 'coin';

/** A thing left in a room: a glyph on the small map and a drawing on the large one. */
export interface Left { mark: MapMark; icon: string }

export interface MapCell {
  room: Room;
  /** Only its outline is known, from the Map: neither what it is nor whether it is locked. */
  outline: boolean;
  here: boolean;
  /** Room kind; the reward is known once its door has been seen and disappears after clearing. */
  mark: MapMark | null;
  /** Its door still needs a key. */
  locked: boolean;
  left: Left[];
}

const looseMark = (kind: Loose): MapMark => {
  const { heal, armor, keys, bombs, charge } = GAINS[kind];
  return charge ? 'spell' : heal ? 'heart' : armor ? 'armor' : keys ? 'key' : bombs ? 'bomb' : 'coin';
};
const leftover = (s: PickupSpot): Left => (isItem(s) ? { mark: s.kind, icon: s.id } : { mark: looseMark(s.kind), icon: LOOSE_ART[s.kind] ?? s.kind });

function markOf(room: Room): MapMark | null {
  if (room.kind === 'start') return 'start';
  if (room.kind === 'armory' || room.kind === 'shop' || room.kind === 'secret') return room.kind;
  if (room.kind === 'final') return room.cleared ? 'stairs' : 'final';
  return room.cleared ? null : room.reward;
}

/**
 * Rooms the player has already seen: visited ones and those behind their doors, and the one from the Bloody Note.
 * all: whether the hero has the Map, which adds the outlines of the rest, apart from the hidden room.
 */
export function mapCells(rooms: Room[], here: Room, all = false): MapCell[] {
  const known = new Set<number>();
  for (const r of rooms) if (r.visited) { known.add(r.id); Object.values(r.doors).forEach((id) => known.add(id)); }
  return rooms.filter((r) => known.has(r.id) || r.noted || (all && r.kind !== 'secret')).map((room) => {
    // Goods in the shop are not lying around: the sign of the shop is enough
    const left = room.visited ? room.pickups.filter((p) => !p.price).map(leftover) : [];
    if (room.visited) for (const p of room.props) if (isChest(p.kind) && !p.open && !p.gone) { const kind = p.kind === 'strongbox' ? p.kind : 'chest'; left.unshift({ mark: kind, icon: kind }); }
    const outline = !known.has(room.id) && !room.noted;
    return { room, outline, here: room === here, mark: outline ? null : markOf(room), locked: room.locked && !outline, left };
  });
}
