import { describe, expect, it } from 'vitest';
import { ENEMIES, LONGEST, waveChances, type EnemyKind } from '../../src/data/balance';
import { ARENA } from '../../src/data/arena';
import { ATTACKS } from '../../src/data/bosses';
import { FLOORS, READERS } from '../../src/data/floors';
import { SECRET_IDS, type SecretId } from '../../src/data/secrets';
import { ARTIFACT_PRICE, WARES, type Ware } from '../../src/data/shop';
import { Rng } from '../../src/core/rng';
import { HEART_OF } from '../../src/world/secrets';
import { stockShop } from '../../src/world/shop';
import { LOOKS, PROPS, type PropKind } from '../../src/data/props';
import { SCHOOLS, WEAPON_IDS, WEAPONS } from '../../src/data/weapons';
import { ARTIFACT_IDS, POOLS } from '../../src/data/artifacts';
import { TRAIT_MAX, TRAITS, traitsOf } from '../../src/data/traits';
import { CURSE_IDS } from '../../src/data/curses';
import { arenaWaves } from '../../src/world/arena';
import { addGuest, shutOther, stockGuest } from '../../src/world/bargains';
import { Deck } from '../../src/world/deck';
import { breakThrough, doorLook, generateDungeon, isHole, onStand, placeStands, stockArmory, type Room } from '../../src/world/dungeon';
import { course, spouts } from '../../src/world/channels';
import { torchSpots } from '../../src/world/lining';
import { expand, FLOOR_PLANS, flipX, flipY, GRIMOIRE_PLANS, OWN_PLANS, PLAN_H, PLAN_W } from '../../src/world/rooms';
import { mapCells } from '../../src/world/map';
import { castAgain, placeTables } from '../../src/world/rites';
import { GAINS, POOL, spoils, type Loose } from '../../src/data/loot';
import { PENANCE, penanceArtifact, penanceChance, penanceCost } from '../../src/data/rites';
import { COLS, DIRS, ENTRY, FlowField, FLOOR, Grid, heading, TILE, type Dir } from '../../src/world/grid';

const dirs = Object.keys(DIRS) as Dir[];
/** A dungeon of a single arena. */
function court(): { arena: Room; rooms: Room[] } {
  const arena = { ...generateDungeon(1, 1).rooms.find((r) => r.kind === 'final')!, id: 0, gx: 2, gy: 2, doors: {} };
  return { arena, rooms: [arena] };
}
const tileAt = (x: number, y: number): [number, number] => [Math.floor(x / TILE), Math.floor(y / TILE)];
const drawings = import.meta.glob('../../assets/gfx/props/*.png');
const pictures = import.meta.glob('../../assets/gfx/{props,items,dungeon,characters,bosses,effects}/*.png');

/** Free tiles that cannot be reached from the north door, grouped into sealed pockets. */
function pockets(grid: Grid): number[][] {
  const flow = new FlowField(), seen = new Set<number>(), out: number[][] = [];
  flow.build(grid, ENTRY.n.x, ENTRY.n.y - 3);
  for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
    for (let c = FLOOR.c0; c <= FLOOR.c1; c++) {
      if (grid.isSolid(c, r) || flow.at(c, r) >= 0 || seen.has(r * COLS + c)) continue;
      const inside = new FlowField();
      inside.build(grid, (c + 0.5) * TILE, (r + 0.5) * TILE);
      const tiles = [...inside.dist.keys()].filter((i) => inside.dist[i] >= 0);
      tiles.forEach((i) => seen.add(i));
      out.push(tiles);
    }
  return out;
}
/** Whether one can stand next to a tile, coming from the doors. */
function touchable(grid: Grid, c: number, r: number): boolean {
  const flow = new FlowField();
  flow.build(grid, ENTRY.n.x, ENTRY.n.y - 3);
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => flow.at(c + dc, r + dr) >= 0);
}
const tileOf = (x: number, y: number): number => Math.floor(y / TILE) * COLS + Math.floor(x / TILE);

describe('dungeon generator', () => {
  it('builds a valid, fully connected dungeon for 1000 seeds', () => {
    const sizes = FLOORS.map(() => new Set<number>()), grimoires = FLOORS.map(() => [0, 0]);
    for (let seed = 1; seed <= 1000; seed++) {
      const floor = seed % FLOORS.length, { rooms } = generateDungeon(seed, floor);
      const fights = rooms.filter((r) => r.kind === 'fight').length, [fewest, most] = FLOORS[floor].rooms;
      expect(rooms).toHaveLength(fights + 5);
      expect(fights >= fewest && fights <= most).toBe(true);
      sizes[floor].add(fights);
      // The map window has room for seven columns and five rows
      const span = (all: number[]) => Math.max(...all) - Math.min(...all) + 1;
      expect(span(rooms.map((r) => r.gx))).toBeLessThanOrEqual(7);
      expect(span(rooms.map((r) => r.gy))).toBeLessThanOrEqual(5);
      expect(rooms.filter((r) => r.kind === 'final')).toHaveLength(1);
      expect(new Set(rooms.map((r) => `${r.gx},${r.gy}`)).size).toBe(rooms.length);
      const seen = new Set([0]);
      const queue = [0];
      while (queue.length) {
        const room = rooms[queue.pop()!];
        for (const d of dirs) {
          const to = room.doors[d];
          if (to === undefined) continue;
          const other = rooms[to];
          expect(other.doors[DIRS[d].opposite]).toBe(room.id);
          expect([other.gx - room.gx, other.gy - room.gy]).toEqual([DIRS[d].dx, DIRS[d].dy]);
          if (!seen.has(to)) { seen.add(to); queue.push(to); }
        }
      }
      // Everything but the hidden room can be reached through doors
      const secret = rooms.find((r) => r.kind === 'secret')!, around = dirs.map((dir) => [dir, rooms.find((r) => r.gx === secret.gx + DIRS[dir].dx && r.gy === secret.gy + DIRS[dir].dy)] as const).filter(([, r]) => r);
      expect(seen.size).toBe(rooms.length - 1);
      expect(seen.has(secret.id)).toBe(false);
      // Every wall between it and a room next to it is cracked on both sides, only the hall of the boss is too solid, and there is no way in yet
      const behind = around.filter(([, r]) => r!.kind !== 'final');
      expect(secret).toMatchObject({ cleared: true, doors: {} });
      expect(secret.cracks).toEqual(Object.fromEntries(behind.map(([dir, r]) => [dir, r!.id])));
      for (const r of rooms) if (r !== secret) expect(r.cracks).toEqual(Object.fromEntries(behind.filter(([, next]) => next === r).map(([dir]) => [DIRS[dir].opposite, secret.id])));
      for (const r of rooms) for (const dir of Object.keys(r.cracks) as Dir[]) expect(r.doors[dir]).toBeUndefined();
      // One of them at least is easy to find: in an ordinary fight, and not at the bottom
      expect(behind.some(([dir, r]) => dir !== 'n' && r!.kind === 'fight' && !r!.reward && !r!.locked)).toBe(true);
      const final = rooms.find((r) => r.kind === 'final')!;
      expect(Object.keys(final.doors)).toHaveLength(1);
      // The boss gate is on both sides of one passage and nowhere else
      const gates = rooms.filter((r) => r.bossDoor);
      expect(gates).toHaveLength(1);
      expect(gates[0].doors[gates[0].bossDoor!]).toBe(final.id);
      // Special rooms have gates of their own, the same on both sides of the passage. Nothing gives away the hidden room
      for (const r of rooms) for (const dir of dirs) {
        const next = rooms[r.doors[dir]!];
        if (!next) continue;
        const own = (x: Room) => (x.kind === 'armory' || x.kind === 'shop' || x.kind === 'arena' ? x.kind : x.reward === 'spell' ? 'grimoire' : null);
        expect(doorLook(r, dir)).toBe([r, next].some((x) => x.kind === 'final') ? 'boss' : own(r) ?? own(next) ?? 'plain');
      }
      expect(secret.signs).toEqual({});
      // Nobody walks through a special room on the way to another one
      for (const r of rooms) if (r.reward) expect(Object.keys(r.doors)).toHaveLength(1);
      const rewards = (kind: string) => rooms.filter((r) => r.reward === kind);
      // One armory per floor: a peaceful dead end
      const armories = rooms.filter((r) => r.kind === 'armory');
      expect(armories).toHaveLength(1);
      expect(Object.keys(armories[0].doors)).toHaveLength(1);
      // On the first floor it is right next to the start
      if (floor === 0) expect(Object.values(armories[0].doors)).toEqual([rooms[0].id]);
      expect(armories[0]).toMatchObject({ cleared: true, waves: [], reward: null });
      // One shop per floor, just as peaceful
      const shops = rooms.filter((r) => r.kind === 'shop');
      expect(shops).toHaveLength(1);
      expect(Object.keys(shops[0].doors)).toHaveLength(1);
      expect(shops[0]).toMatchObject({ cleared: true, waves: [], reward: null });
      // Special rooms are open on the first floor and locked below
      for (const r of rooms) expect(r.locked).toBe(floor > 0 && (r.kind === 'armory' || r.kind === 'shop' || r.reward === 'spell'));
      // Everybody finds a spell on the first floor; further down it takes some luck.
      if (floor === 0) expect(rewards('spell')).toHaveLength(1);
      else grimoires[floor][rewards('spell').length]++;
      expect(rooms.filter((r) => r.reward).every((r) => r.kind === 'fight')).toBe(true);
      expect(rooms[0].pickups).toEqual([]);
      for (const r of rooms) if (r.kind === 'fight') expect(r.waves.flat().length).toBeGreaterThan(1);
    }
    // Every size from the range comes up
    FLOORS.forEach(({ rooms: [fewest, most] }, floor) => expect(sizes[floor].size).toBe(most - fewest + 1));
    for (const [without, one, ...more] of grimoires.slice(1)) {
      expect(one / (without + one)).toBeGreaterThan(0.45);
      expect(one / (without + one)).toBeLessThan(0.75);
      expect(more).toEqual([]);
    }
  });

  it('an arena comes only when asked for: a dead end without a key, off the way to the boss', () => {
    const sides = new Set<string>();
    for (let seed = 1; seed <= 600; seed++) {
      const floor = seed % FLOORS.length, { rooms } = generateDungeon(seed, floor, [], ['arena']), courts = rooms.filter((r) => r.kind === 'arena');
      expect(generateDungeon(seed, floor).rooms.some((r) => r.kind === 'arena')).toBe(false);
      expect(courts).toHaveLength(1);
      const [room] = courts, [door, ...more] = Object.keys(room.doors) as Dir[];
      expect(more).toEqual([]);
      sides.add(door);
      expect(room).toMatchObject({ cleared: true, locked: false, reward: null, pickups: [], theme: 'hall' });
      // It takes the place of no fight
      const fights = rooms.filter((r) => r.kind === 'fight').length, [fewest, most] = FLOORS[floor].rooms;
      expect(rooms).toHaveLength(fights + 6);
      expect(fights >= fewest && fights <= most).toBe(true);
      // Two enemies at first, one more in every wave, and nobody from another floor
      expect(room.waves.map((w) => w.length)).toEqual([2, 3, 4, 5, 6]);
      for (const kind of room.waves.flat()) expect(FLOORS[floor].late).toContain(kind);
      for (const wave of room.waves) for (const kind of wave) { const def = ENEMIES[kind]; if ('most' in def) expect(wave.filter((k) => k === kind).length).toBeLessThanOrEqual(def.most); }
      // One can walk up to the bell and to the cage, and the way in is free
      const grid = new Grid();
      for (const p of room.props) for (let i = 0; i < PROPS[p.kind].w; i++) if (PROPS[p.kind].solid) grid.set(p.c + i, p.r, true);
      const flow = new FlowField(), cage = onStand(room.props.find((p) => p.kind === 'prizecage')!), at = (x: number, y: number) => flow.at(Math.floor(x / TILE), Math.floor((y - 3) / TILE));
      expect(grid.boxHits(ENTRY[door].x, ENTRY[door].y - 3, 4, 3)).toBe(false);
      flow.build(grid, ENTRY[door].x, ENTRY[door].y - 3);
      expect(at(cage.x, cage.y)).toBeGreaterThan(0);
      expect(at(240, 140)).toBeGreaterThan(0);
      expect(pockets(grid)).toEqual([]);
    }
    expect(sides.size).toBe(4);
  });

  it('the melting vat and the Iron Maiden stand in dead ends without a key, within reach from every side', () => {
    const sides = { vat: new Set<string>(), penance: new Set<string>() };
    for (let seed = 1; seed <= 400; seed++) {
      const floor = 1 + (seed % (FLOORS.length - 1)), { rooms } = generateDungeon(seed, floor, [], ['arena', 'vat', 'penance']);
      for (const kind of ['vat', 'penance'] as const) {
        const found = rooms.filter((r) => r.kind === kind), [room] = found, [door, ...more] = Object.keys(room.doors) as Dir[];
        expect([found.length, more.length]).toEqual([1, 0]);
        sides[kind].add(door);
        expect(room).toMatchObject({ cleared: true, locked: false, reward: null, pickups: [], waves: [] });
        expect(doorLook(room, door)).toBe(kind);
        expect(doorLook(rooms[room.doors[door]!], DIRS[door].opposite)).toBe(kind);
        if (kind === 'vat') { placeTables(room, 2 + (seed % 2)); castAgain(room, POOLS.armory.slice(0, 2 + (seed % 2))); expect(room.pickups).toHaveLength(2 + (seed % 2)); }
        const grid = new Grid(), used = new Set<string>(), flow = new FlowField(), thing = room.props.find((p) => p.kind === (kind === 'vat' ? 'vat' : 'maiden'))!;
        for (const p of room.props) for (let i = 0; i < PROPS[p.kind].w; i++) {
          expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
          used.add(`${p.c + i},${p.r}`);
          if (PROPS[p.kind].solid) grid.set(p.c + i, p.r, true);
        }
        expect(pockets(grid)).toEqual([]);
        expect(grid.boxHits(ENTRY[door].x, ENTRY[door].y - 3, 4, 3)).toBe(false);
        flow.build(grid, ENTRY[door].x, ENTRY[door].y - 3);
        expect(flow.at(thing.c + 1, thing.r + 1)).toBeGreaterThan(0);
        for (const p of room.pickups) expect(flow.at(...tileAt(p.x, p.y))).toBeGreaterThan(0);
      }
      expect(rooms.filter((r) => r.kind === 'fight').length).toBeGreaterThanOrEqual(FLOORS[floor].rooms[0]);
    }
    expect([sides.vat.size, sides.penance.size]).toEqual([4, 4]);
  });

  it('penance costs more after a while, and gives artifacts more and more often, but never all the time', () => {
    expect([0, 1, 2, 3, 9].map(penanceCost)).toEqual([1, 1, 2, 2, 2]);
    expect([1, 2, 6, 7, 20].map((n) => Math.round(penanceArtifact(n) * 100))).toEqual([5, 9, 25, 25, 25]);
    expect([0, 1, 2, 3].map((floor) => penanceChance(floor, 0))).toEqual([0, 0.15, 0.15, 0.15]);
    expect(penanceChance(3, 2)).toBeCloseTo(0.45);
    expect(Object.keys(PENANCE.trifles).filter((kind) => kind !== 'nothing' && GAINS[kind as Loose].heal)).toEqual([]);
  });

  it('the arena gets harder with every wave', () => {
    const rng = new Rng(11);
    FLOORS.forEach((_, floor) => {
      const mean = ARENA.waves.map(() => 0);
      for (let i = 0; i < 400; i++) arenaWaves(rng, floor).forEach((wave, n) => { mean[n] += wave.reduce((sum, kind) => sum + ENEMIES[kind].cost, 0) / wave.length / 400; });
      for (let n = 1; n < mean.length; n++) expect(mean[n]).toBeGreaterThanOrEqual(mean[n - 1] - 0.05);
      expect(mean[4]).toBeGreaterThan(mean[0] + 0.3);
    });
  });

  it('a blast opens one wall of the hidden room on both sides, and the others wait for their own', () => {
    let more = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { rooms } = generateDungeon(seed, seed % FLOORS.length, [], ['arena']), secret = rooms.find((r) => r.kind === 'secret')!, cracks = Object.entries(secret.cracks) as [Dir, number][];
      if (cracks.length > 1) more++;
      cracks.forEach(([dir, to], i) => {
        const next = rooms[to], back = DIRS[dir].opposite;
        next.locked = true;
        // From one side or from the other, it is the same
        if (i % 2) breakThrough(rooms, secret, dir); else breakThrough(rooms, next, back);
        expect([secret.doors[dir], next.doors[back], next.hole, next.locked]).toEqual([next.id, secret.id, back, false]);
        expect([isHole(secret, dir), isHole(next, back), doorLook(secret, dir), doorLook(next, back)]).toEqual([true, true, 'plain', 'plain']);
        expect(next.cracks).toEqual({});
        expect(Object.keys(secret.cracks)).toHaveLength(cracks.length - i - 1);
      });
    }
    expect(more).toBeGreaterThan(5);
  });

  it('two gates fit into the hall of every boss that has guests, and one closes when the hero walks into the other', () => {
    let near = 0;
    for (let seed = 1; seed <= 600; seed++) for (const floor of [1, 2]) {
      const { rooms } = generateDungeon(seed, floor, [], seed % 2 ? ['arena', 'penance'] : []), hall = rooms.find((r) => r.kind === 'final')!, secret = rooms.find((r) => r.kind === 'secret')!;
      const sides = (['witch', 'cleric'] as const).map((kind) => addGuest(rooms, hall, kind)!), [mine, other] = seed % 3 ? sides : [sides[1], sides[0]];
      expect(new Set(sides).size).toBe(2);
      expect(sides).not.toContain(null);
      const room = rooms[hall.doors[mine]!], lost = rooms[hall.doors[other]!], whose = lost.kind;
      expect(lost.seed).not.toBe(room.seed);
      expect([doorLook(hall, mine), doorLook(hall, other)]).toEqual([room.kind, whose]);
      const way = (Object.entries(lost.cracks) as [Dir, number][])[0];
      if (way) { near++; if (seed % 2) breakThrough(rooms, lost, way[0]); }
      expect(shutOther(rooms, room)).toBe(whose);
      expect([hall.shut, lost.cracks, Object.keys(lost.doors)]).toEqual([other, {}, [DIRS[other].opposite]]);
      expect([...Object.values(secret.cracks), ...Object.values(secret.doors)]).not.toContain(lost.id);
      const cell = (r: Room) => mapCells(rooms, hall).find((c) => c.room === r)!;
      hall.visited = true;
      expect([cell(room).locked, cell(lost).locked]).toEqual([false, true]);
    }
    expect(near).toBeGreaterThan(5);
    // With one gate there is nothing to close
    const { arena, rooms } = court();
    addGuest(rooms, arena, 'witch');
    expect([shutOther(rooms, rooms.at(-1)!), arena.shut]).toEqual([null, undefined]);
  });

  it('nothing stands behind a cracked wall of a special room', () => {
    let north = 0;
    for (let seed = 1; seed <= 1500; seed++) for (const room of generateDungeon(seed, 3, [], ['arena', 'vat', 'penance']).rooms) {
      const cracks = Object.keys(room.cracks) as Dir[];
      if (!cracks.length || room.kind === 'secret') continue;
      const grid = new Grid();
      for (const [c, r] of room.pits) grid.dig(c, r);
      for (const p of room.props) if (PROPS[p.kind].solid && !PROPS[p.kind].breaks) for (let i = 0; i < PROPS[p.kind].w; i++) grid.set(p.c + i, p.r, true);
      if (room.kind === 'arena' && cracks.includes('n')) north++;
      for (const d of [...cracks, ...Object.keys(room.doors) as Dir[]]) if (grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)) throw new Error(`seed ${seed}: ${room.kind} is blocked at ${d}`);
    }
    expect(north).toBeGreaterThan(0);
  });

  it('a guest room that grows next to a hidden one has a cracked wall as well', () => {
    let met = 0;
    for (let seed = 1; seed <= 1500; seed++) {
      const { rooms } = generateDungeon(seed, 1), final = rooms.find((r) => r.kind === 'final')!, secret = rooms.find((r) => r.kind === 'secret')!;
      if (!addGuest(rooms, final, seed % 2 ? 'witch' : 'cleric')) continue;
      const guest = rooms.at(-1)!, [dir] = (Object.entries(DIRS) as [Dir, (typeof DIRS)[Dir]][]).find(([, d]) => secret.gx + d.dx === guest.gx && secret.gy + d.dy === guest.gy) ?? [];
      expect(guest.cracks).toEqual(dir ? { [DIRS[dir].opposite]: secret.id } : {});
      if (!dir) continue;
      met++;
      expect(secret.cracks[dir]).toBe(guest.id);
      const grid = new Grid(), at = ENTRY[DIRS[dir].opposite];
      for (const p of guest.props) if (PROPS[p.kind].solid && !PROPS[p.kind].breaks) for (let i = 0; i < PROPS[p.kind].w; i++) grid.set(p.c + i, p.r, true);
      expect(grid.boxHits(at.x, at.y - 3, 4, 3)).toBe(false);
    }
    expect(met).toBeGreaterThan(5);
  });

  it('every hidden room can be walked through, whatever hides in it', () => {
    const met = new Map<string, number>();
    for (let seed = 1; seed <= 900; seed++) {
      const { rooms } = generateDungeon(seed, seed % FLOORS.length), room = rooms.find((r) => r.kind === 'secret')!;
      met.set(room.plan, (met.get(room.plan) ?? 0) + 1);
      const grid = new Grid(), used = new Set<string>();
      for (const p of room.props) for (let i = 0; i < PROPS[p.kind].w; i++) {
        expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
        used.add(`${p.c + i},${p.r}`);
        if (PROPS[p.kind].solid && !PROPS[p.kind].breaks) grid.set(p.c + i, p.r, true);
      }
      if (pockets(grid).length) throw new Error(`${room.plan}: sealed tiles`);
      for (const at of [...room.pickups, ...room.sleepers]) expect(grid.boxHits(at.x, at.y - 3, 4, 3)).toBe(false);
      for (const d of dirs) if (d !== 'n' || room.cracks.n !== undefined) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
      // Whoever comes in from the north has two free tiles before them
      if (room.cracks.n !== undefined) expect(room.props.filter((p) => PROPS[p.kind].solid && p.r < 4 && p.c + PROPS[p.kind].w > 14 && p.c < 16)).toEqual([]);
      const heart = HEART_OF[room.plan as SecretId];
      if (heart) expect(touchable(grid, room.props.find((p) => p.kind === heart)!.c, room.props.find((p) => p.kind === heart)!.r)).toBe(true);
      if (room.plan === 'mimic') expect(room.props.filter((p) => p.holds === 'mimic')).toHaveLength(1);
      if (room.plan === 'jars') expect(room.props.filter((p) => p.holds === 'foe')).toHaveLength(1);
      if (room.plan === 'chests') expect(room.props.filter((p) => p.kind === 'chest').length).toBeGreaterThan(0);
      if (room.plan === 'lair') expect(room.sleepers.length).toBeGreaterThanOrEqual(3);
    }
    expect([...met.keys()].sort()).toEqual([...SECRET_IDS].sort());
    expect(Math.min(...met.values())).toBeGreaterThan(20);
    // Never the same one twice in a run
    for (let seed = 1; seed <= 60; seed++) expect(generateDungeon(seed, 1, SECRET_IDS.slice(1)).rooms.find((r) => r.kind === 'secret')!.plan).toBe(SECRET_IDS[0]);
  });

  it('furnishings do not block the way, the doors or each other, and only stashes are sealed', () => {
    let boxes = 0, kinds = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const { rooms } = generateDungeon(seed, seed % FLOORS.length);
      const locked = rooms.flatMap((r) => r.props).filter((p) => p.kind === 'strongbox');
      expect(locked).toHaveLength(1);
      boxes += rooms.flatMap((r) => r.props).filter((p) => p.kind === 'chest').length;
      for (const room of rooms) {
        const grid = new Grid(), used = new Set<string>();
        for (const [c, r] of room.pits) { grid.dig(c, r); used.add(`${c},${r}`); }
        // Nothing stands in a channel or on a vent
        for (const [c, r] of [...room.channels ?? [], ...room.vents ?? []]) used.add(`${c},${r}`);
        for (const p of room.props) {
          kinds.add(p.kind);
          // What stands on the counter or hangs on the wall is in nobody's way
          if (!PROPS[p.kind].raised) for (let i = 0; i < PROPS[p.kind].w; i++) {
            expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
            used.add(`${p.c + i},${p.r}`);
            // Barrels and crates break from any hit, so they never seal anything
            if (PROPS[p.kind].solid && !PROPS[p.kind].breaks) grid.set(p.c + i, p.r, true);
          }
        }
        for (const tiles of pockets(grid)) {
          const loot = room.pickups.filter((p) => tiles.includes(tileOf(p.x, p.y)));
          if (!loot.length) throw new Error(`seed ${seed}, room ${room.id} (${room.plan}): sealed empty tile ${tiles[0] % COLS},${Math.floor(tiles[0] / COLS)}`);
          for (const { kind } of loot) expect(POOL[kind as Loose]).toBeLessThan(POOL.bomb!);
        }
        for (const p of room.props) if (p.kind === 'chest' || p.kind === 'strongbox') expect(touchable(grid, p.c, p.r)).toBe(true);
        for (const d of dirs) if (room.kind !== 'secret' || d !== 'n' || room.cracks.n !== undefined) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
      }
    }
    expect(boxes / 400).toBeGreaterThan(1.5);
    // An arena is not on every floor, the rooms of the Witch and the Cleric come later, and stands are set up when the hero walks into the armory, the Grimoire or the shop
    const guests = (['witch', 'cleric'] as const).flatMap((kind) => { const { arena, rooms } = court(); addGuest(rooms, arena, kind); return rooms.at(-1)!.props.map((p) => p.kind); });
    const bell = Array.from({ length: 40 }, (_, seed) => generateDungeon(seed + 1, 0, [], ['arena']).rooms.find((r) => r.kind === 'arena')!.props.map((p) => p.kind)).flat();
    const rites = Array.from({ length: 20 }, (_, seed) => generateDungeon(seed + 1, 3, [], ['vat', 'penance']).rooms.filter((r) => r.kind === 'vat' || r.kind === 'penance')).flat(2).flatMap((r) => r.props.map((p) => p.kind));
    expect([...new Set([...kinds, ...guests, ...bell, ...rites, 'pedestal', 'lectern', 'cushion', 'rootstand', 'marblestand', 'vattable'])].sort()).toEqual(Object.keys(PROPS).sort());
  });

  it('the room of the Witch or the Cleric fits on any free side of the arena, and nothing blocks the way in', () => {
    for (const kind of ['witch', 'cleric'] as const) for (const free of dirs) {
      const { arena, rooms } = court();
      for (const d of dirs) if (d !== free) { rooms.push({ ...arena, id: rooms.length, gx: arena.gx + DIRS[d].dx, gy: arena.gy + DIRS[d].dy, doors: {} }); arena.doors[d] = rooms.length - 1; }
      expect(addGuest(rooms, arena, kind)).toBe(free);
      const room = rooms.at(-1)!, grid = new Grid(), used = new Set<string>(), back = DIRS[free].opposite;
      expect([room.kind, room.cleared, room.doors[back], rooms[arena.doors[free]!]]).toEqual([kind, true, arena.id, room]);
      stockGuest(new Rng(7), room, kind, POOLS[kind].slice(0, 3), CURSE_IDS);
      for (const p of room.props) for (let i = 0; i < PROPS[p.kind].w; i++) {
        expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
        used.add(`${p.c + i},${p.r}`);
        if (PROPS[p.kind].solid) grid.set(p.c + i, p.r, true);
      }
      expect(grid.boxHits(ENTRY[back].x, ENTRY[back].y - 3, 4, 3)).toBe(false);
      const flow = new FlowField();
      flow.build(grid, ENTRY[back].x, ENTRY[back].y - 3);
      expect(room.pickups).toHaveLength(3);
      for (const p of room.pickups) expect(flow.at(...tileAt(p.x, p.y + 12))).toBeGreaterThanOrEqual(0);
    }
    // With all sides taken nobody comes
    const { arena, rooms } = court();
    for (const d of dirs) { rooms.push({ ...arena, id: rooms.length, doors: {} }); arena.doors[d] = rooms.length - 1; }
    expect(addGuest(rooms, arena, 'witch')).toBeNull();
  });

  it('the armory shows one, two or three artifacts on pedestals within reach', () => {
    for (let seed = 1; seed <= 30; seed++) for (const count of [1, 2, 3]) {
      const room = generateDungeon(seed, seed % FLOORS.length).rooms.find((r) => r.kind === 'armory')!, grid = new Grid(), used = new Set<string>();
      stockArmory(room, POOLS.armory.slice(0, count));
      expect(room.pickups).toHaveLength(count);
      for (const p of room.props) for (let i = 0; i < PROPS[p.kind].w; i++) {
        expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
        used.add(`${p.c + i},${p.r}`);
        grid.set(p.c + i, p.r, true);
      }
      expect(pockets(grid)).toEqual([]);
      for (const item of room.pickups) expect(grid.boxHits(item.x, item.y - 3, 4, 3)).toBe(false);
      for (const d of dirs) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
    }
  });

  it('the shop sells two artifacts and three different small things, all of them within reach', () => {
    const sold = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const room = generateDungeon(seed, seed % FLOORS.length).rooms.find((r) => r.kind === 'shop')!, grid = new Grid(), used = new Set<string>();
      stockShop(new Rng(seed), room, ['belt', 'fang']);
      const rare = room.pickups.filter((p) => p.kind === 'artifact'), small = room.pickups.filter((p) => p.kind !== 'artifact');
      expect(rare.map((p) => 'id' in p && p.id).sort()).toEqual(['belt', 'fang']);
      for (const p of rare) expect(p.price! >= ARTIFACT_PRICE[0] && p.price! <= ARTIFACT_PRICE[1]).toBe(true);
      expect(new Set(small.map((p) => p.kind)).size).toBe(3);
      for (const p of small) { sold.add(p.kind); expect(p.price).toBe(WARES[p.kind as Ware]); }
      for (const p of room.props) if (!PROPS[p.kind].raised) for (let i = 0; i < PROPS[p.kind].w; i++) {
        expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
        used.add(`${p.c + i},${p.r}`);
        grid.set(p.c + i, p.r, true);
      }
      expect(pockets(grid)).toEqual([]);
      for (const at of room.pickups) expect(grid.boxHits(at.x, at.y - 3, 4, 3)).toBe(false);
      for (const d of dirs) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
    }
    expect([...sold].sort()).toEqual(Object.keys(WARES).sort());
  });

  it('the Grimoire is a bright library on every floor, with lecterns within reach', () => {
    const plans = new Set<string>();
    for (let seed = 1; seed <= 240; seed++) for (const count of [2, 3]) {
      const { rooms } = generateDungeon(seed, seed % FLOORS.length), room = rooms.find((r) => r.reward === 'spell');
      expect(rooms.filter((r) => r.theme === 'grimoire')).toEqual(room ? [room] : []);
      if (!room) continue;
      plans.add(room.plan);
      expect(room.mood).toBe('bright');
      expect(room.props.filter((p) => ['bookcase', 'curios', 'ladder', 'scrolls'].includes(p.kind)).length).toBeGreaterThanOrEqual(10);
      expect(room.props.filter((p) => PROPS[p.kind].light).length).toBeGreaterThanOrEqual(6);
      const stands = placeStands(room, 'lectern', count), grid = new Grid(), used = new Set<string>();
      for (const p of room.props) for (let i = 0; i < PROPS[p.kind].w; i++) {
        expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
        used.add(`${p.c + i},${p.r}`);
        if (PROPS[p.kind].solid) grid.set(p.c + i, p.r, true);
      }
      expect(pockets(grid)).toEqual([]);
      expect(stands).toHaveLength(count);
      for (const at of stands.map(onStand)) expect(grid.boxHits(at.x, at.y - 3, 4, 3)).toBe(false);
      for (const d of dirs) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
      for (const p of room.props) if (p.kind === 'chest') expect(touchable(grid, p.c, p.r)).toBe(true);
    }
    expect([...plans].sort()).toEqual(GRIMOIRE_PLANS.map((p) => p.name).sort());
  });

  it('every artifact can be found somewhere, and no pool repeats one', () => {
    expect([...new Set(Object.values(POOLS).flat())].sort()).toEqual([...ARTIFACT_IDS].sort());
    for (const pool of Object.values(POOLS)) expect(new Set(pool).size).toBe(pool.length);
  });

  it('the lower floors have rooms and things found only there', () => {
    const things = FLOORS.map(() => new Set<string>()), met = FLOORS.map(() => new Set<string>()), share = FLOORS.map(() => 0);
    const plans = FLOOR_PLANS.map((all, floor) => all.slice(all.length - OWN_PLANS[floor]).map((p) => p.name));
    for (let seed = 1; seed <= 150; seed++) FLOORS.forEach((_, floor) => {
      const { rooms } = generateDungeon(seed, floor);
      for (const p of rooms.flatMap((r) => (r.kind === 'secret' ? [] : r.props))) things[floor].add(p.kind);
      const fights = rooms.filter((r) => r.kind === 'fight' && r.theme !== 'grimoire'), own = fights.filter((r) => plans[floor].includes(r.plan));
      own.forEach((r) => met[floor].add(r.plan));
      share[floor] += own.length / fights.length / 150;
    });
    for (const kind of ['tombstone', 'urns', 'stubs', 'fence']) expect(things.map((t) => t.has(kind)), kind).toEqual([true, false, false, false]);
    for (const kind of ['stoneface', 'fern', 'stump', 'pod']) expect(things.map((t) => t.has(kind)), kind).toEqual([false, true, false, false]);
    for (const kind of ['sunkangel', 'stonehand', 'kelp', 'shells', 'corals', 'handbell']) expect(things.map((t) => t.has(kind)), kind).toEqual([false, false, true, false]);
    for (const kind of ['smelter', 'claymould', 'crackedbell', 'coalheap', 'coalbarrow', 'ingots', 'toolrack', 'workbench', 'gear', 'chainhook', 'waterbutt', 'brokenmould', 'trough', 'bellrack']) expect(things.map((t) => t.has(kind)), kind).toEqual([false, false, false, true]);
    for (const kind of ['cocoon', 'hive', 'web']) expect(things.map((t) => t.has(kind)), kind).toEqual([false, true, false, false]);
    for (const kind of ['crystal', 'wreck', 'weeds']) expect(things.map((t) => t.has(kind)), kind).toEqual([false, false, true, false]);
    // Most rooms of a lower floor cannot be met anywhere else, and every one of them turns up
    expect(plans.map((own) => own.length)).toEqual([0, 30, 30, 30]);
    for (const floor of [1, 2, 3]) {
      expect(share[floor]).toBeGreaterThan(0.65);
      expect(share[floor]).toBeLessThan(0.85);
      expect([...met[floor]].sort()).toEqual([...plans[floor]].sort());
    }
  });

  it('every floor has statues, ruins and rocks of its own, and all of them are drawn', () => {
    for (const [kind, floors] of Object.entries(LOOKS)) for (const look of floors.flat()) expect(drawings, kind).toHaveProperty([`../../assets/gfx/props/${look}.png`]);
    for (const kind of ['statue', 'broken', 'rock'] as const) {
      const [first, ...lower] = LOOKS[kind]!.map((names) => new Set(names));
      expect(first.size).toBeGreaterThan(3);
      for (const names of lower) expect([...names].filter((name) => !first.has(name)).length, kind).toBeGreaterThan(1);
    }
  });

  it('hooks hang only on the north wall of the Foundry, and what lies on its floor never blocks the way', () => {
    const lying = new Map<string, number>();
    let rooms = 0;
    for (let seed = 1; seed <= 120; seed++) for (const room of generateDungeon(seed, 3).rooms) {
      for (const { kind, r } of room.props) if (kind === 'chainhook') expect(r).toBe(FLOOR.r0);
      if (room.kind !== 'fight' || room.theme === 'grimoire') continue;
      rooms++;
      for (const { kind } of room.props) if (!PROPS[kind].solid) lying.set(kind, (lying.get(kind) ?? 0) + 1);
    }
    for (const kind of ['floorhook', 'floorhammer', 'mouldhalf', 'coals', 'tongs', 'oldladle', 'looseingots', 'coldslag', 'swarf', 'gloves', 'apron', 'coldbronze', 'bellshards', 'smallbell', 'floorgear', 'plank', 'bellsketch', 'spiltbucket', 'bonehand']) expect(lying.get(kind), kind).toBeGreaterThan(50);
    expect([...lying.values()].reduce((a, b) => a + b, 0) / rooms).toBeGreaterThan(9);
  });

  it('no torch hangs right behind something high, so none seems to burn on its head', () => {
    const high: PropKind[] = ['shelf', 'statue', 'broken', 'pillar', 'crystal', 'stalk', 'sunkangel', 'cocoon', 'brokenrack', 'dummy'];
    let moved = 0;
    for (let seed = 1; seed <= 120; seed++) for (const room of generateDungeon(seed, seed % 4).rooms) {
      if (!['fight', 'start', 'arena'].includes(room.kind) || room.theme === 'grimoire') continue;
      const torches = torchSpots(room), where = `${room.plan ?? room.kind}, seed ${seed}`;
      expect(torches.length, where).toBeGreaterThanOrEqual(3);
      for (const { kind, c, r } of room.props) if (r === FLOOR.r0 && high.includes(kind)) for (const x of torches) expect(Math.abs(x - (c + PROPS[kind].w / 2) * TILE), `${where}: ${kind}`).toBeGreaterThanOrEqual(PROPS[kind].w * 8 + 5);
      torches.slice(1).forEach((x, i) => expect(x - torches[i], where).toBeGreaterThanOrEqual(40));
      moved += torches.filter((x) => ![88, 190, 240, 290, 392].includes(x)).length;
    }
    expect(moved).toBeGreaterThan(20);
  });

  it('metal runs from the top wall through every channel, and steam never comes with it', () => {
    let channels = 0, vents = 0;
    for (let seed = 1; seed <= 300; seed++) for (const room of generateDungeon(seed, 3).rooms) {
      const { channels: tiles = [], vents: grates = [] } = room;
      if (!tiles.length) { vents += Number(grates.length > 0); continue; }
      channels++;
      expect(grates).toEqual([]);
      const way = course(tiles), at = (c: number, r: number) => way.find((w) => w.c === c && w.r === r);
      expect(way.length, `${room.plan}: some tiles never fill`).toBe(tiles.length);
      // Every tile fills one step after the one it flows from
      for (const { c, r, d, dx, dy } of way) if (d) expect(at(c - dx, r - dy)?.d).toBe(d - 1);
      for (const x of spouts(tiles)) for (const torch of torchSpots(room)) expect(Math.abs(x - torch), `${room.plan}: a lion under a torch`).toBeGreaterThanOrEqual(15);
      // The hero always comes in on dry ground
      for (const d of dirs) expect(tiles.some(([c, r]) => Math.abs((c + 0.5) * TILE - ENTRY[d].x) < 14 && Math.abs((r + 0.5) * TILE - ENTRY[d].y + 3) < 14), `${room.plan}: metal at door ${d}`).toBe(false);
    }
    expect(channels / 300).toBeGreaterThan(1.5);
    expect(vents / 300).toBeGreaterThan(1.5);
    // Nothing of the kind on the other floors
    for (let seed = 1; seed <= 60; seed++) for (const { channels = [], vents = [] } of generateDungeon(seed, seed % 3).rooms) expect(channels.length + vents.length).toBe(0);
  });

  it('the bigger things keep to the walls and leave the doors free', () => {
    const high: PropKind[] = ['sunkangel', 'stonehand'], wall: PropKind[] = [...high, 'tombstone', 'urns', 'fence', 'stoneface', 'stump', 'pod'];
    const starts = FLOORS.map(() => 0);
    for (let seed = 1; seed <= 300; seed++) {
      const floor = seed % FLOORS.length, { rooms } = generateDungeon(seed, floor);
      starts[floor] += rooms[0].props.length;
      for (const room of rooms) for (const { kind, c, r } of room.props) {
        // In rooms of their own themes they are a part of the plan
        if (!wall.includes(kind) || ['grove', 'burrow', 'overgrown', 'flood', 'cavern', 'chapel', 'hold'].includes(room.theme)) continue;
        expect(['fight', 'start', 'secret']).toContain(room.kind);
        expect(room.theme).not.toBe('grimoire');
        const end = c + PROPS[kind].w - 1;
        expect(r === FLOOR.r0 || r === FLOOR.r1 || c === FLOOR.c0 || end === FLOOR.c1, kind).toBe(true);
        // Whatever is as tall as a hero would hide them anywhere but by the north wall
        if (high.includes(kind)) expect(r).toBe(FLOOR.r0);
        if (r === FLOOR.r0 || r === FLOOR.r1) expect(end < 12 || c > 17, `${kind} in front of a door`).toBe(true);
        else expect(r < 5 || r > 10, `${kind} in front of a side door`).toBe(true);
      }
    }
    for (const things of starts) expect(things / 100).toBeGreaterThan(3.5);
  });

  it('rooms do not repeat within a run', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const plans: string[] = [];
      FLOORS.forEach((_, floor) => plans.push(...generateDungeon(seed + floor, floor, plans).rooms.filter((r) => r.kind === 'fight').map((r) => r.plan)));
      expect(new Set(plans).size).toBe(plans.length);
    }
  });

  it('fights come in one to four waves, about as often as the table says', () => {
    FLOORS.forEach((_, floor) => {
      const seen = [0, 0, 0, 0];
      for (let seed = 1; seed <= 600; seed++) {
        const fights = generateDungeon(seed, floor).rooms.filter((r) => r.kind === 'fight');
        for (const { waves } of fights) {
          expect(waves.length).toBeGreaterThan(0);
          expect(waves.length).toBeLessThanOrEqual(4);
          expect(Math.min(...waves.map((w) => w.length))).toBeGreaterThan(0);
          seen[waves.length - 1]++;
        }
        expect(fights.filter((r) => r.waves.length === LONGEST.waves).length).toBeLessThanOrEqual(LONGEST.most);
      }
      const all = seen.reduce((a, b) => a + b);
      // The first two only: one long fight per floor at most makes the last ones differ from the table
      waveChances(floor).forEach((chance, i) => { if (i < 2) expect(Math.abs(seen[i] / all * 100 - chance)).toBeLessThan(3); });
      expect(seen[3] > 0).toBe(waveChances(floor)[3] > 0);
    });
  });

  it('the Grimoire has its own enemies, and nobody sees them anywhere else', () => {
    for (let seed = 1; seed <= 60; seed++) FLOORS.forEach((_, floor) => {
      for (const room of generateDungeon(seed, floor).rooms.filter((r) => r.kind === 'fight')) for (const kind of room.waves.flat()) expect(READERS.includes(kind)).toBe(room.theme === 'grimoire');
    });
  });

  it('a fight never has more of a kind than it can bear, and jellyfish come in pairs', () => {
    const met = new Set<EnemyKind>();
    for (let seed = 1; seed <= 150; seed++) FLOORS.forEach((_, floor) => {
      for (const { waves } of generateDungeon(seed, floor).rooms) {
        const all = waves.flat();
        for (const kind of new Set(all)) {
          const def = ENEMIES[kind], count = all.filter((k) => k === kind).length;
          met.add(kind);
          if ('most' in def) expect(count, kind).toBeLessThanOrEqual(def.most);
          if (kind === 'jellyfish') expect(count % 2).toBe(0);
        }
      }
    });
    // Everybody shows up somewhere but the mimic, which pretends to be a chest
    expect([...met].sort()).toEqual((Object.keys(ENEMIES) as EnemyKind[]).filter((kind) => kind !== 'mimic').sort());
  });

  it('deeper floors have more and more waves', () => {
    for (let floor = 0; floor < 15; floor++) {
      const chances = waveChances(floor);
      expect(chances.reduce((a, b) => a + b)).toBe(100);
      expect(Math.min(...chances)).toBeGreaterThanOrEqual(0);
    }
    expect(waveChances(4)).toEqual([5, 40, 37, 18]);
    expect(waveChances(9)).toEqual([0, 20, 52, 28]);
  });

  it('the same seed gives the same dungeon', () => {
    expect(generateDungeon(77)).toEqual(generateDungeon(77));
  });

  it('the first rooms on the first floor have no ghouls', () => {
    for (let seed = 1; seed <= 300; seed++)
      for (const r of generateDungeon(seed).rooms)
        if (r.kind === 'fight' && r.depth === 1) expect(r.waves.flat()).not.toContain('ghoul');
  });
});

describe.each(FLOOR_PLANS.map((plans, i) => [i + 1, plans] as const))('ready-made rooms, floor %i', (_floor, plans) => {
  const SOLID = '#PBSRFKTHAMYIoC~WVLQDNG';
  /** The worst case: everything that can stand is standing, with a chest on every possible spot. */
  const build = (map: string[]) => {
    const grid = new Grid();
    map.forEach((row, y) => [...row].forEach((ch, x) => { if (SOLID.includes(ch)) grid.set(FLOOR.c0 + x, FLOOR.r0 + y, true); }));
    return grid;
  };
  const at = (map: string[], i: number) => map[Math.floor(i / COLS) - FLOOR.r0][(i % COLS) - FLOOR.c0];

  it('has at least 30 different plans, 5 or more per theme', () => {
    expect(plans.length).toBeGreaterThanOrEqual(30);
    expect(new Set([...plans.map((p) => p.name), ...SECRET_IDS]).size, 'names of plans and hidden rooms').toBe(plans.length + SECRET_IDS.length);
    for (const theme of new Set(plans.map((p) => p.theme))) expect(plans.filter((p) => p.theme === theme).length).toBeGreaterThanOrEqual(5);
    const full = plans.map((p) => expand(p.map).join(''));
    full.forEach((a, i) => full.slice(i + 1).forEach((b, k) => {
      const differs = [...a].filter((ch, n) => ch !== b[n]).length;
      expect(differs, `${plans[i].name} i ${plans[i + 1 + k].name}`).toBeGreaterThan(20);
    }));
  });

  it.each(plans.map((p) => [p.name, p] as const))('%s: can be walked through', (_name, plan) => {
    const map = expand(plan.map);
    expect(map).toHaveLength(PLAN_H);
    for (const row of map) {
      expect(row).toHaveLength(PLAN_W);
      expect(row).toMatch(/^[.,oCX#PBSRFK^THAMYI~=%]*$/);
      for (const wide of row.match(/T+|H+|A+|M+/g) ?? []) expect(wide.length % 2).toBe(0);
    }
    expect(map.join('')).toContain('C');
    for (const m of [map, flipX(map), flipY(map), flipX(flipY(map))]) {
      const grid = build(m), flow = new FlowField();
      for (const d of dirs) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
      flow.build(grid, ENTRY.n.x, ENTRY.n.y - 3);
      for (const d of dirs) expect(flow.at(Math.floor(ENTRY[d].x / TILE), Math.floor((ENTRY[d].y - 3) / TILE))).toBeGreaterThanOrEqual(0);
      const closed = pockets(grid);
      for (const tiles of closed) expect(tiles.some((i) => at(m, i) === 'X')).toBe(true);
      const vaults = m.join('').split('X').length - 1;
      expect(closed.flat().filter((i) => at(m, i) === 'X')).toHaveLength(vaults);
      m.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'C') expect(touchable(grid, FLOOR.c0 + x, FLOOR.r0 + y)).toBe(true); }));
      // Everything is reachable once the rocks are blown up
      const mined = build(m.map((row) => row.replaceAll('#', '.')));
      expect(pockets(mined)).toEqual([]);
    }
  });

  it('an enemy of any width reaches the hero, even when pushed into a rock corner', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // The Grimoire with three lecterns in its middle
    const libraries = GRIMOIRE_PLANS.map((p) => ({ ...p, map: p.map.map((row, r) => (r === 6 ? '....PP.......PP.......PP....' : row)) }));
    for (const plan of [...plans, ...libraries]) {
      const grid = build(expand(plan.map)), flow = new FlowField();
      const open = [...grid.solid.keys()].filter((i) => !grid.solid[i]);
      for (const goal of [ENTRY.w, ENTRY.n, ENTRY.e]) {
        const tx = goal.x, ty = goal.y - 3;
        flow.build(grid, tx, ty);
        const starts = open.filter((i) => flow.dist[i] >= 0);
        for (let k = 0; k < 40; k++) {
          const half = k % 2 ? 6 : 4, tile = starts[Math.floor(random() * starts.length)];
          // A random spot on the tile: near the edge the body overlaps the neighbouring rock
          const body = { x: ((tile % COLS) + 0.1 + random() * 0.8) * TILE, y: (Math.floor(tile / COLS) + 0.1 + random() * 0.8) * TILE };
          const from = `${plan.name}: ${body.x.toFixed(1)}, ${body.y.toFixed(1)} (${half})`;
          let n = 0;
          for (; n < 3000 && Math.hypot(tx - body.x, ty - body.y) > 12; n++) {
            const a = heading(grid, flow, body.x, body.y, tx, ty, half);
            grid.move(body, Math.cos(a) * 0.8, Math.sin(a) * 0.8, half, 3);
          }
          expect(n, from).toBeLessThan(3000);
        }
      }
    }
  });
});

describe('luck', () => {
  it('makes loot a little likelier and much better, and never certain', () => {
    expect(spoils(1)).toEqual({ chance: 0.4, better: 0 });
    expect(spoils(0.5)).toEqual({ chance: 0.2, better: 0 });
    expect(spoils(-9)).toEqual({ chance: 0, better: 0 });
    for (let luck = 1; luck < 2.5; luck += 0.1) {
      const now = spoils(luck), more = spoils(luck + 0.1);
      expect(now.chance).toBeLessThanOrEqual(0.5);
      expect(more.chance).toBeGreaterThanOrEqual(now.chance);
      expect(more.better).toBeGreaterThan(now.better);
    }
  });
});

describe('the deck of a run', () => {
  const pool = ['a', 'b', 'c', 'd', 'e'] as const;
  it('deals everything once, and nothing when it runs dry', () => {
    const deck = new Deck<string>(), rng = new Rng(5);
    const dealt = [...deck.deal(rng, pool, 2), ...deck.deal(rng, pool, 2), ...deck.deal(rng, pool, 2)];
    expect([...dealt].sort()).toEqual([...pool]);
    expect(deck.deal(rng, pool, 1)).toEqual([]);
    deck.shuffle();
    expect(deck.deal(rng, pool, 9)).toHaveLength(5);
  });

  it('leaves in the deck what does not fit, and never deals less than nothing', () => {
    const deck = new Deck<string>(), rng = new Rng(5);
    expect(deck.deal(rng, pool, 9, (id) => id < 'c').sort()).toEqual(['a', 'b']);
    expect(deck.deal(rng, pool, -1)).toEqual([]);
    expect(deck.deal(rng, pool, 9).sort()).toEqual(['c', 'd', 'e']);
  });
});

describe('collisions', () => {
  it('fast movement does not pass through walls or closed doors', () => {
    const grid = new Grid([]);
    const body = { x: 240, y: 128 };
    grid.move(body, 5000, 0, 4, 3);
    expect(body.x).toBeLessThanOrEqual(29 * TILE - 4);
    grid.setDoor('e', true);
    grid.move(body, 5000, 0, 4, 3);
    expect(body.x).toBeGreaterThan(472);
  });

  it('diagonal movement slides along a wall', () => {
    const grid = new Grid([]);
    const body = { x: 240, y: 36 };
    expect(grid.move(body, 30, -30, 4, 3)).toBe(true);
    expect(body.x).toBeCloseTo(270, 0);
  });
});

it('every enemy attack has a readable warning', () => {
  for (const e of [...Object.values(ENEMIES), ...Object.values(ATTACKS)]) expect(e.windup).toBeGreaterThanOrEqual(0.4);
});

it('every melee weapon has a sensible damage per second', () => {
  for (const w of Object.values(WEAPONS)) {
    if (w.kind !== 'melee') continue;
    const dps = w.combo.reduce((a, c) => a + c.damage, 0) / w.combo.reduce((a, c) => a + c.cooldown, 0);
    expect(dps).toBeGreaterThan(18);
    expect(dps).toBeLessThan(28);
  }
});

it('every weapon belongs to exactly one school', () => {
  expect(Object.values(SCHOOLS).flat().sort()).toEqual([...WEAPON_IDS].sort());
});

describe('map', () => {
  const { rooms } = generateDungeon(7);
  const start = rooms[0];
  const cell = (id: number) => mapCells(rooms, start).find((c) => c.room.id === id);

  it('shows only visited rooms and the ones behind their doors', () => {
    start.visited = true;
    const near = Object.values(start.doors);
    expect(mapCells(rooms, start).map((c) => c.room.id).sort()).toEqual([start.id, ...near].sort());
    expect(cell(start.id)).toMatchObject({ here: true, mark: 'start' });
  });

  it('reveals the kind of reward, and after clearing what was left behind', () => {
    const room = rooms.find((r) => r.reward === 'spell')!;
    room.visited = true;
    room.props = [{ kind: 'chest', c: 3, r: 3 }];
    expect(cell(room.id)!.mark).toBe('spell');
    room.cleared = true;
    room.pickups = [{ kind: 'halfHeart', x: 0, y: 0 }, { kind: 'spell', id: 'storm', offer: false, x: 0, y: 0 }];
    expect(cell(room.id)).toMatchObject({ mark: null, look: 'grimoire', left: [{ mark: 'chest' }, { mark: 'heart', icon: 'heartHalf' }, { mark: 'spell', icon: 'storm' }] });
    room.props[0].open = true;
    room.pickups = [];
    expect(cell(room.id)!.left).toEqual([]);
    // A mimic that has been found out is no longer a chest
    room.props = [{ kind: 'oddchest', c: 3, r: 3, holds: 'mimic' }];
    expect(cell(room.id)!.left).toMatchObject([{ mark: 'chest' }]);
    room.props[0].gone = true;
    expect(cell(room.id)!.left).toEqual([]);
  });

  it('the Map adds outlines, the Bloody Note one special room, and nothing else gives the hidden room away', () => {
    const { rooms: all } = generateDungeon(11, 1), here = all[0], secret = all.find((r) => r.kind === 'secret')!, armory = all.find((r) => r.kind === 'armory')!;
    here.visited = true;
    const find = (id: number, map = true) => mapCells(all, here, map).find((c) => c.room.id === id);
    expect(mapCells(all, here, true)).toHaveLength(all.length - 1);
    expect(find(secret.id)).toBeUndefined();
    const far = all.filter((r) => r !== here && r !== secret && !Object.values(here.doors).includes(r.id));
    // The colour of the frame must not give away more than the sign does
    for (const room of far) expect(find(room.id)).toMatchObject({ outline: true, mark: null, look: 'plain', locked: false, left: [] });
    armory.noted = true;
    expect(find(armory.id)).toMatchObject({ outline: false, mark: 'armory', look: 'armory', locked: true });
    expect(find(armory.id, false)).toBeDefined();
    secret.noted = true;
    expect(find(secret.id, false)).toMatchObject({ mark: 'secret' });
  });

  it('the arena has a sign of its own, and its prize counts as left behind only when the bars are down', () => {
    const { rooms: all } = generateDungeon(3, 0, [], ['arena']), room = all.find((r) => r.kind === 'arena')!, find = () => mapCells(all, room).find((c) => c.here)!;
    room.visited = true;
    room.pickups = [{ kind: 'artifact', id: 'crown', offer: false, caged: true, x: 0, y: 0 }];
    expect(find()).toMatchObject({ mark: 'arena', locked: false, left: [] });
    delete room.pickups[0].caged;
    expect(find().left).toMatchObject([{ mark: 'artifact' }]);
  });

  it('the boss room turns into stairs', () => {
    const last = rooms.find((r) => r.kind === 'final')!;
    last.visited = true;
    expect(cell(last.id)!.mark).toBe('final');
    last.cleared = true;
    expect(cell(last.id)!.mark).toBe('stairs');
  });
});

describe('the lair of the Ghoul Mother', () => {
  it('has all the big remains, away from the way in, the middle and the furniture', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { props } = generateDungeon(seed, 1).rooms.find((r) => r.kind === 'final')!;
      const old = props.filter(({ kind }) => ['rock', 'brazier', 'jar'].includes(kind)), remains = props.filter((q) => !old.includes(q));
      for (const kind of ['boneheap', 'beastheap', 'ribcage', 'fallen', 'giantskull', 'bonenest']) expect(remains.some((q) => q.kind === kind), `${kind}, seed ${seed}`).toBe(true);
      expect(remains.length, `seed ${seed}`).toBeGreaterThanOrEqual(16);
      for (const { kind, c, r } of remains) {
        expect(PROPS[kind].solid, kind).toBe(false);
        expect(old.some((q) => q.c === c && q.r === r), `${kind} on something, seed ${seed}`).toBe(false);
        const x = (c + 0.5) * TILE - 240, y = (r + 0.5) * TILE - 128;
        expect(Math.min(Math.abs(x), Math.abs(y)), `${kind} on the way in, seed ${seed}`).toBeGreaterThanOrEqual(24);
        expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(72);
      }
    }
  });
});

describe('bars on the hero selection screen', () => {
  const all = WEAPON_IDS.map((id) => ({ id, ...traitsOf(id) }));

  it('are whole steps that fit on the board', () => {
    for (const hero of all) for (const trait of TRAITS) {
      expect(Number.isInteger(hero[trait]), `${hero.id} ${trait}`).toBe(true);
      expect(hero[trait]).toBeGreaterThanOrEqual(1);
      expect(hero[trait]).toBeLessThanOrEqual(TRAIT_MAX);
    }
  });

  it('follow the weapons', () => {
    const { axe, daggers, bow } = Object.fromEntries(all.map((h) => [h.id, h]));
    expect(axe.damage).toBeGreaterThan(daggers.damage);
    expect(daggers.pace).toBeGreaterThan(axe.pace);
    expect(bow.reach).toBe(TRAIT_MAX);
  });

  it('no two heroes look the same', () => {
    expect(new Set(all.map((h) => TRAITS.map((t) => h[t]).join())).size).toBe(all.length);
  });
});

it('every floor below the first has a shaft that leads to it, with drawings that exist', () => {
  const names = Object.keys(pictures).map((path) => path.split('/').pop()!.replace(/\.\w+$/, ''));
  FLOORS.forEach(({ shaft, boss }, i) => {
    expect(!!shaft).toBe(i > 0);
    if (!shaft) return;
    expect(shaft.light).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(shaft.standing).size).toBeGreaterThanOrEqual(3);
    for (const key of [...shaft.standing, ...shaft.fringe, `banner-${boss}`, `wall-${i + 1}`, `floor-${i + 1}`]) expect(names).toContain(key);
  });
});

it('no two pictures have the same name, because the name is the key of a texture', () => {
  const names = Object.keys(pictures).map((path) => path.split('/').pop());
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
