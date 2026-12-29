import { Rng } from '../core/rng';
import { ENEMIES, LONGEST, WAVE_BUDGET, waveBudget, waveChances, type EnemyKind } from '../data/balance';
import type { ArtifactId } from '../data/artifacts';
import type { GuestId } from '../data/bargains';
import type { CurseId } from '../data/curses';
import type { BossId } from '../data/bosses';
import { FLOORS } from '../data/floors';
import { RICH_POOL, type Loose } from '../data/loot';
import { PROPS, THEMES, type Mood, type PropKind, type ThemeId } from '../data/props';
import { SECRET_IDS } from '../data/secrets';
import type { SpellId } from '../data/spells';
import { COLS, DIRS, FLOOR, ROOM_W, ROWS, TILE, type Dir } from './grid';
import { furnishSecret } from './secrets';
import { SHOP } from './shop';
import { expand, FLOOR_PLANS, flipX, flipY, GRIMOIRE_PLANS, OWN_PLANS, type RoomPlan } from './rooms';

/**
 * The armory and the shop are peaceful: no enemies, only things to choose from or to buy. The secret one hides behind a cracked wall.
 * The Witch and the Cleric have rooms next to an arena, which are not there until its boss falls.
 */
export type RoomKind = 'start' | 'fight' | 'armory' | 'shop' | 'secret' | 'final' | GuestId;
export type Decal = { x: number; y: number; kind: 'blood' | 'bone' | 'ichor' | 'scorch'; seed: number };
/** Kind of reward for clearing a room; there are always a few items to choose from. */
export type Reward = 'artifact' | 'spell';
export type ItemId = ArtifactId | SpellId;
/** A thing standing in a room; c, r is its left tile. */
export interface PropSpot {
  kind: PropKind;
  c: number;
  r: number;
  /** Broken. */
  gone?: boolean;
  /** An opened chest, or a thing in a hidden room that has been used. */
  open?: boolean;
  /** Its light has gone out. */
  dark?: boolean;
  /** An iron chest opened with a bomb, and the artifact that burned in it. */
  blown?: boolean;
  lost?: ArtifactId;
  /** What falls or jumps out of it, if that has been decided beforehand. */
  holds?: Loose | 'foe' | 'mimic';
}
interface Lying {
  x: number;
  y: number;
  /** Lies this high on a pedestal, a lectern or a cushion. */
  lift?: number;
  /** For sale: it has to be paid for with this many coins. */
  price?: number;
  /** What the Witch wants for it: this many hearts for ever, or a curse. */
  cost?: Cost;
}
export type Cost = { hearts: number; curse?: undefined } | { curse: CurseId; hearts?: undefined };
export type PickupSpot =
  | Lying & { kind: Loose }
  /** offer: taking one item removes the others from the same offer. */
  | Lying & { kind: Reward; id: ItemId; offer: boolean; /** Charges of a dropped spell. */ charge?: number };

export type ItemSpot = Extract<PickupSpot, { id: ItemId }>;
export const isItem = (spot: PickupSpot): spot is ItemSpot => 'id' in spot;

export interface Room {
  id: number;
  gx: number;
  gy: number;
  kind: RoomKind;
  depth: number;
  seed: number;
  doors: Partial<Record<Dir, number>>;
  /** This door leads to the boss arena. */
  bossDoor?: Dir;
  /** The gate that has opened in an arena, and who waits behind it. */
  guest?: { dir: Dir; kind: GuestId };
  theme: ThemeId;
  /** Name of the plan from rooms.ts. */
  plan: string;
  mood: Mood;
  props: PropSpot[];
  /** Tiles without a floor, as [column, row]. */
  pits: [number, number][];
  waves: EnemyKind[][];
  visited: boolean;
  cleared: boolean;
  /** Traces of fighting and items on the floor stay after leaving the room. */
  decals: Decal[];
  pickups: PickupSpot[];
  reward: Reward | null;
  /** Artifacts or spells dealt to this room when the floor was made. */
  goods: ItemId[];
  /** The way in needs a key. */
  locked: boolean;
  /** A cracked wall on this side hides the room with this number. */
  crack?: { dir: Dir; to: number };
  /** A hole blown in the wall instead of a door. */
  hole?: Dir;
  /** Hidden room: how many times its thing has been used, and where somebody sleeps. */
  uses: number;
  sleepers: { x: number; y: number }[];
  /** Shown on the map by the Bloody Note. */
  noted: boolean;
}

export interface Dungeon {
  seed: number;
  /** Floor number counted from zero. */
  floor: number;
  rooms: Room[];
}

export const isGuest = (kind: RoomKind | DoorLook): kind is GuestId => kind === 'witch' || kind === 'cleric';
/** Whose gate a passage is. Those of the Witch and the Cleric have no bars and stay open. */
export type DoorLook = 'plain' | 'boss' | GuestId;
export function doorLook({ kind, guest, bossDoor }: Room, dir: Dir): DoorLook {
  if (guest?.dir === dir) return guest.kind;
  if (isGuest(kind)) return kind;
  return kind === 'final' || bossDoor === dir ? 'boss' : 'plain';
}

/** An empty room. */
export const newRoom = (id: number, gx: number, gy: number, depth: number, seed: number): Room => ({
  id, gx, gy, depth, seed, kind: 'fight',
  doors: {}, theme: 'hall', plan: '', mood: 'lit', props: [], pits: [], waves: [], visited: false, cleared: false, decals: [], pickups: [], reward: null, goods: [], locked: false,
  uses: 0, sleepers: [], noted: false,
});

/** Chance of a wooden chest in a room without a main reward. */
const CHEST_CHANCE = 0.45;

export function mirrorLayout(quarter: readonly [number, number][]): [number, number][] {
  return quarter.flatMap(([c, r]): [number, number][] => [
    [c, r], [COLS - 1 - c, r], [c, ROWS - r], [COLS - 1 - c, ROWS - r],
  ]);
}

const SYMBOLS: Record<string, PropKind> = {
  '#': 'rock', P: 'pillar', B: 'broken', S: 'statue', R: 'rubble', F: 'brazier', K: 'keg', '^': 'spikes', T: 'sarcophagus', H: 'shelf', A: 'altar',
  W: 'bookcase', V: 'curios', L: 'ladder', Q: 'scrolls', D: 'desk', N: 'candelabra', G: 'globe',
};
/** Chance that one of the rocks in the room hides crystals. */
const ORE_CHANCE = 0.4;

/** Chance that a breakable thing comes from the floor's own theme. */
const OWN_CHANCE = 0.45;
/** How many bigger things stand by the walls of a room with a fight, and of the one where the hero comes in. */
const ALONG: [number, number] = [2, 4], ALONG_START: [number, number] = [4, 6];
/** These are as tall as the hero or taller: they stand only by the north wall, where they hide nobody. */
const HIGH: readonly PropKind[] = ['statue', 'broken', 'sunkangel', 'stonehand'];
/** Columns with a torch on the north wall, and those in front of its door; rows in front of the side doors. */
const TORCHES = [5, 11, 18, 24], DOORWAY = { c: [12, 17], r: [5, 10] } as const;

/** Every tile next to a wall. */
const EDGE: readonly (readonly [number, number])[] = [
  ...Array.from({ length: FLOOR.c1 - FLOOR.c0 + 1 }, (_, i) => [[FLOOR.c0 + i, FLOOR.r0], [FLOOR.c0 + i, FLOOR.r1]] as const).flat(),
  ...Array.from({ length: FLOOR.r1 - FLOOR.r0 - 1 }, (_, i) => [[FLOOR.c0, FLOOR.r0 + 1 + i], [FLOOR.c1, FLOOR.r0 + 1 + i]] as const).flat(),
];
const between = (v: number, [a, b]: readonly [number, number]): boolean => v >= a && v <= b;

/** What stands on every tile of a room: 1 something to walk over, 2 something in the way. closed: tiles taken by something that is not furniture. */
function occupied(props: readonly PropSpot[], closed: readonly (readonly [number, number])[] = []): Uint8Array {
  const tiles = new Uint8Array(COLS * ROWS);
  for (const [c, r] of closed) tiles[r * COLS + c] = 2;
  for (const { kind, c, r } of props) tiles.fill(PROPS[kind].solid ? 2 : 1, r * COLS + c, r * COLS + c + PROPS[kind].w);
  return tiles;
}

/** Stands things by the walls, away from the doors. The floor around each of them is free, so none of them can close a way. */
function lineWalls(rng: Rng, props: PropSpot[], tiles: Uint8Array, kinds: readonly PropKind[], count: number): void {
  const fits = (kind: PropKind, c: number, r: number): boolean => {
    const { w } = PROPS[kind], high = HIGH.includes(kind), north = r === FLOOR.r0, across = north || r === FLOOR.r1;
    if (c + w - 1 > FLOOR.c1 || (high && !north) || (kind === 'fence' && !across)) return false;
    for (let x = c; x < c + w; x++) if (tiles[r * COLS + x] || (across ? between(x, DOORWAY.c) : between(r, DOORWAY.r)) || (high && TORCHES.includes(x))) return false;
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

/** Furnishes a room from a plan, sometimes mirrored, with small random differences. Depends only on the seed. */
export function furnish(rng: Rng, plan: RoomPlan, chest: 'chest' | 'strongbox' | null, floor = 0): Pick<Room, 'props' | 'pickups' | 'pits'> {
  let map = expand(plan.map);
  if (rng.chance(0.5)) map = flipX(map);
  // Shelves, altars and desks face the player, so rooms with them are never turned upside down.
  if (!/[HAWD]/.test(map.join('')) && rng.chance(0.5)) map = flipY(map);

  const theme = THEMES[plan.theme], { own, decay, ruins, litter, scattered, along } = FLOORS[floor], free: [number, number][] = [];
  const props: PropSpot[] = [], pickups: PickupSpot[] = [], pits: [number, number][] = [], chests: [number, number][] = [];
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = FLOOR.c0 + x, r = FLOOR.r0 + y, kind = row[x] === 'M' ? theme.landmark : row[x] === 'Y' ? theme.growth : row[x] === 'I' ? theme.idol : SYMBOLS[row[x]];
      if (kind) {
        props.push({ kind: kind === 'pillar' && rng.chance(decay) ? rng.pick(ruins) : kind, c, r });
        x += PROPS[kind].w - 1;
      } else if (row[x] === 'o') { if (rng.chance(0.85)) props.push({ kind: rng.pick((own && rng.chance(OWN_CHANCE) ? THEMES[own] : theme).breakable), c, r }); }
      else if (row[x] === ',') { if (rng.chance(0.7)) props.push({ kind: rng.pick(theme.floor), c, r }); }
      else if (row[x] === '.') free.push([c, r]);
      else if (row[x] === '~') pits.push([c, r]);
      else if (row[x] === 'C') chests.push([c, r]);
      else if (row[x] === 'X') pickups.push({ kind: rng.weighted(RICH_POOL), x: (c + 0.5) * TILE, y: (r + 0.75) * TILE });
    }
  });
  if (chest) { const [c, r] = rng.pick(chests); props.push({ kind: chest, c, r }); }
  // Somebody still looks after the Grimoire, so nothing lies around there.
  if (plan.theme !== 'grimoire') {
    const tiles = occupied(props, [...pits, ...chests, ...pickups.map(({ x, y }) => [Math.floor(x / TILE), Math.floor(y / TILE)] as const)]);
    lineWalls(rng, props, tiles, along, rng.int(...ALONG));
    for (const [c, r] of rng.shuffle(free.filter(([c, r]) => !tiles[r * COLS + c])).slice(0, rng.int(...scattered))) props.push({ kind: rng.pick(litter), c, r });
  }
  const rocks = props.filter((p) => p.kind === 'rock');
  if (rocks.length && rng.chance(ORE_CHANCE)) rng.pick(rocks).kind = 'ore';
  return { props, pickups, pits };
}

/** What stands in each boss arena; all of them are symmetrical. */
const ARENAS: Record<BossId, [PropKind, readonly [number, number][]][]> = {
  ringer: [['pillar', [[7, 5]]], ['brazier', [[2, 3], [11, 3]]], ['candles', [[4, 6]]]],
  // Rocks stop the Ghoul Mother's charge, but only once.
  matron: [['rock', [[6, 5], [10, 4]]], ['brazier', [[2, 3]]], ['jar', [[3, 6], [2, 6]]]],
  sleeper: [['statue', [[5, 4], [9, 6]]], ['brazier', [[2, 3], [12, 3]]], ['candles', [[7, 3]]]],
};

/** Leftovers in an arena: big ones, small ones, and scraps painted on the floor. Nobody trips over them. */
interface Remains { big: PropKind[]; small: PropKind[]; scraps: number }
const REMAINS: Partial<Record<BossId, Remains>> = {
  matron: {
    big: ['boneheap', 'beastheap', 'ribcage', 'fallen', 'giantskull', 'bonenest', 'boneheap', 'spine'],
    small: ['bones', 'bones', 'bones', 'gnawed', 'gnawed', 'skulls', 'skulls', 'sporeskull', 'sporeskull', 'ribs', 'ribs', 'oldboot'],
    scraps: 22,
  },
};

/** Lays the leftovers mostly along the walls. The way in, the ring in the middle and what already stands there stay free. */
function scatter(rng: Rng, room: Room, { big, small, scraps }: Remains): void {
  const taken = room.props.map(({ c, r }) => [c, r, 0.7]), spots: [number, number, number][] = [];
  for (let r = FLOOR.r0 + 1; r < FLOOR.r1; r++) for (let c = FLOOR.c0 + 1; c < FLOOR.c1; c++) {
    const x = (c + 0.5) * TILE - ROOM_W / 2, y = (r + 0.5) * TILE - 128;
    if (Math.abs(x) < 24 || Math.abs(y) < 24 || Math.hypot(x, y) < 72) continue;
    spots.push([c, r, Math.min(c - FLOOR.c0, FLOOR.c1 - c, r - FLOOR.r0, FLOOR.r1 - r) + rng.next() * 3]);
  }
  spots.sort((a, b) => a[2] - b[2]);
  /** size: how many tiles to each side the thing covers. */
  const put = (kind: PropKind, size: number) => {
    const spot = spots.find(([c, r]) => taken.every(([c1, r1, s1]) => Math.abs(c1 - c) >= size + s1 || Math.abs(r1 - r) >= 2));
    if (!spot) return;
    taken.push([spot[0], spot[1], size]);
    room.props.push({ kind, c: spot[0], r: spot[1] });
  };
  for (const kind of rng.shuffle([...big])) put(kind, 1.2);
  for (const kind of rng.shuffle([...small])) put(kind, 0.7);
  for (let i = 0; i < scraps; i++) room.decals.push({ kind: 'bone', x: rng.range(28, ROOM_W - 28), y: rng.range(44, 212), seed: rng.int(1, 1e9) });
}

/** Furniture of the armory. The places in front of all four doors and the middle, where the pedestals stand, stay free. */
const ARMORY: [PropKind, readonly [number, number][]][] = [
  ['forge', [[2, 3]]], ['anvil', [[6, 4]]], ['rack', [[9, 2], [19, 2]]], ['armorstand', [[12, 2], [17, 2], [25, 2]]], ['swords', [[23, 3], [27, 3], [2, 12], [27, 12]]],
  ['crate', [[3, 12], [26, 12]]], ['brazier', [[8, 11], [21, 11]]],
];
/** Left tiles of the pedestals or lecterns for one, two or three things to choose from; they stand in this row. */
export const STANDS: Record<number, number[]> = { 1: [14], 2: [9, 19], 3: [5, 14, 23] };
const STAND_ROW = 8;

/** Heights of things that other things lie on. */
const STAND_LIFT: Partial<Record<PropKind, number>> = { pedestal: 24, lectern: 25, cushion: 17, maptable: 22, rootstand: 25, marblestand: 26 };
/** Where the hero stands to take a thing from a pedestal, a lectern or a cushion, and how high it lies. */
export const onStand = ({ kind, c, r }: PropSpot): { x: number; y: number; lift: number } => ({ x: (c + PROPS[kind].w / 2) * TILE, y: (r + 1) * TILE + 6, lift: STAND_LIFT[kind]! });

/** Sets up a row of pedestals or lecterns. */
export function placeStands(room: Room, kind: 'pedestal' | 'lectern', count: number): PropSpot[] {
  const stands = STANDS[count].map((c) => ({ kind, c, r: STAND_ROW }));
  room.props.push(...stands);
  return stands;
}

/** Puts artifacts on pedestals in the armory. */
export function stockArmory(room: Room, ids: ArtifactId[]): void {
  placeStands(room, 'pedestal', ids.length).forEach((stand, i) => room.pickups.push({ kind: 'artifact', id: ids[i], offer: true, ...onStand(stand) }));
}

/** Share of the rooms on a lower floor that come from its own plans. */
const OWN_ROOMS = 0.75;

/** Plans for a floor: no repeats within a run, some rooms found only there and, while possible, at most two of the same theme. */
function pickPlans(rng: Rng, floor: number, count: number, avoid: readonly string[]): RoomPlan[] {
  const all = FLOOR_PLANS[floor], common = all.length - OWN_PLANS[floor];
  const out: RoomPlan[] = [];
  const add = (pool: RoomPlan[], until: number) => {
    for (let most = 2; out.length < until && most <= pool.length; most++)
      for (const plan of pool) if (out.length < until && !out.includes(plan) && out.filter((p) => p.theme === plan.theme).length < most) out.push(plan);
  };
  if (common < all.length) add(rng.shuffle(all.slice(common)), Math.round(count * OWN_ROOMS));
  add(rng.shuffle(all.slice(0, common)).filter((p) => !avoid.includes(p.name)), count);
  return rng.shuffle(out);
}

/** Enemies of one fight, wave by wave. most: how many waves there may be at most. */
function makeWaves(rng: Rng, depth: number, floor: number, most: number): EnemyKind[][] {
  const def = FLOORS[floor], pool = depth <= 1 ? def.early : def.late;
  const wanted = Math.min(most, Number(rng.weighted(Object.fromEntries(waveChances(floor).map((chance, i) => [i + 1, chance])))));
  let budget = Math.round((waveBudget(depth) + def.budget) * WAVE_BUDGET[wanted - 1]);
  const all: EnemyKind[] = [];
  while (budget >= 2) {
    const kind = rng.pick(pool.filter((k) => ENEMIES[k].cost <= budget));
    const def = ENEMIES[kind], count = 'pack' in def ? def.pack : 1;
    for (let i = 0; i < count; i++) all.push(kind);
    budget -= def.cost * count;
  }
  // What cannot be shared equally comes in the first waves
  const count = Math.min(wanted, all.length), size = Math.floor(all.length / count), rest = all.length % count;
  return Array.from({ length: count }, (_, i) => all.slice(i * size + Math.min(i, rest), (i + 1) * size + Math.min(i + 1, rest)));
}

/** The map window fits this many rooms across and down. */
const MAP_W = 7, MAP_H = 5;
const fits = (all: number[], one: number, most: number): boolean => Math.max(one, ...all) - Math.min(one, ...all) < most;
/** Whether a new room can lie here: nothing is there yet, and it is still on the map. */
export const isFree = (rooms: readonly Room[], gx: number, gy: number): boolean =>
  !rooms.some((r) => r.gx === gx && r.gy === gy) && fits(rooms.map((r) => r.gx), gx, MAP_W) && fits(rooms.map((r) => r.gy), gy, MAP_H);

function tryGenerate(rng: Rng, seed: number, floor: number, count: number, avoid: readonly string[]): Dungeon | null {
  const def = FLOORS[floor];
  const rooms: Room[] = [];
  const at = (gx: number, gy: number) => rooms.find((r) => r.gx === gx && r.gy === gy);
  const add = (gx: number, gy: number, depth: number): Room => {
    const room = newRoom(rooms.length, gx, gy, depth, rng.int(1, 1e9));
    rooms.push(room);
    return room;
  };
  add(0, 0, 0);
  for (let tries = 0; rooms.length < count; tries++) {
    if (tries > 400) return null;
    const from = rng.pick(rooms);
    const dir = rng.pick(['n', 'e', 's', 'w'] as const);
    const gx = from.gx + DIRS[dir].dx, gy = from.gy + DIRS[dir].dy;
    if (!isFree(rooms, gx, gy)) continue;
    // At most one neighbour: the dungeon is a tree and the map stays readable.
    const neighbours = Object.values(DIRS).filter((d) => at(gx + d.dx, gy + d.dy)).length;
    if (neighbours > 1) continue;
    const room = add(gx, gy, from.depth + 1);
    from.doors[dir] = room.id;
    room.doors[DIRS[dir].opposite] = from.id;
  }

  const last = rooms.reduce((a, b) => (b.depth > a.depth ? b : a));
  if (last.depth < 4 || last.depth > 6) return null;

  rooms[0].kind = 'start';
  rooms[0].cleared = true;
  last.kind = 'final';
  last.theme = 'shrine';
  last.mood = 'arena';
  last.props = ARENAS[def.boss].flatMap(([kind, spots]) => mirrorLayout(spots).map(([c, r]) => ({ kind, c, r })));
  const remains = REMAINS[def.boss];
  if (remains) scatter(rng, last, remains);
  const [entry, before] = Object.entries(last.doors)[0] as [Dir, number];
  rooms[before].bossDoor = DIRS[entry].opposite;

  // Main rewards wait at dead ends, so leaving the main path pays off and nobody walks through them on the way.
  const fights = rng.shuffle(rooms.filter((r) => r.kind === 'fight'));
  const ends = fights.filter((r) => Object.keys(r.doors).length === 1).sort((a, b) => a.depth - b.depth);
  const spells = rng.chance(def.grimoire) ? 1 : 0;
  if (ends.length < spells + 2) return null;
  // On the first floor the armory is next door to the start; lower down it is as far away as the dungeon allows.
  const nextDoor = floor ? -1 : ends.findIndex((r) => r.depth === 1);
  if (!floor && nextDoor < 0) return null;
  const [close] = floor ? [] : ends.splice(nextDoor, 1);
  // Spells are close to the start, so they can be enjoyed for longer.
  const [grimoire] = ends.splice(0, spells);
  if (grimoire) grimoire.reward = 'spell';
  const armory = close ?? ends.pop()!, shop = rng.pick(ends);
  for (const [room, kind, furniture] of [[armory, 'armory', ARMORY], [shop, 'shop', SHOP]] as const) {
    Object.assign(room, { kind, cleared: true, theme: 'store', mood: 'calm', props: furniture.flatMap(([kind, spots]) => spots.map(([c, r]) => ({ kind, c, r }))) });
    fights.splice(fights.indexOf(room), 1);
  }
  // The first floor shows what the special rooms are; further down each of them costs a key.
  if (floor) for (const room of [armory, shop, grimoire]) if (room) room.locked = true;
  const plain = fights.filter((r) => !r.reward).sort((a, b) => Object.keys(a.doors).length - Object.keys(b.doors).length);
  const strongbox = plain.shift()!;
  const chests = new Map<Room, 'chest' | 'strongbox'>([[strongbox, 'strongbox']]);
  for (const room of rooms) if (room.kind === 'fight' && room !== strongbox && rng.chance(CHEST_CHANCE)) chests.set(room, 'chest');

  const plans = pickPlans(rng, floor, fights.length - spells, avoid);
  let longest = 0;
  for (const room of rooms) {
    if (room.kind !== 'fight') continue;
    const grimoire = room.reward === 'spell';
    const plan = grimoire ? rng.pick(GRIMOIRE_PLANS.filter((p) => !avoid.includes(p.name))) : plans.pop()!;
    room.theme = plan.theme;
    room.plan = plan.name;
    room.mood = grimoire ? 'bright' : rng.pick(def.moods);
    // The Grimoire is not ruined on any floor.
    Object.assign(room, furnish(rng, plan, chests.get(room) ?? null, grimoire ? 0 : floor));
    room.waves = makeWaves(rng, room.depth, floor, longest < LONGEST.most ? LONGEST.waves : LONGEST.waves - 1);
    if (room.waves.length === LONGEST.waves) longest++;
  }

  // The hidden room lies next to one of the fights, where nothing else is, preferably away from all other rooms.
  // Its wall never cracks at the bottom of a room, because nobody would see it there.
  const places = rng.shuffle(rooms.filter((r) => r.kind === 'fight' && !r.reward).flatMap((host) => (['n', 'e', 'w'] as const).map((dir) => {
    const gx = host.gx + DIRS[dir].dx, gy = host.gy + DIRS[dir].dy;
    return { host, dir, gx, gy, close: Object.values(DIRS).filter((d) => at(gx + d.dx, gy + d.dy)).length };
  }))).filter(({ gx, gy }) => isFree(rooms, gx, gy)).sort((a, b) => a.close - b.close);
  if (!places.length) return null;
  const { host, dir, gx, gy } = places[0], secret = add(gx, gy, host.depth + 1), id = rng.pick(SECRET_IDS.filter((name) => !avoid.includes(name)));
  host.crack = { dir, to: secret.id };
  secret.hole = DIRS[dir].opposite;
  secret.doors[secret.hole] = host.id;
  Object.assign(secret, { kind: 'secret', plan: id, mood: 'still', cleared: true });
  furnishSecret(rng, secret, id, floor);
  lineWalls(rng, rooms[0].props, occupied(rooms[0].props), def.along, rng.int(...ALONG_START));
  return { seed, floor, rooms };
}

/** avoid: names of plans already used on higher floors. */
export function generateDungeon(seed: number, floor = 0, avoid: readonly string[] = []): Dungeon {
  const rng = new Rng(seed), count = rng.int(...FLOORS[floor].rooms) + 4;
  for (;;) {
    const d = tryGenerate(rng, seed, floor, count, avoid);
    if (d) return d;
  }
}
