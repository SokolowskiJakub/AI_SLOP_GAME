import { LOOSE_ART } from '../data/loot';
import { isItem, type PickupSpot, type Room } from './dungeon';

/** Znak na mapie; rysunki są w art/sprites.ts w MAP_GLYPHS. */
export type MapMark = 'start' | 'final' | 'stairs' | 'artifact' | 'spell' | 'weapon' | 'chest' | 'strongbox' | 'heart' | 'armor' | 'key' | 'bomb';

/** Rzecz zostawiona w komnacie: znak na małej mapie i rysunek na dużej. */
export interface Left { mark: MapMark; icon: string }

export interface MapCell {
  room: Room;
  here: boolean;
  /** Rodzaj komnaty; nagroda jest znana, gdy widać do niej drzwi, i znika po oczyszczeniu. */
  mark: MapMark | null;
  left: Left[];
}

const LOOSE_MARK = { heart: 'heart', halfHeart: 'heart', armor: 'armor', halfArmor: 'armor', key: 'key', bomb: 'bomb' } as const;
const leftover = (s: PickupSpot): Left => (isItem(s) ? { mark: s.kind, icon: s.id } : { mark: LOOSE_MARK[s.kind], icon: LOOSE_ART[s.kind] ?? s.kind });

function markOf(room: Room): MapMark | null {
  if (room.kind === 'start') return 'start';
  if (room.kind === 'final') return room.cleared ? 'stairs' : 'final';
  return room.cleared ? null : room.reward;
}

/** Komnaty, które gracz już widział: odwiedzone i te za ich drzwiami. */
export function mapCells(rooms: Room[], here: Room): MapCell[] {
  const known = new Set<number>();
  for (const r of rooms) if (r.visited) { known.add(r.id); Object.values(r.doors).forEach((id) => known.add(id)); }
  return rooms.filter((r) => known.has(r.id)).map((room) => {
    const left = room.visited ? room.pickups.map(leftover) : [];
    if (room.visited) for (const p of room.props) if ((p.kind === 'chest' || p.kind === 'strongbox') && !p.open) left.unshift({ mark: p.kind, icon: p.kind });
    return { room, here: room === here, mark: markOf(room), left };
  });
}
