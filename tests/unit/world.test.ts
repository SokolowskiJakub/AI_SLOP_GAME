import { describe, expect, it } from 'vitest';
import { ARTIFACT_ROOMS } from '../../src/data/artifacts';
import { ENEMIES, ROOM_COUNT } from '../../src/data/balance';
import { PROPS } from '../../src/data/props';
import { START_WEAPONS, WEAPONS } from '../../src/data/weapons';
import { generateDungeon, LAYOUTS, mirrorLayout, SPELL_ROOMS } from '../../src/world/dungeon';
import { mapCells } from '../../src/world/map';
import { DIRS, ENTRY, FlowField, FLOOR, Grid, TILE, type Dir } from '../../src/world/grid';

const dirs = Object.keys(DIRS) as Dir[];

describe('generator lochu', () => {
  it('daje poprawny, w pełni połączony loch dla 1000 ziaren', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const { rooms } = generateDungeon(seed);
      expect(rooms).toHaveLength(ROOM_COUNT);
      expect(rooms.filter((r) => r.kind === 'final')).toHaveLength(1);
      expect(new Set(rooms.map((r) => `${r.gx},${r.gy}`)).size).toBe(ROOM_COUNT);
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
      expect(seen.size).toBe(ROOM_COUNT);
      const final = rooms.find((r) => r.kind === 'final')!;
      expect(Object.keys(final.doors)).toHaveLength(1);
      const rewards = (kind: string) => rooms.filter((r) => r.reward === kind);
      expect(rewards('artifact')).toHaveLength(ARTIFACT_ROOMS);
      expect(rewards('spell')).toHaveLength(SPELL_ROOMS);
      expect(rewards('weapon').length).toBeLessThanOrEqual(1);
      expect(rooms.filter((r) => r.reward).every((r) => r.kind === 'fight')).toBe(true);
      const start = rooms[0].pickups.map((p) => (p.kind === 'weapon' ? p.id : ''));
      expect(new Set(start).size).toBe(START_WEAPONS);
      expect(start).not.toContain('sword');
      for (const r of rooms) if (r.kind === 'fight') expect(r.waves.flat().length).toBeGreaterThan(1);
    }
  });

  it('wyposażenie nie blokuje drogi, drzwi, nagród ani siebie nawzajem', () => {
    const flow = new FlowField();
    let boxes = 0, kinds = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const { rooms } = generateDungeon(seed);
      const locked = rooms.flatMap((r) => r.props).filter((p) => p.kind === 'strongbox');
      expect(locked).toHaveLength(1);
      expect(rooms.some((r) => r.hasKey)).toBe(true);
      boxes += rooms.flatMap((r) => r.props).filter((p) => p.kind === 'chest').length;
      for (const room of rooms) {
        const grid = new Grid(), used = new Set<string>();
        for (const p of room.props) {
          kinds.add(p.kind);
          for (let i = 0; i < PROPS[p.kind].w; i++) {
            expect(used.has(`${p.c + i},${p.r}`)).toBe(false);
            used.add(`${p.c + i},${p.r}`);
            if (PROPS[p.kind].solid) grid.set(p.c + i, p.r, true);
          }
        }
        flow.build(grid, 248, 132);
        for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
          for (let c = FLOOR.c0; c <= FLOOR.c1; c++) if (!grid.isSolid(c, r) && flow.at(c, r) < 0) throw new Error(`ziarno ${seed}, komnata ${room.id}: odcięty kafel ${c},${r}`);
        for (const d of dirs) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
        for (const x of [160, 216, 240, 264, 320]) expect(grid.boxHits(x, 131, 4, 3)).toBe(false);
      }
    }
    expect(boxes / 400).toBeGreaterThan(1.5);
    expect([...kinds].sort()).toEqual(Object.keys(PROPS).sort());
  });

  it('to samo ziarno daje ten sam loch', () => {
    expect(generateDungeon(77)).toEqual(generateDungeon(77));
  });

  it('pierwsze komnaty nie mają ghuli', () => {
    for (let seed = 1; seed <= 300; seed++)
      for (const r of generateDungeon(seed).rooms)
        if (r.kind === 'fight' && r.depth === 1) expect(r.waves.flat()).not.toContain('ghoul');
  });
});

describe('układy komnat', () => {
  it.each(LAYOUTS.map((l, i) => [i, l] as const))('układ %i: każdy wolny kafel i wejście są osiągalne', (_i, layout) => {
    const grid = new Grid(mirrorLayout(layout));
    const flow = new FlowField();
    flow.build(grid, 240, 132);
    for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
      for (let c = FLOOR.c0; c <= FLOOR.c1; c++) if (!grid.isSolid(c, r)) expect(flow.at(c, r)).toBeGreaterThanOrEqual(0);
    for (const d of dirs) expect(grid.boxHits(ENTRY[d].x, ENTRY[d].y - 3, 4, 3)).toBe(false);
  });

  it('wróg idący po mapie odległości dociera do celu z każdego kafla', () => {
    for (const layout of LAYOUTS) {
      const grid = new Grid(mirrorLayout(layout));
      const flow = new FlowField();
      flow.build(grid, 30, 40);
      for (let r = FLOOR.r0; r <= FLOOR.r1; r++)
        for (let c = FLOOR.c0; c <= FLOOR.c1; c++) {
          if (grid.isSolid(c, r)) continue;
          let p = { x: (c + 0.5) * TILE, y: (r + 0.5) * TILE };
          let steps = 0;
          for (let n = flow.next(p.x, p.y); n && steps < 100; n = flow.next(p.x, p.y), steps++) p = n;
          expect(flow.at(Math.floor(p.x / TILE), Math.floor(p.y / TILE))).toBe(0);
        }
    }
  });
});

describe('kolizje', () => {
  it('szybki ruch nie przenika przez ściany ani zamknięte drzwi', () => {
    const grid = new Grid([]);
    const body = { x: 240, y: 128 };
    grid.move(body, 5000, 0, 4, 3);
    expect(body.x).toBeLessThanOrEqual(29 * TILE - 4);
    grid.setDoor('e', true);
    grid.move(body, 5000, 0, 4, 3);
    expect(body.x).toBeGreaterThan(472);
  });

  it('ruch po skosie ślizga się po ścianie', () => {
    const grid = new Grid([]);
    const body = { x: 240, y: 36 };
    expect(grid.move(body, 30, -30, 4, 3)).toBe(true);
    expect(body.x).toBeCloseTo(270, 0);
  });
});

it('każdy wróg ma czytelną zapowiedź ataku', () => {
  for (const e of Object.values(ENEMIES)) expect(e.windup).toBeGreaterThanOrEqual(0.4);
});

it('każda broń biała ma obrażenia na sekundę w rozsądnych widełkach', () => {
  for (const w of Object.values(WEAPONS)) {
    if (w.kind !== 'melee') continue;
    const dps = w.combo.reduce((a, c) => a + c.damage, 0) / w.combo.reduce((a, c) => a + c.cooldown, 0);
    expect(dps).toBeGreaterThan(18);
    expect(dps).toBeLessThan(28);
  }
});

describe('mapa', () => {
  const { rooms } = generateDungeon(7);
  const start = rooms[0];
  const cell = (id: number) => mapCells(rooms, start).find((c) => c.room.id === id);

  it('pokazuje tylko odwiedzone komnaty i te za ich drzwiami', () => {
    start.visited = true;
    const near = Object.values(start.doors);
    expect(mapCells(rooms, start).map((c) => c.room.id).sort()).toEqual([start.id, ...near].sort());
    expect(cell(start.id)).toMatchObject({ here: true, mark: 'start' });
  });

  it('zdradza rodzaj nagrody, a po oczyszczeniu to, co zostało', () => {
    const room = rooms.find((r) => r.reward === 'artifact')!;
    room.visited = true;
    room.props = [{ kind: 'chest', c: 3, r: 3 }];
    expect(cell(room.id)!.mark).toBe('artifact');
    room.cleared = true;
    room.pickups = [{ kind: 'halfHeart', x: 0, y: 0 }, { kind: 'weapon', id: 'spear', offer: false, x: 0, y: 0 }];
    expect(cell(room.id)).toMatchObject({ mark: null, left: [{ mark: 'chest' }, { mark: 'heart', icon: 'heartHalf' }, { mark: 'weapon', icon: 'spear' }] });
    room.props[0].open = true;
    room.pickups = [];
    expect(cell(room.id)!.left).toEqual([]);
  });

  it('komnata strażników zmienia się w zejście', () => {
    const last = rooms.find((r) => r.kind === 'final')!;
    last.visited = true;
    expect(cell(last.id)!.mark).toBe('final');
    last.cleared = true;
    expect(cell(last.id)!.mark).toBe('stairs');
  });
});
