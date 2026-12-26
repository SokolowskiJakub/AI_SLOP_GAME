import { Rng } from '../core/rng';
import { ENEMIES, FINAL_WAVES, ROOM_COUNT, waveBudget, type EnemyKind } from '../data/balance';
import { ARTIFACT_ROOMS, type ArtifactId } from '../data/artifacts';
import { BONUS_CHANCE, BONUS_LOOT, PROPS, THEMES, type Mood, type PropKind, type ThemeId } from '../data/props';
import type { SpellId } from '../data/spells';
import { START_WEAPONS, WEAPON_IDS, type WeaponId } from '../data/weapons';
import { COLS, DIRS, FLOOR, FlowField, Grid, ROWS, TILE, type Dir } from './grid';

export type RoomKind = 'start' | 'fight' | 'final';
export type Decal = { x: number; y: number; kind: 'blood' | 'bone' | 'ichor' | 'scorch'; seed: number };
/** Rodzaj nagrody za oczyszczenie komnaty; za każdym razem do wyboru jest kilka sztuk. */
export type Reward = 'artifact' | 'weapon' | 'spell';
export type ItemId = ArtifactId | WeaponId | SpellId;
/** Drobna nagroda za oczyszczenie komnaty bez głównej nagrody. */
export type Bonus = keyof typeof BONUS_LOOT;
/** Rzecz stojąca w komnacie; c, r to jej lewy kafel. */
export interface PropSpot {
  kind: PropKind;
  c: number;
  r: number;
  /** Rozbita. */
  gone?: boolean;
  /** Otwarta skrzynia. */
  open?: boolean;
}
export type PickupSpot =
  | { kind: 'heart' | 'key'; x: number; y: number }
  /** offer: wzięcie jednego przedmiotu usuwa pozostałe z tej samej oferty. */
  | { kind: Reward; id: ItemId; offer: boolean; x: number; y: number; /** Ładunki porzuconego zaklęcia. */ charge?: number };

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
  theme: ThemeId;
  mood: Mood;
  props: PropSpot[];
  waves: EnemyKind[][];
  visited: boolean;
  cleared: boolean;
  /** Ślady walki i leżące przedmioty zostają po wyjściu z komnaty. */
  decals: Decal[];
  pickups: PickupSpot[];
  reward: Reward | null;
  bonus: Bonus | null;
}

export interface Dungeon {
  seed: number;
  rooms: Room[];
}

export const SPELL_ROOMS = 2;
const WEAPON_ROOM_CHANCE = 0.6;
/** Szansa na drewnianą skrzynię w komnacie bez głównej nagrody. */
const CHEST_CHANCE = 0.45;

/** Lewa górna ćwiartka układu; reszta powstaje przez odbicie. Kolumny do 13, rzędy do 6. */
const LAYOUTS: [number, number][][] = [
  [],
  [[7, 5]],
  [[5, 4], [10, 6]],
  [[9, 5], [10, 5], [9, 6]],
  [[4, 5], [8, 5], [12, 5]],
  [[6, 4], [6, 5], [6, 6]],
  [[4, 4], [11, 5]],
  [[7, 4], [8, 4], [11, 6]],
  [[4, 4], [5, 4], [4, 5]],
  [[7, 4], [7, 5], [11, 4], [11, 5]],
  [[3, 6], [6, 4], [9, 6]],
  [[8, 3], [8, 4], [8, 5]],
  [[5, 5], [6, 5], [7, 5], [8, 5]],
  [[10, 4], [11, 4], [6, 6]],
  [[3, 4], [7, 6], [11, 4]],
  [[5, 3], [5, 6], [10, 3], [10, 6]],
];

export function mirrorLayout(quarter: readonly [number, number][]): [number, number][] {
  return quarter.flatMap(([c, r]): [number, number][] => [
    [c, r], [COLS - 1 - c, r], [c, ROWS - r], [COLS - 1 - c, ROWS - r],
  ]);
}

/** Czy z każdego wolnego kafla da się dojść wszędzie. */
function connected(grid: Grid, flow: FlowField): boolean {
  flow.build(grid, 15.5 * TILE, 8 * TILE);
  for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
    for (let c = FLOOR.c0; c <= FLOOR.c1; c++) if (!grid.isSolid(c, r) && flow.at(c, r) < 0) return false;
  return true;
}

/** Pasy między drzwiami i środek komnaty zostają wolne: tędy się wchodzi i tu leżą nagrody. */
const inLane = (c: number, r: number): boolean => (c >= 12 && c <= 17) || (r >= 6 && r <= 9);

/** Stawia przeszkody z układu, a potem meble, rzeczy do rozbicia i drobiazgi zależnie od motywu. */
export function furnish(rng: Rng, themeId: ThemeId, layout: readonly [number, number][], chest: 'chest' | 'strongbox' | null): PropSpot[] {
  const theme = THEMES[themeId], props: PropSpot[] = [];
  const grid = new Grid([]), flow = new FlowField();
  const taken = new Set<number>();
  const free = (c: number, r: number, w: number) => {
    for (let i = 0; i < w; i++)
      if (c + i < FLOOR.c0 || c + i > FLOOR.c1 || r < FLOOR.r0 || r > FLOOR.r1 || taken.has(r * COLS + c + i)) return false;
    return true;
  };
  const put = (kind: PropKind, c: number, r: number, lanes = false): boolean => {
    const { w, solid } = PROPS[kind];
    if (!free(c, r, w)) return false;
    for (let i = 0; i < w; i++) if (!lanes && inLane(c + i, r)) return false;
    if (solid) {
      for (let i = 0; i < w; i++) grid.set(c + i, r, true);
      if (!connected(grid, flow)) {
        for (let i = 0; i < w; i++) grid.set(c + i, r, false);
        return false;
      }
    }
    for (let i = 0; i < w; i++) taken.add(r * COLS + c + i);
    props.push({ kind, c, r });
    return true;
  };
  /** Kilka prób postawienia w losowym miejscu; zwraca kafel albo null. */
  const scatter = (kind: PropKind, pick: () => [number, number]): [number, number] | null => {
    for (let i = 0; i < 12; i++) { const [c, r] = pick(); if (put(kind, c, r)) return [c, r]; }
    return null;
  };
  const anywhere = (): [number, number] => [rng.int(FLOOR.c0, FLOOR.c1), rng.int(FLOOR.r0, FLOOR.r1)];
  const byWall = (): [number, number] => rng.chance(0.5)
    ? [rng.int(FLOOR.c0, FLOOR.c1), rng.pick([FLOOR.r0, FLOOR.r1])]
    : [rng.pick([FLOOR.c0, FLOOR.c1]), rng.int(FLOOR.r0, FLOOR.r1)];

  const block = rng.pick(theme.blocks);
  for (const [c, r] of layout) put(rng.chance(0.75) ? block : rng.pick(theme.blocks), c, r, true);
  // Skrzynia stoi przy ścianie, w rogu komnaty.
  if (chest) scatter(chest, () => [rng.pick([rng.int(2, 9), rng.int(20, 27)]), FLOOR.r0]);
  for (const kind of theme.wall) scatter(kind, () => [rng.int(FLOOR.c0, FLOOR.c1 - 1), FLOOR.r0]);
  for (const kind of theme.big) scatter(kind, anywhere);
  for (let n = rng.int(...theme.groups); n > 0; n--) {
    const at = scatter(rng.pick(theme.breakable), byWall);
    if (!at) continue;
    for (let i = rng.int(0, 3); i > 0; i--) put(rng.pick(theme.breakable), at[0] + rng.int(-1, 1), at[1] + rng.int(-1, 1));
  }
  if (rng.chance(theme.kegs)) for (let n = rng.int(1, 2); n > 0; n--) scatter('keg', anywhere);
  if (rng.chance(theme.spikes))
    for (let n = rng.int(2, 3); n > 0; n--) {
      const at = scatter('spikes', anywhere);
      if (at) { put('spikes', at[0] + 1, at[1]); if (rng.chance(0.5)) { put('spikes', at[0], at[1] + 1); put('spikes', at[0] + 1, at[1] + 1); } }
    }
  for (let n = rng.int(3, 6); n > 0; n--) scatter(rng.pick(theme.floor), anywhere);
  return props;
}

function weighted<K extends string>(rng: Rng, weights: Record<K, number>): K {
  const keys = Object.keys(weights) as K[];
  let roll = rng.next() * keys.reduce((a, k) => a + weights[k], 0);
  return keys.find((k) => (roll -= weights[k]) < 0) ?? keys[0];
}

function makeWaves(rng: Rng, depth: number): EnemyKind[][] {
  let budget = waveBudget(depth);
  const pool: EnemyKind[] = depth <= 1 ? ['skeleton', 'skeleton', 'cultist'] : ['skeleton', 'skeleton', 'cultist', 'ghoul'];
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

function tryGenerate(rng: Rng, seed: number): Dungeon | null {
  const rooms: Room[] = [];
  const at = (gx: number, gy: number) => rooms.find((r) => r.gx === gx && r.gy === gy);
  const add = (gx: number, gy: number, depth: number): Room => {
    const room: Room = {
      id: rooms.length, gx, gy, depth, kind: 'fight', seed: rng.int(1, 1e9),
      doors: {}, theme: 'hall', mood: 'lit', props: [], waves: [], visited: false, cleared: false, decals: [], pickups: [], reward: null, bonus: null,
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
    // Najwyżej jeden sąsiad: loch jest drzewem, a mapa pozostaje czytelna.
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
  rng.shuffle(WEAPON_IDS.filter((id) => id !== 'sword')).slice(0, START_WEAPONS)
    .forEach((id, i) => rooms[0].pickups.push({ kind: 'weapon', id, offer: true, x: 100 + i * 140, y: 104 }));
  last.kind = 'final';
  last.waves = FINAL_WAVES.map((w) => [...w]);
  last.theme = 'shrine';
  last.props = mirrorLayout([[7, 5]]).map(([c, r]) => ({ kind: 'pillar', c, r }));
  for (const [c, r] of [[2, 3], [27, 3], [2, 12], [27, 12]]) last.props.push({ kind: 'brazier', c, r });

  // Nagrody główne. Skarb leży najchętniej w ślepym zaułku, żeby opłacało się zbaczać z drogi.
  const fights = rng.shuffle(rooms.filter((r) => r.kind === 'fight'));
  fights.sort((a, b) => Object.keys(a.doors).length - Object.keys(b.doors).length);
  for (const room of fights.splice(0, ARTIFACT_ROOMS)) room.reward = 'artifact';
  const strongbox = fights.shift()!;
  // Zaklęcia są blisko startu, żeby długo się nimi cieszyć.
  fights.sort((a, b) => a.depth - b.depth);
  for (const room of fights.splice(0, SPELL_ROOMS)) room.reward = 'spell';
  if (rng.chance(WEAPON_ROOM_CHANCE)) fights.pop()!.reward = 'weapon';
  // Zostają komnaty bez głównej nagrody: pierwsza na pewno daje klucz do okutej skrzyni, reszta czasem coś drobnego.
  const chests = new Map<Room, 'chest' | 'strongbox'>([[strongbox, 'strongbox']]);
  fights.forEach((room, i) => {
    if (i === 0) room.bonus = 'key';
    else if (rng.chance(BONUS_CHANCE)) room.bonus = weighted(rng, BONUS_LOOT);
  });
  if (rng.chance(BONUS_CHANCE)) strongbox.bonus = weighted(rng, BONUS_LOOT);
  for (const room of rooms) if (room.kind === 'fight' && room !== strongbox && rng.chance(CHEST_CHANCE)) chests.set(room, 'chest');

  const layouts = rng.shuffle(LAYOUTS.map((_, i) => i));
  const themes = rng.shuffle(Object.keys(THEMES) as ThemeId[]);
  for (const room of rooms) {
    if (room.kind !== 'fight') continue;
    room.theme = themes[room.id % themes.length];
    room.mood = rng.pick(['lit', 'lit', 'dark', 'dark', 'misty']);
    room.props = furnish(rng, room.theme, mirrorLayout(LAYOUTS[layouts[room.id % layouts.length]]), chests.get(room) ?? null);
    room.waves = makeWaves(rng, room.depth);
  }
  return { seed, rooms };
}

export function generateDungeon(seed: number): Dungeon {
  const rng = new Rng(seed);
  for (;;) {
    const d = tryGenerate(rng, seed);
    if (d) return d;
  }
}

export { LAYOUTS };
