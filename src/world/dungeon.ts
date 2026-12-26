import { Rng } from '../core/rng';
import { ENEMIES, FINAL_WAVES, ROOM_COUNT, waveBudget, type EnemyKind } from '../data/balance';
import { ARTIFACT_ROOMS, type ArtifactId } from '../data/artifacts';
import type { SpellId } from '../data/spells';
import { START_WEAPONS, WEAPON_IDS, type WeaponId } from '../data/weapons';
import { COLS, DIRS, ROWS, type Dir } from './grid';

export type RoomKind = 'start' | 'fight' | 'final';
export type Decal = { x: number; y: number; kind: 'blood' | 'bone' | 'ichor' | 'scorch'; seed: number };
/** Rodzaj nagrody za oczyszczenie komnaty; za każdym razem do wyboru jest kilka sztuk. */
export type Reward = 'artifact' | 'weapon' | 'spell';
export type ItemId = ArtifactId | WeaponId | SpellId;
export type PickupSpot =
  | { kind: 'heart'; x: number; y: number }
  /** offer: wzięcie jednego przedmiotu usuwa pozostałe z tej samej oferty. */
  | { kind: Reward; id: ItemId; offer: boolean; x: number; y: number; /** Ładunki porzuconego zaklęcia. */ charge?: number };

export interface Room {
  id: number;
  gx: number;
  gy: number;
  kind: RoomKind;
  depth: number;
  seed: number;
  doors: Partial<Record<Dir, number>>;
  obstacles: [number, number][];
  waves: EnemyKind[][];
  visited: boolean;
  cleared: boolean;
  /** Ślady walki i leżące przedmioty zostają po wyjściu z komnaty. */
  decals: Decal[];
  pickups: PickupSpot[];
  reward: Reward | null;
}

export interface Dungeon {
  seed: number;
  rooms: Room[];
}

export const SPELL_ROOMS = 2;
const WEAPON_ROOM_CHANCE = 0.6;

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
];

export function mirrorLayout(quarter: readonly [number, number][]): [number, number][] {
  return quarter.flatMap(([c, r]): [number, number][] => [
    [c, r], [COLS - 1 - c, r], [c, ROWS - r], [COLS - 1 - c, ROWS - r],
  ]);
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
      doors: {}, obstacles: [], waves: [], visited: false, cleared: false, decals: [], pickups: [], reward: null,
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
  if (last.depth < 3 || last.depth > 5) return null;

  rooms[0].kind = 'start';
  rooms[0].cleared = true;
  rng.shuffle(WEAPON_IDS.filter((id) => id !== 'sword')).slice(0, START_WEAPONS)
    .forEach((id, i) => rooms[0].pickups.push({ kind: 'weapon', id, offer: true, x: 100 + i * 140, y: 104 }));
  last.kind = 'final';
  last.waves = FINAL_WAVES.map((w) => [...w]);
  last.obstacles = mirrorLayout([[7, 5]]);

  const layouts = rng.shuffle(LAYOUTS.map((_, i) => i));
  for (const room of rooms) {
    if (room.kind !== 'fight') continue;
    room.obstacles = mirrorLayout(LAYOUTS[layouts[room.id % layouts.length]]);
    room.waves = makeWaves(rng, room.depth);
  }
  // Skarby najchętniej leżą w ślepych zaułkach, żeby opłacało się zbaczać z drogi.
  const fights = rng.shuffle(rooms.filter((r) => r.kind === 'fight'));
  fights.sort((a, b) => Object.keys(a.doors).length - Object.keys(b.doors).length);
  for (const room of fights.splice(0, ARTIFACT_ROOMS)) room.reward = 'artifact';
  // Zaklęcia są blisko startu, żeby długo się nimi cieszyć; ostatnia komnata nie zawsze coś daje.
  fights.sort((a, b) => a.depth - b.depth);
  fights.forEach((room, i) => { room.reward = i < SPELL_ROOMS ? 'spell' : rng.chance(WEAPON_ROOM_CHANCE) ? 'weapon' : null; });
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
