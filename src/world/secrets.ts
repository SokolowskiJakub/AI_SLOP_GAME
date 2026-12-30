import type { Rng } from '../core/rng';
import type { PropKind } from '../data/props';
import { SLEEPERS, type SecretId } from '../data/secrets';
import { FLOORS } from '../data/floors';
import { FLOOR, TILE } from './grid';
import type { PickupSpot, PropSpot, Room } from './dungeon';
import { lineWalls, occupied, strew, toWall } from './lining';

type Spots = [PropKind, readonly [number, number][]][];
const PILLARS: Spots[number] = ['pillar', [[8, 4], [21, 4], [8, 10], [21, 10]]];

/** Furniture of the hidden rooms. What stands right under the north wall moves aside when that wall is cracked. */
const LAYOUTS: Record<SecretId, Spots> = {
  treasury: [['chest', [[14, 5]]], ['hoard', [[10, 5], [17, 5], [6, 8], [21, 9], [11, 10]]], ['candles', [[9, 4], [20, 4], [16, 9]]]],
  remains: [['predecessor', [[13, 2]]], ['candles', [[11, 3], [18, 3]]], ['skulls', [[9, 5]]], ['bones', [[19, 6], [12, 9]]]],
  altar: [['bloodaltar', [[13, 5]]], PILLARS, ['skulls', [[11, 7], [18, 7]]], ['bones', [[7, 7], [22, 8]]]],
  shrine: [['wayshrine', [[14, 5]]], PILLARS, ['candles', [[12, 6], [17, 6], [13, 8], [16, 8]]]],
  empty: [['web', [[2, 3], [26, 3]]], ['bones', [[12, 7], [18, 10]]]],
  chests: [PILLARS, ['candles', [[5, 7], [24, 8]]]],
  jars: [['candles', [[2, 4], [27, 11]]]],
  grotto: [['geode', [[6, 4], [21, 4], [14, 3], [7, 10], [20, 11]]], ['shards', [[10, 6], [18, 5], [12, 11], [24, 8], [4, 7]]]],
  sapper: [['keg', [[4, 3], [5, 3], [9, 4], [20, 4], [24, 3], [25, 3], [6, 7], [23, 7], [11, 6], [18, 6], [4, 11], [9, 11], [20, 11], [25, 11]]], ['crate', [[3, 3], [26, 3], [3, 11], [26, 11]]]],
  maproom: [['maptable', [[13, 6]]], ['scrolls', [[7, 2], [21, 2]]], ['shelf', [[4, 2], [24, 2]]], ['globe', [[11, 7]]], ['candelabra', [[17, 6]]], ['pages', [[12, 9], [19, 8]]]],
  mimic: [['oddchest', [[8, 7], [14, 7], [20, 7]]], PILLARS, ['bones', [[11, 9], [22, 6]]]],
  lair: [['ribcage', [[4, 4]]], ['gnawed', [[24, 5], [9, 11]]], ['skulls', [[21, 11]]], ['ribs', [[6, 9]]], ['bones', [[13, 4], [24, 10]]]],
  gambler: [['gambler', [[14, 5]]], ['oldcarpet', [[14, 6]]], ['candelabra', [[12, 4], [17, 4]]], ['barrel', [[3, 3], [4, 3], [26, 11]]], ['bones', [[11, 8]]]],
  mirror: [['lookingglass', [[14, 4]]], ['oldcarpet', [[14, 6]]], ['candelabra', [[12, 4], [17, 4]]], ['shards', [[9, 9], [20, 9]]]],
  smithy: [['forge', [[8, 3]]], ['greatanvil', [[14, 6]]], ['rack', [[18, 2]]], ['swords', [[21, 3], [7, 10]]], ['crate', [[22, 10], [23, 10]]], ['brazier', [[12, 4], [17, 4]]]],
  book: [['lectern', [[14, 6]]], ['oldcarpet', [[14, 7]]], ['candelabra', [[12, 6], [17, 6]]], ['bookpile', [[8, 4], [21, 5], [9, 10]]], ['books', [[20, 10], [7, 5]]], ['pages', [[13, 9], [18, 8]]]],
  prisoner: [['prisoner', [[14, 2]]], ['chains', [[10, 3], [19, 3]]], ['skulls', [[8, 5]]], ['bones', [[20, 7], [12, 10]]], ['candles', [[12, 3], [17, 3]]]],
  generator: [['obelisk', [[13, 6]]], ['candles', [[9, 5], [20, 5], [9, 10], [20, 10]]], ['openbook', [[12, 9], [18, 9]]]],
};

/** What years without visitors have left in the hidden rooms: bigger things by the walls and small ones on the floor. Repeating a name raises its chance. */
interface Leftovers { along: PropKind[]; litter: PropKind[] }
const TOMB: Leftovers = { along: ['sarcophagus', 'urns', 'urns', 'tombstone', 'broken', 'broken', 'webbed', 'webbed'], litter: ['web', 'web', 'skulls', 'bones', 'ribs', 'stubs', 'potsherds', 'sandheap', 'fallenbeams'] };
const STUDY: Leftovers = { along: ['sunkshelf', 'sunkshelf', 'bareshelf', 'fallenshelf', 'oldclock', 'brokentable', 'brokenchair', 'coveredchair'], litter: ['web', 'web', 'pages', 'pages', 'openbook', 'stubs', 'sandheap', 'fallenbeams'] };
const STORE: Leftovers = { along: ['bareshelf', 'sunkshelf', 'wardrobe', 'sacks', 'sacks', 'coveredchair', 'brokentable', 'brokenchair', 'crate'], litter: ['web', 'web', 'potsherds', 'potsherds', 'oldboot', 'stubs', 'fallenbeams', 'puddle', 'sandheap'] };
const CELL: Leftovers = { along: ['webbed', 'webbed', 'broken', 'sacks', 'brokenchair'], litter: ['web', 'web', 'chains', 'chains', 'bones', 'gnawed', 'oldboot', 'skulls', 'puddle'] };
const LEFT_IN: Record<SecretId, Leftovers> = {
  treasury: TOMB, remains: TOMB, altar: TOMB, shrine: TOMB, mimic: TOMB,
  maproom: STUDY, book: STUDY, generator: STUDY, mirror: STUDY,
  empty: STORE, chests: STORE, gambler: STORE, sapper: STORE, smithy: STORE, jars: STORE,
  prisoner: CELL, lair: CELL, grotto: { along: ['webbed', 'broken', 'broken'], litter: ['web', 'shards', 'shards', 'bones', 'mushrooms', 'mushrooms', 'puddle', 'puddle'] },
};
/** How many of them there are, and how many more come from the floor itself. */
const ALONG: [number, number] = [5, 7], LITTER: [number, number] = [9, 13], OF_FLOOR = { along: 2, litter: 3 };
/** Small things lie at most this many tiles from a wall, so what matters in the room stays easy to see. */
const NEAR_WALL = 3;

/** Fills the edges of a hidden room with what nobody has cleaned up for a hundred years. */
function leaveBehind(rng: Rng, room: Room, id: SecretId, floor: number): void {
  const { props } = room, { along, litter } = LEFT_IN[id], own = FLOORS[floor];
  const tiles = occupied(props, room.pickups.map(({ x, y }) => [Math.floor(x / TILE), Math.floor(y / TILE)] as const));
  lineWalls(rng, props, tiles, [...rng.shuffle([...along]).slice(0, rng.int(...ALONG)), ...rng.shuffle([...own.along]).slice(0, OF_FLOOR.along)], ALONG[1] + OF_FLOOR.along, false);
  const things = [...Array.from({ length: rng.int(...LITTER) }, () => rng.pick(litter)), ...Array.from({ length: OF_FLOOR.litter }, () => rng.pick(own.litter))];
  strew(rng, props, tiles, things, (c, r) => toWall(c, r) <= NEAR_WALL);
}

/** Rows right under the north wall, and how many columns to the left the things there move. */
const UNDER_WALL = 3, ASIDE = 6;
/** Rooms with something big in the way of whoever comes in from the north. */
const IN_THE_WAY: readonly SecretId[] = ['remains', 'prisoner', 'grotto'];

/** The thing that the hero uses with F in some of the rooms. */
export const HEART_OF: Partial<Record<SecretId, PropKind>> = {
  remains: 'predecessor', altar: 'bloodaltar', shrine: 'wayshrine', gambler: 'gambler', mirror: 'lookingglass', smithy: 'greatanvil', prisoner: 'prisoner', generator: 'obelisk',
};

const FOUND: PickupSpot[] = [
  { kind: 'coinPile', x: 240, y: 120 }, { kind: 'gold', x: 196, y: 128 }, { kind: 'gold', x: 286, y: 126 }, { kind: 'silver', x: 218, y: 140 }, { kind: 'silver', x: 264, y: 142 },
  { kind: 'key', x: 160, y: 136 }, { kind: 'bomb', x: 322, y: 138 },
];
const BOMBS: PickupSpot[] = [
  { kind: 'twoBombs', x: 224, y: 126 }, { kind: 'twoBombs', x: 258, y: 126 }, { kind: 'bomb', x: 240, y: 146 }, { kind: 'bomb', x: 168, y: 132 },
];

/** Fills a hidden room. What depends on the hero, such as artifacts, is added when they walk in. */
export function furnishSecret(rng: Rng, room: Room, id: SecretId, floor: number): void {
  const aside = room.cracks.n !== undefined && IN_THE_WAY.includes(id) ? ASIDE : 0;
  const props: PropSpot[] = LAYOUTS[id].flatMap(([kind, spots]) => spots.map(([c, r]) => ({ kind, c: r <= UNDER_WALL ? c - aside : c, r })));
  room.pickups = (id === 'treasury' ? FOUND : id === 'sapper' ? BOMBS : []).map((spot) => ({ ...spot }));
  if (id === 'empty') for (const [c, r] of [[6, 4], [11, 3], [18, 4], [23, 5], [8, 9], [20, 10]]) props.push({ kind: 'chest', c, r, open: true });
  if (id === 'chests') {
    const count = rng.int(1, 5);
    for (let i = 0; i < count; i++) props.push({ kind: 'chest', c: Math.round(14 + (i - (count - 1) / 2) * 3), r: 6 + (i % 2) });
  }
  if (id === 'mimic') rng.pick(props.filter((p) => p.kind === 'oddchest')).holds = 'mimic';
  if (id === 'jars') {
    const jars: PropSpot[] = [];
    for (const r of [3, 4, 5, 10, 11, 12]) for (let c = 4; c <= 25; c++) if (Math.abs(c - 14.5) > 1.5 && rng.chance(0.42)) jars.push({ kind: rng.pick(['jar', 'jar', 'jar', 'barrel', 'crate']), c, r });
    const [alive, rich, ...others] = rng.shuffle([...jars]);
    alive.holds = 'foe';
    rich.holds = 'gold';
    for (const jar of others.slice(0, 5)) jar.holds = 'silver';
    props.push(...jars);
  }
  if (id === 'lair') {
    const count = SLEEPERS[floor] ?? SLEEPERS[SLEEPERS.length - 1], turn = rng.range(0, 6.28);
    room.sleepers = Array.from({ length: count }, (_, i) => {
      const a = turn + (i / count) * Math.PI * 2;
      return { x: Math.round(240 + Math.cos(a) * 78), y: Math.round(132 + Math.sin(a) * 50) };
    });
  }
  room.props = props;
  // A few cracks of time in the corners
  for (const [c, r] of [[FLOOR.c0, FLOOR.r0], [FLOOR.c1, FLOOR.r0], [FLOOR.c0, FLOOR.r1], [FLOOR.c1, FLOOR.r1]]) if (rng.chance(0.6)) props.push({ kind: 'rubble', c, r });
  leaveBehind(rng, room, id, floor);
}
