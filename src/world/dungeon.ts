import { Rng } from '../core/rng';
import { ENEMIES, ROOM_COUNT, waveBudget, type EnemyKind } from '../data/balance';
import type { ArtifactId } from '../data/artifacts';
import type { BossId } from '../data/bosses';
import { FLOORS } from '../data/floors';
import { VAULT_LOOT, type Loose } from '../data/loot';
import { PROPS, THEMES, type Mood, type PropKind, type ThemeId } from '../data/props';
import type { SpellId } from '../data/spells';
import { START_WEAPONS, WEAPON_IDS, type WeaponId } from '../data/weapons';
import { COLS, DIRS, FLOOR, ROWS, TILE, type Dir } from './grid';
import { expand, FLOOR_PLANS, flipX, flipY, type RoomPlan } from './rooms';

export type RoomKind = 'start' | 'fight' | 'final';
export type Decal = { x: number; y: number; kind: 'blood' | 'bone' | 'ichor' | 'scorch'; seed: number };
/** Kind of reward for clearing a room; there are always a few items to choose from. */
export type Reward = 'artifact' | 'weapon' | 'spell';
export type ItemId = ArtifactId | WeaponId | SpellId;
/** A thing standing in a room; c, r is its left tile. */
export interface PropSpot {
  kind: PropKind;
  c: number;
  r: number;
  /** Broken. */
  gone?: boolean;
  /** An opened chest. */
  open?: boolean;
}
export type PickupSpot =
  | { kind: Loose; x: number; y: number }
  /** offer: taking one item removes the others from the same offer. */
  | { kind: Reward; id: ItemId; offer: boolean; x: number; y: number; /** Charges of a dropped spell. */ charge?: number };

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
  theme: ThemeId;
  /** Name of the plan from rooms.ts. */
  plan: string;
  mood: Mood;
  props: PropSpot[];
  waves: EnemyKind[][];
  visited: boolean;
  cleared: boolean;
  /** Traces of fighting and items on the floor stay after leaving the room. */
  decals: Decal[];
  pickups: PickupSpot[];
  reward: Reward | null;
  /** A key always drops after clearing it. */
  hasKey: boolean;
}

export interface Dungeon {
  seed: number;
  /** Floor number counted from zero. */
  floor: number;
  rooms: Room[];
}

/** Whether the passage on this side of the room looks like a boss gate. */
export const isBossDoor = (room: Room, dir: Dir): boolean => room.kind === 'final' || room.bossDoor === dir;

const WEAPON_ROOM_CHANCE = 0.6;
/** Chance of a wooden chest in a room without a main reward. */
const CHEST_CHANCE = 0.45;

export function mirrorLayout(quarter: readonly [number, number][]): [number, number][] {
  return quarter.flatMap(([c, r]): [number, number][] => [
    [c, r], [COLS - 1 - c, r], [c, ROWS - r], [COLS - 1 - c, ROWS - r],
  ]);
}

const SYMBOLS: Record<string, PropKind> = {
  '#': 'rock', P: 'pillar', B: 'broken', S: 'statue', R: 'rubble', F: 'brazier', K: 'keg', '^': 'spikes', T: 'sarcophagus', H: 'shelf', A: 'altar',
};
/** Chance that one of the rocks in the room hides crystals. */
const ORE_CHANCE = 0.4;

/** Furnishes a room from a plan, sometimes mirrored, with small random differences. Depends only on the seed. */
export function furnish(rng: Rng, plan: RoomPlan, chest: 'chest' | 'strongbox' | null): { props: PropSpot[]; pickups: PickupSpot[] } {
  let map = expand(plan.map);
  if (rng.chance(0.5)) map = flipX(map);
  // Shelves and altars face the player, so rooms with them are never turned upside down.
  if (!/[HA]/.test(map.join('')) && rng.chance(0.5)) map = flipY(map);

  const theme = THEMES[plan.theme], props: PropSpot[] = [], pickups: PickupSpot[] = [], chests: [number, number][] = [];
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = FLOOR.c0 + x, r = FLOOR.r0 + y, kind = SYMBOLS[row[x]];
      if (kind) {
        props.push({ kind, c, r });
        x += PROPS[kind].w - 1;
      } else if (row[x] === 'o') { if (rng.chance(0.85)) props.push({ kind: rng.pick(theme.breakable), c, r }); }
      else if (row[x] === ',') { if (rng.chance(0.7)) props.push({ kind: rng.pick(theme.floor), c, r }); }
      else if (row[x] === 'C') chests.push([c, r]);
      else if (row[x] === 'X') pickups.push({ kind: weighted(rng, VAULT_LOOT), x: (c + 0.5) * TILE, y: (r + 0.75) * TILE });
    }
  });
  if (chest) { const [c, r] = rng.pick(chests); props.push({ kind: chest, c, r }); }
  const rocks = props.filter((p) => p.kind === 'rock');
  if (rocks.length && rng.chance(ORE_CHANCE)) rng.pick(rocks).kind = 'ore';
  return { props, pickups };
}

function weighted<K extends string>(rng: Rng, weights: Partial<Record<K, number>>): K {
  const all = Object.entries(weights) as [K, number][];
  let roll = rng.next() * all.reduce((a, [, w]) => a + w, 0);
  return (all.find(([, w]) => (roll -= w) < 0) ?? all[0])[0];
}

/** What stands in each boss arena; all of them are symmetrical. */
const ARENAS: Record<BossId, [PropKind, readonly [number, number][]][]> = {
  ringer: [['pillar', [[7, 5]]], ['brazier', [[2, 3], [11, 3]]], ['candles', [[4, 6]]]],
  // Rocks stop the Ghoul Mother's charge, but only once.
  matron: [['rock', [[6, 5], [10, 4]]], ['brazier', [[2, 3]]], ['jar', [[3, 6], [2, 6]]], ['bones', [[8, 7], [12, 3]]]],
  sleeper: [['statue', [[5, 4], [9, 6]]], ['brazier', [[2, 3], [12, 3]]], ['candles', [[7, 3]]]],
};

/** Plans for a floor: no repeats within a run and at most two of the same theme. */
function pickPlans(rng: Rng, floor: number, count: number, avoid: readonly string[]): RoomPlan[] {
  const used = new Map<ThemeId, number>(), out: RoomPlan[] = [];
  for (const plan of rng.shuffle([...FLOOR_PLANS[Math.min(floor, FLOOR_PLANS.length - 1)]])) {
    const n = used.get(plan.theme) ?? 0;
    if (out.length === count || n >= 2 || avoid.includes(plan.name)) continue;
    used.set(plan.theme, n + 1);
    out.push(plan);
  }
  return out;
}

function makeWaves(rng: Rng, depth: number, floor: number): EnemyKind[][] {
  const def = FLOORS[floor], pool = depth <= 1 ? def.early : def.late;
  let budget = waveBudget(depth) + def.budget;
  const all: EnemyKind[] = [];
  while (budget >= 2) {
    const kind = rng.pick(pool.filter((k) => ENEMIES[k].cost <= budget));
    all.push(kind);
    budget -= ENEMIES[kind].cost;
  }
  if (all.length <= 3) return [all];
  const half = Math.ceil(all.length / 2);
  return [all.slice(0, half), all.slice(half)];
}

function tryGenerate(rng: Rng, seed: number, floor: number, avoid: readonly string[]): Dungeon | null {
  const def = FLOORS[floor];
  const rooms: Room[] = [];
  const at = (gx: number, gy: number) => rooms.find((r) => r.gx === gx && r.gy === gy);
  const add = (gx: number, gy: number, depth: number): Room => {
    const room: Room = {
      id: rooms.length, gx, gy, depth, kind: 'fight', seed: rng.int(1, 1e9),
      doors: {}, theme: 'hall', plan: '', mood: 'lit', props: [], waves: [], visited: false, cleared: false, decals: [], pickups: [], reward: null, hasKey: false,
    };
    rooms.push(room);
    return room;
  };
  add(0, 0, 0);
  for (let tries = 0; rooms.length < ROOM_COUNT; tries++) {
    if (tries > 300) return null;
    const from = rng.pick(rooms);
    const dir = rng.pick(['n', 'e', 's', 'w'] as const);
    const gx = from.gx + DIRS[dir].dx, gy = from.gy + DIRS[dir].dy;
    if (Math.abs(gx) > 3 || Math.abs(gy) > 2 || at(gx, gy)) continue;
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
  if (floor === 0) rng.shuffle(WEAPON_IDS.filter((id) => id !== 'sword')).slice(0, START_WEAPONS)
    .forEach((id, i) => rooms[0].pickups.push({ kind: 'weapon', id, offer: true, x: 100 + i * 140, y: 104 }));
  last.kind = 'final';
  last.theme = 'shrine';
  last.mood = 'arena';
  last.props = ARENAS[def.boss].flatMap(([kind, spots]) => mirrorLayout(spots).map(([c, r]) => ({ kind, c, r })));
  const [entry, before] = Object.entries(last.doors)[0] as [Dir, number];
  rooms[before].bossDoor = DIRS[entry].opposite;

  // Main rewards. The treasure prefers dead ends, so leaving the main path pays off.
  const fights = rng.shuffle(rooms.filter((r) => r.kind === 'fight'));
  fights.sort((a, b) => Object.keys(a.doors).length - Object.keys(b.doors).length);
  for (const room of fights.splice(0, def.artifacts)) room.reward = 'artifact';
  const strongbox = fights.shift()!;
  // Spells are close to the start, so they can be enjoyed for longer.
  fights.sort((a, b) => a.depth - b.depth);
  for (const room of fights.splice(0, def.spells)) room.reward = 'spell';
  if (rng.chance(WEAPON_ROOM_CHANCE)) fights.pop()!.reward = 'weapon';
  // One of the rooms without a main reward always gives the key to the iron chest.
  fights[0].hasKey = true;
  const chests = new Map<Room, 'chest' | 'strongbox'>([[strongbox, 'strongbox']]);
  for (const room of rooms) if (room.kind === 'fight' && room !== strongbox && rng.chance(CHEST_CHANCE)) chests.set(room, 'chest');

  const plans = pickPlans(rng, floor, rooms.length, avoid);
  for (const room of rooms) {
    if (room.kind !== 'fight') continue;
    const plan = plans.pop()!;
    room.theme = plan.theme;
    room.plan = plan.name;
    room.mood = rng.pick(['lit', 'lit', 'dark', 'dark', 'misty']);
    const { props, pickups } = furnish(rng, plan, chests.get(room) ?? null);
    room.props = props;
    room.pickups = pickups;
    room.waves = makeWaves(rng, room.depth, floor);
  }
  return { seed, floor, rooms };
}

/** avoid: names of plans already used on higher floors. */
export function generateDungeon(seed: number, floor = 0, avoid: readonly string[] = []): Dungeon {
  const rng = new Rng(seed);
  for (;;) {
    const d = tryGenerate(rng, seed, floor, avoid);
    if (d) return d;
  }
}
