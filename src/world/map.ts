import { GAINS, LOOSE_ART, type Loose } from '../data/loot';
import { isChest } from '../data/props';
import { isItem, type PickupSpot, type Room, type RoomKind } from './dungeon';

/** Map glyph; the drawings are in MAP_GLYPHS in art/sprites.ts. */
export type MapMark = 'start' | 'final' | 'stairs' | 'armory' | 'shop' | 'arena' | 'vat' | 'penance' | 'witch' | 'cleric' | 'lock' | 'secret' | 'treasure' | 'artifact' | 'spell' | 'chest' | 'strongbox' | 'heart' | 'armor' | 'key' | 'bomb' | 'coin';

/** How a room is drawn: every special one has a colour and a frame of its own; see ui/mapArt.ts. */
export type MapLook = 'plain' | 'grimoire' | Exclude<RoomKind, 'fight'>;

/** A thing left in a room: a glyph on the small map and a drawing on the large one. */
export interface Left { mark: MapMark; icon: string }

export interface MapCell {
  room: Room;
  /** Only its outline is known, from the Map: neither what it is nor whether it is locked. */
  outline: boolean;
  here: boolean;
  /** Room kind; the reward is known once its door has been seen and disappears after clearing. */
  mark: MapMark | null;
  /** Gives away no more than the mark does, but stays after the reward has been taken. */
  look: MapLook;
  /** Its door still needs a key, or will never open again. */
  locked: boolean;
  left: Left[];
}

const looseMark = (kind: Loose): MapMark => {
  const { heal, armor, keys, bombs, charge } = GAINS[kind];
  return charge ? 'spell' : heal ? 'heart' : armor ? 'armor' : keys ? 'key' : bombs ? 'bomb' : 'coin';
};
const leftover = (s: PickupSpot): Left => (isItem(s) ? { mark: s.kind, icon: s.id } : { mark: looseMark(s.kind), icon: LOOSE_ART[s.kind] ?? s.kind });

const lookOf = (room: Room): MapLook => (room.kind !== 'fight' ? room.kind : room.reward === 'spell' ? 'grimoire' : 'plain');

function markOf(room: Room): MapMark | null {
  if (room.treasure && !room.treasure.dug) return 'treasure';
  if (room.kind === 'start') return 'start';
  if (room.kind === 'final') return room.cleared ? 'stairs' : 'final';
  if (room.kind !== 'fight') return room.kind;
  return room.cleared ? null : room.reward;
}

/**
 * Rooms the player has already seen: visited ones and those behind their doors, the one from the Bloody Note and the one with the treasure.
 * all: whether the hero has the Map, which adds the outlines of the rest, apart from the hidden room.
 * told: the Scribe reads the Map to the end and knows what the special rooms are.
 * short: the curse of the Short Context Window: only this room and its neighbours are remembered.
 */
export function mapCells(rooms: Room[], here: Room, all = false, short = false, told = false): MapCell[] {
  const known = new Set<number>(), shut = rooms.flatMap((r) => (r.shut ? [r.doors[r.shut]] : []));
  for (const r of rooms) if (r.visited && (!short || r === here)) { known.add(r.id); Object.values(r.doors).forEach((id) => known.add(id)); }
  return rooms.filter((r) => known.has(r.id) || r.noted || r.treasure || (all && r.kind !== 'secret')).map((room) => {
    // Goods for sale and the prize of the arena are not lying around: the sign of the room is enough
    const outline = !known.has(room.id) && !room.noted && !room.treasure && !(told && all && (room.kind !== 'fight' || room.reward === 'spell')), left = room.visited && !outline ? room.pickups.filter((p) => !p.price && !p.cost && !p.caged).map(leftover) : [];
    if (room.visited && !outline) for (const p of room.props) if (isChest(p.kind) && !p.open && !p.gone) { const kind = p.kind === 'strongbox' ? p.kind : 'chest'; left.unshift({ mark: kind, icon: kind }); }
    return { room, outline, here: room === here, mark: outline ? null : markOf(room), look: outline || (!known.has(room.id) && markOf(room) === 'treasure') ? 'plain' : lookOf(room), locked: (room.locked || shut.includes(room.id)) && !outline, left };
  });
}
