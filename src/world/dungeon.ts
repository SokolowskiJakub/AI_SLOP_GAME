import { Rng } from '../core/rng';
import { ENEMIES, isFull, LONGEST, WAVE_BUDGET, waveBudget, waveChances, type EnemyKind } from '../data/balance';
import type { ArtifactId } from '../data/artifacts';
import type { GuestId } from '../data/bargains';
import type { CurseId } from '../data/curses';
import type { BossId } from '../data/bosses';
import { FLOORS, READERS } from '../data/floors';
import { RICH_POOL, type Loose } from '../data/loot';
import { PROPS, THEMES, type Mood, type PropKind, type ThemeId } from '../data/props';
import { SECRET_IDS } from '../data/secrets';
import type { SpellId } from '../data/spells';
import { buildArena, clearCage } from './arena';
import { COLS, DIRS, FLOOR, ROOM_W, ROWS, TILE, type Dir } from './grid';
import { lineWalls, occupied } from './lining';
import { buildRite, type RiteId } from './rites';
import { furnishSecret } from './secrets';
import { SHOP } from './shop';
import { expand, FLOOR_PLANS, flipX, flipY, GRIMOIRE_PLANS, OWN_PLANS, type RoomPlan } from './rooms';

/**
 * The armory and the shop are peaceful: no enemies, only things to choose from or to buy. The secret one hides behind a cracked wall.
 * The Witch and the Cleric have rooms next to an arena, which are not there until its boss falls. In the vat and in penance the hero gives something up.
 */
export type RoomKind = 'start' | 'fight' | 'armory' | 'shop' | 'secret' | 'final' | ExtraId | GuestId;
/** Rooms that not every floor has. */
export type ExtraId = 'arena' | RiteId;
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
  /** Behind bars until the arena is won. */
  caged?: boolean;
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
  /** Doors that lead to special rooms; those have gates of their own. */
  signs: Partial<Record<Dir, SignId>>;
  /** This door leads to the boss arena. */
  bossDoor?: Dir;
  /** The gate that has opened in an arena, and who waits behind it. */
  guests?: Partial<Record<Dir, GuestId>>;
  /** The gate on this side has closed for good, because the hero has walked through the other one. */
  shut?: Dir;
  theme: ThemeId;
  /** Name of the plan from rooms.ts. */
  plan: string;
  mood: Mood;
  props: PropSpot[];
  /** Tiles without a floor, as [column, row]. */
  pits: [number, number][];
  /** Tiles of the channels for molten metal, and those with a vent. Runs from before v0.9.0 have none. */
  channels?: [number, number][];
  vents?: [number, number][];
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
  /** Cracked walls and the rooms behind them: the hidden one, or, seen from the inside, those around it. */
  cracks: Partial<Record<Dir, number>>;
  /** The hole blown in the wall to the hidden room. All ways out of that one are holes, so it does not keep them. */
  hole?: Dir;
  /** Hidden room: how many times its thing has been used, and where somebody sleeps. */
  uses: number;
  sleepers: { x: number; y: number }[];
  /** Shown on the map by the Bloody Note. */
  noted: boolean;
  /** Half a Treasure Map: where to dig. The spot is chosen when the hero walks in, and until then it is 0, 0. */
  treasure?: { x: number; y: number; dug: boolean };
}

export interface Dungeon {
  seed: number;
  /** Floor number counted from zero. */
  floor: number;
  rooms: Room[];
}

export const isGuest = (kind: RoomKind | DoorLook): kind is GuestId => kind === 'witch' || kind === 'cleric';
/** Whose gate a passage is. Those of the Witch and the Cleric have no bars and stay open. */
export type DoorLook = 'plain' | 'boss' | SignId | GuestId;
/** Special rooms that can be told by their gate, seen from both sides. */
export type SignId = 'grimoire' | 'armory' | 'shop' | ExtraId;
const signOf = ({ kind, theme }: Room): SignId | null => (kind === 'armory' || kind === 'shop' || kind === 'arena' || kind === 'vat' || kind === 'penance' ? kind : theme === 'grimoire' ? theme : null);
/** Whether this passage was blown in the wall and never was a door. */
export const isHole = ({ kind, hole }: Room, dir: Dir): boolean => kind === 'secret' || hole === dir;
export function doorLook(room: Room, dir: Dir): DoorLook {
  const { kind, guests, bossDoor, signs } = room, guest = guests?.[dir];
  if (isHole(room, dir)) return 'plain';
  if (guest) return guest;
  if (isGuest(kind)) return kind;
  return kind === 'final' || bossDoor === dir ? 'boss' : signOf(room) ?? signs[dir] ?? 'plain';
}

/** An empty room. */
export const newRoom = (id: number, gx: number, gy: number, depth: number, seed: number): Room => ({
  id, gx, gy, depth, seed, kind: 'fight',
  doors: {}, signs: {}, theme: 'hall', plan: '', mood: 'lit', props: [], pits: [], waves: [], visited: false, cleared: false, decals: [], pickups: [], reward: null, goods: [], locked: false,
  cracks: {}, uses: 0, sleepers: [], noted: false,
});

/** Cracks every wall between the hidden room and those around it, on both sides. Only the hall of a boss is too solid for that. */
export function crackWalls(rooms: readonly Room[]): void {
  const secret = rooms.find((r) => r.kind === 'secret');
  if (!secret) return;
  for (const [dir, { dx, dy, opposite }] of Object.entries(DIRS) as [Dir, (typeof DIRS)[Dir]][]) {
    const next = rooms.find((r) => r.gx === secret.gx + dx && r.gy === secret.gy + dy);
    if (!next || next.kind === 'final' || secret.doors[dir] !== undefined) continue;
    secret.cracks[dir] = next.id;
    next.cracks[opposite] = secret.id;
  }
}

/** Turns a cracked wall into a way through. The other cracks stay as they are, and whoever comes through a wall needs no key. */
export function breakThrough(rooms: readonly Room[], room: Room, dir: Dir): void {
  const next = rooms[room.cracks[dir]!];
  for (const [here, side, there] of [[room, dir, next], [next, DIRS[dir].opposite, room]] as const) {
    delete here.cracks[side];
    here.doors[side] = there.id;
    here.locked = false;
    if (here.kind !== 'secret') here.hole = side;
  }
}

/** Chance of a wooden chest in a room without a main reward. */
const CHEST_CHANCE = 0.15;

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
/** Furnishes a room from a plan, sometimes mirrored, with small random differences. Depends only on the seed. */
export function furnish(rng: Rng, plan: RoomPlan, chest: 'chest' | 'strongbox' | null, floor = 0): Pick<Room, 'props' | 'pickups' | 'pits' | 'channels' | 'vents'> {
  let map = expand(plan.map);
  if (rng.chance(0.5)) map = flipX(map);
  // Shelves, altars and desks face the player and metal runs down from the top wall, so rooms with them are never turned upside down.
  if (!/[HAWD=]/.test(map.join('')) && rng.chance(0.5)) map = flipY(map);

  const theme = THEMES[plan.theme], { own, decay, ruins, litter, scattered, along } = FLOORS[floor], free: [number, number][] = [];
  const props: PropSpot[] = [], pickups: PickupSpot[] = [], pits: [number, number][] = [], channels: [number, number][] = [], vents: [number, number][] = [], chests: [number, number][] = [];
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = FLOOR.c0 + x, r = FLOOR.r0 + y, kind = row[x] === 'M' ? theme.landmark : row[x] === 'Y' ? theme.growth : row[x] === 'I' ? theme.idol : SYMBOLS[row[x]];
      if (kind) {
        // Hooks hang on the wall, but not in front of a door; anywhere else some of them have come down with their chains
        const hook = kind === 'chainhook', fallen = hook && r > FLOOR.r0;
        if (hook && (fallen ? rng.chance(0.55) : c > 11 && c < 18)) continue;
        props.push({ kind: kind === 'pillar' && rng.chance(decay) ? rng.pick(ruins) : fallen ? 'floorhook' : kind, c, r });
        x += PROPS[kind].w - 1;
      } else if (row[x] === 'o') { if (rng.chance(0.85)) props.push({ kind: rng.pick((own && rng.chance(OWN_CHANCE) ? THEMES[own] : theme).breakable), c, r }); }
      else if (row[x] === ',') { if (rng.chance(0.7)) props.push({ kind: rng.pick(theme.floor), c, r }); }
      else if (row[x] === '.') free.push([c, r]);
      else if (row[x] === '~') pits.push([c, r]);
      else if (row[x] === '=') channels.push([c, r]);
      else if (row[x] === '%') vents.push([c, r]);
      else if (row[x] === 'C') chests.push([c, r]);
      else if (row[x] === 'X') pickups.push({ kind: rng.weighted(RICH_POOL), x: (c + 0.5) * TILE, y: (r + 0.75) * TILE });
    }
  });
  if (chest) { const [c, r] = rng.pick(chests); props.push({ kind: chest, c, r }); }
  // Somebody still looks after the Grimoire, so nothing lies around there.
  if (plan.theme !== 'grimoire') {
    const tiles = occupied(props, [...pits, ...channels, ...vents, ...chests, ...pickups.map(({ x, y }) => [Math.floor(x / TILE), Math.floor(y / TILE)] as const)]);
    lineWalls(rng, props, tiles, along, rng.int(...ALONG));
    // Small things lie apart from each other
    const lying: [number, number][] = [];
    for (const [c, r] of rng.shuffle(free.filter(([c, r]) => !tiles[r * COLS + c]))) if (lying.every(([x, y]) => Math.abs(x - c) > 1 || Math.abs(y - r) > 1)) lying.push([c, r]);
    for (const [c, r] of lying.slice(0, rng.int(...scattered))) props.push({ kind: rng.pick(litter), c, r });
  }
  const rocks = props.filter((p) => p.kind === 'rock');
  if (rocks.length && rng.chance(ORE_CHANCE)) rng.pick(rocks).kind = 'ore';
  return { props, pickups, pits, channels, vents };
}

/** What stands in each boss arena; all of them are symmetrical. */
const ARENAS: Record<BossId, [PropKind, readonly [number, number][]][]> = {
  ringer: [['pillar', [[7, 5]]], ['brazier', [[2, 3], [11, 3]]], ['candles', [[4, 6]]]],
  // Rocks stop the Ghoul Mother's charge, but only once.
  matron: [['rock', [[6, 5], [10, 4]]], ['brazier', [[2, 3]]], ['jar', [[3, 6], [2, 6]]]],
  sleeper: [['statue', [[5, 4], [9, 6]]], ['brazier', [[2, 3], [12, 3]]], ['candles', [[7, 3]]]],
  founder: [],
};
/** The hall of the Bellfounder is a workshop, so nothing in it is symmetrical but the two troughs with water. */
const WORKSHOP: [PropKind, readonly [number, number][]][] = [
  ['trough', [[5, 10], [21, 10]]], ['bellrack', [[1, 2]]], ['smelter', [[26, 2]]], ['toolrack', [[20, 2]]], ['ingots', [[9, 2]]], ['bellheap', [[2, 13], [25, 13]]],
  ['coalheap', [[1, 4], [27, 5]]], ['waterbutt', [[28, 12]]], ['gear', [[1, 11]]], ['brazier', [[8, 13], [21, 13]]], ['chainhook', [[13, 2], [16, 2]]], ['brokenmould', [[10, 12], [19, 4]]],
  ['floorhook', [[4, 7]]], ['coals', [[3, 5], [25, 6], [3, 12]]], ['coldslag', [[8, 4], [23, 12], [16, 12]]], ['looseingots', [[11, 3], [26, 9]]], ['tongs', [[22, 4]]], ['floorhammer', [[23, 7]]], ['mouldhalf', [[6, 12]]], ['swarf', [[24, 3], [13, 13], [2, 9]]],
  ['smallbell', [[5, 3]]], ['bellshards', [[5, 13]]], ['gloves', [[19, 2]]], ['apron', [[25, 8]]], ['bellsketch', [[7, 2]]], ['coldbronze', [[11, 11]]], ['floorgear', [[27, 11]]], ['bonehand', [[18, 13]]], ['plank', [[2, 7]]],
];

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
const STAND_LIFT: Partial<Record<PropKind, number>> = { pedestal: 24, prizecage: 17, lectern: 25, cushion: 17, maptable: 22, rootstand: 25, marblestand: 26, strongbox: 21, vattable: 17 };
/** Where the hero stands to take a thing from a pedestal, a cushion or an open iron chest, and how high it lies. */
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
function makeWaves(rng: Rng, depth: number, floor: number, most: number, grimoire: boolean): EnemyKind[][] {
  const def = FLOORS[floor], pool = grimoire ? READERS : depth <= 1 ? def.early : def.late;
  const wanted = Math.min(most, Number(rng.weighted(Object.fromEntries(waveChances(floor).map((chance, i) => [i + 1, chance])))));
  let budget = Math.round((waveBudget(depth) + def.budget) * WAVE_BUDGET[wanted - 1]);
  const all: EnemyKind[] = [];
  while (budget >= 2) {
    const kind = rng.pick(pool.filter((k) => ENEMIES[k].cost <= budget && !isFull(k, all)));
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

function tryGenerate(rng: Rng, seed: number, floor: number, count: number, avoid: readonly string[], extras: readonly ExtraId[]): Dungeon | null {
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
  last.props = (def.boss === 'founder' ? WORKSHOP : ARENAS[def.boss].map(([kind, spots]) => [kind, mirrorLayout(spots)] as const)).flatMap(([kind, spots]) => spots.map(([c, r]) => ({ kind, c, r })));
  const remains = REMAINS[def.boss];
  if (remains) scatter(rng, last, remains);
  const [entry, before] = Object.entries(last.doors)[0] as [Dir, number];
  rooms[before].bossDoor = DIRS[entry].opposite;

  // Main rewards wait at dead ends, so leaving the main path pays off and nobody walks through them on the way.
  const fights = rng.shuffle(rooms.filter((r) => r.kind === 'fight'));
  const ends = fights.filter((r) => Object.keys(r.doors).length === 1).sort((a, b) => a.depth - b.depth);
  const spells = rng.chance(def.grimoire) ? 1 : 0;
  if (ends.length < spells + 2 + extras.length) return null;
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
  const spare = rng.shuffle(ends.filter((r) => r !== shop));
  for (const kind of extras) {
    const room = spare.pop()!;
    if (kind === 'arena') buildArena(rng, room, floor); else buildRite(rng, room, kind);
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
    room.waves = makeWaves(rng, room.depth, floor, longest < LONGEST.most ? LONGEST.waves : LONGEST.waves - 1, grimoire);
    if (room.waves.length === LONGEST.waves) longest++;
  }

  for (const room of rooms) for (const [dir, id] of Object.entries(room.doors) as [Dir, number][]) {
    const sign = signOf(rooms[id]);
    if (sign) room.signs[dir] = sign;
  }

  // The hidden room lies next to one of the fights, where nothing else is, preferably away from all other rooms.
  // At least one of the cracked walls is at the top or on a side of such a room, where it is easy to see.
  const places = rng.shuffle(rooms.filter((r) => r.kind === 'fight' && !r.reward).flatMap((host) => (['n', 'e', 'w'] as const).map((dir) => {
    const gx = host.gx + DIRS[dir].dx, gy = host.gy + DIRS[dir].dy;
    return { host, dir, gx, gy, close: Object.values(DIRS).filter((d) => at(gx + d.dx, gy + d.dy)).length };
  }))).filter(({ gx, gy }) => isFree(rooms, gx, gy)).sort((a, b) => a.close - b.close);
  if (!places.length) return null;
  const { host, gx, gy } = places[0], secret = add(gx, gy, host.depth + 1), id = rng.pick(SECRET_IDS.filter((name) => !avoid.includes(name)));
  // After the bosses in the middle two gates may grow at once, so their halls need two free sides
  if (floor > 0 && floor < FLOORS.length - 1) {
    const final = rooms.find((r) => r.kind === 'final')!;
    if (Object.values(DIRS).filter(({ dx, dy }) => isFree(rooms, final.gx + dx, final.gy + dy)).length < 2) return null;
  }
  Object.assign(secret, { kind: 'secret', plan: id, mood: 'forgotten', cleared: true });
  crackWalls(rooms);
  furnishSecret(rng, secret, id, floor);
  for (const room of rooms) if (room.kind === 'arena') clearCage(room);
  lineWalls(rng, rooms[0].props, occupied(rooms[0].props), def.along, rng.int(...ALONG_START));
  return { seed, floor, rooms };
}

/** avoid: names of plans already used on higher floors; extras: rooms that this floor has and others may not have. */
export function generateDungeon(seed: number, floor = 0, avoid: readonly string[] = [], extras: readonly ExtraId[] = []): Dungeon {
  const rng = new Rng(seed), count = rng.int(...FLOORS[floor].rooms) + 4 + extras.length;
  for (;;) {
    const d = tryGenerate(rng, seed, floor, count, avoid, extras);
    if (d) return d;
  }
}
