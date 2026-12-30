import type { Rng } from '../core/rng';
import { PROPS, type PropKind } from '../data/props';
import { isGuest, type PropSpot, type Room } from './dungeon';
import { spouts } from './channels';
import { COLS, FLOOR, ROWS, TILE } from './grid';

/** These are as tall as the hero or taller: they stand only by the north wall, where they hide nobody. */
const HIGH: readonly PropKind[] = [
  'statue', 'broken', 'sunkangel', 'stonehand', 'shelf', 'rack', 'sunkshelf', 'bareshelf', 'wardrobe', 'oldclock', 'webbed', 'leanspears', 'leanshield', 'leanhammer', 'choppost', 'dummy',
  'toolrack', 'smelter', 'workbench', 'crackedbell', 'chainhook',
];
/** Columns with a torch on the north wall, and those in front of its door; rows in front of the side doors. */
const TORCHES = [5, 11, 18, 24], DOORWAY = { c: [12, 17], r: [5, 10] } as const;

/** A door in the north wall, or the crack where a hole may be blown. */
export const northWay = ({ doors, cracks }: Room): boolean => doors.n !== undefined || cracks.n !== undefined;

/** The cage of an arena by the north wall takes the place under the middle torch. */
const cageBelow = ({ props }: Room): boolean => props.some(({ kind, r }) => kind === 'prizecage' && r === FLOOR.r0 + 1);
/** Others that reach up to the torches when they stand by the north wall, although the hero can be seen behind them. */
const REACHING: readonly PropKind[] = [...HIGH, 'pillar', 'crystal', 'stalk', 'hive', 'stoneface', 'cocoon', 'brokenrack', 'armsheap', 'swords', 'sacks', 'fallen', 'deadwarrior', 'deadknight', 'deadgladiator', 'stuckhelm', 'stuckshield', 'stuckspear', 'stuckaxe', 'boneheap', 'warbanner', 'helmpole'];
/** How far a torch keeps from the sides of such a thing (drawings are wider than their tiles; the second one is for rooms with no better place), from the lions, from the middle of the door and from other torches, and how far it may move, step by step. */
const HANG = { thing: [10, 5], lion: 20, door: 42, torch: 40, step: 4, most: 60 };

/** The middles of the torches on the north wall. A torch right behind something high would seem to burn on its head, so it hangs beside it. */
export function torchSpots(room: Room): number[] {
  const spots = usualSpots(room);
  if (room.theme === 'grimoire' || (room.kind !== 'fight' && room.kind !== 'start' && room.kind !== 'arena')) return spots;
  const high = room.props.filter(({ kind, r }) => r === FLOOR.r0 && REACHING.includes(kind)).map(({ kind, c }) => ({ x: (c + PROPS[kind].w / 2) * TILE, half: (PROPS[kind].w * TILE) / 2 }));
  const lions = spouts(room.channels), middle = (COLS * TILE) / 2, door = northWay(room), clear = (x: number, space: number) => high.every((h) => Math.abs(h.x - x) >= h.half + space);
  spots.forEach((from, i) => {
    if (clear(from, HANG.thing[0])) return;
    const fits = (x: number, space: number) => x > (FLOOR.c0 + 1) * TILE && x < FLOOR.c1 * TILE && clear(x, space) && lions.every((l) => Math.abs(l - x) >= HANG.lion) && (!door || Math.abs(x - middle) >= HANG.door) && spots.every((other, j) => j === i || Math.abs(other - x) >= HANG.torch);
    // To the nearest free place, of two equally near to the one closer to the middle of the room
    for (const space of HANG.thing) for (let by = 0; by <= HANG.most; by += HANG.step) {
      const to = (from < middle ? [from + by, from - by] : [from - by, from + by]).find((x) => fits(x, space));
      if (to !== undefined) { spots[i] = to; return; }
    }
  });
  return spots;
}

/** Where torches hang when nothing stands in front of them. */
const usualSpots = (room: Room): number[] =>
  // Nobody has lit a torch in a hidden room for ages; the Witch, the Cleric and the penitents have lights of their own.
  room.kind === 'secret' || room.kind === 'penance' || isGuest(room.kind) ? [] :
  // Bookcases cover the wall of the Grimoire; candelabra stand between them.
  room.theme === 'grimoire' ? (northWay(room) ? [] : [216, 264]) : room.kind === 'final' ? [104, 184, 296, 376] : room.kind === 'shop' ? [88, 392] : room.kind === 'armory' || room.kind === 'vat' ? [88, 136, 344, 392] : northWay(room) || cageBelow(room) ? [88, 190, 290, 392] : [88, 240, 392];

/** Every tile next to a wall. */
const EDGE: readonly (readonly [number, number])[] = [
  ...Array.from({ length: FLOOR.c1 - FLOOR.c0 + 1 }, (_, i) => [[FLOOR.c0 + i, FLOOR.r0], [FLOOR.c0 + i, FLOOR.r1]] as const).flat(),
  ...Array.from({ length: FLOOR.r1 - FLOOR.r0 - 1 }, (_, i) => [[FLOOR.c0, FLOOR.r0 + 1 + i], [FLOOR.c1, FLOOR.r0 + 1 + i]] as const).flat(),
];
const between = (v: number, [a, b]: readonly [number, number]): boolean => v >= a && v <= b;

/** What stands on every tile of a room: 1 something to walk over, 2 something in the way. closed: tiles taken by something that is not furniture. */
export function occupied(props: readonly PropSpot[], closed: readonly (readonly [number, number])[] = []): Uint8Array {
  const tiles = new Uint8Array(COLS * ROWS);
  for (const [c, r] of closed) tiles[r * COLS + c] = 2;
  for (const { kind, c, r } of props) tiles.fill(PROPS[kind].solid ? 2 : 1, r * COLS + c, r * COLS + c + PROPS[kind].w);
  return tiles;
}

/** Lays small things on free tiles for which fits is true, not too close to one another. */
export function strew(rng: Rng, props: PropSpot[], tiles: Uint8Array, things: readonly PropKind[], fits: (c: number, r: number) => boolean): void {
  const spots: [number, number][] = [], taken: [number, number][] = [], left = [...things];
  for (let r = FLOOR.r0; r <= FLOOR.r1; r++) for (let c = FLOOR.c0; c <= FLOOR.c1; c++) if (!tiles[r * COLS + c] && fits(c, r)) spots.push([c, r]);
  for (const [c, r] of rng.shuffle(spots)) {
    if (!left.length) return;
    if (taken.some(([c1, r1]) => Math.abs(c1 - c) < 3 && Math.abs(r1 - r) < 2)) continue;
    taken.push([c, r]);
    props.push({ kind: left.pop()!, c, r });
  }
}
/** Whether nothing solid stands next to this tile, so a bigger thing lying there does not cover it. */
export const roomy = (tiles: Uint8Array, c: number, r: number): boolean => [-1, 0, 1].every((dr) => [-1, 0, 1].every((dc) => tiles[(r + dr) * COLS + c + dc] !== 2));
/** How many tiles away the nearest wall is. */
export const toWall = (c: number, r: number): number => Math.min(c - FLOOR.c0, FLOOR.c1 - c, r - FLOOR.r0, FLOOR.r1 - r);

/** Stands things by the walls, away from the doors. The floor around each of them is free, so none of them can close a way. torches: whether any hang on the wall. */
export function lineWalls(rng: Rng, props: PropSpot[], tiles: Uint8Array, kinds: readonly PropKind[], count: number, torches = true): void {
  const fits = (kind: PropKind, c: number, r: number): boolean => {
    const { w } = PROPS[kind], high = HIGH.includes(kind), north = r === FLOOR.r0, across = north || r === FLOOR.r1;
    if (c + w - 1 > FLOOR.c1 || (high && !north) || (kind === 'fence' && !across)) return false;
    for (let x = c; x < c + w; x++) if (tiles[r * COLS + x] || (across ? between(x, DOORWAY.c) : between(r, DOORWAY.r)) || (high && torches && TORCHES.includes(x))) return false;
    for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + w; x++) if (tiles[y * COLS + x] === 2) return false;
    return true;
  };
  const edge = rng.shuffle([...EDGE]);
  for (const kind of rng.shuffle([...kinds]).slice(0, count)) {
    const spot = edge.find(([c, r]) => fits(kind, c, r));
    if (!spot) continue;
    const [c, r] = spot;
    props.push({ kind, c, r });
    tiles.fill(PROPS[kind].solid ? 2 : 1, r * COLS + c, r * COLS + c + PROPS[kind].w);
  }
}
