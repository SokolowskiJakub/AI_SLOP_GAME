import { describe, expect, it } from 'vitest';
import { witchChance } from '../../src/data/bargains';
import { FORMAT, readRun, type SavedRun } from '../../src/core/save';
import { Rng } from '../../src/core/rng';
import { Deck } from '../../src/world/deck';
import { generateDungeon } from '../../src/world/dungeon';
import { DIRS, type Dir } from '../../src/world/grid';

/** A page with what readRun looks at. */
const page = (change: (run: any) => void = () => {}): string => {
  const run: any = {
    format: FORMAT, version: 'v0', floor: 0, room: 0, lean: 0, guests: [], dungeon: generateDungeon(5), table: null,
    hero: { weapon: 'axe', numbers: { hp: 3 }, mods: { luck: 1.2 }, artifacts: ['whetstone'], forms: [], curses: [], upgrades: [['vigor', 2]], spells: ['ward', null] },
  };
  change(run);
  return JSON.stringify(run);
};
const read = (text: string): SavedRun => readRun(text) as SavedRun;

describe('saved run', () => {
  it('comes back as it was written', () => {
    expect(read(page())).toEqual(JSON.parse(page()));
    expect(readRun(null)).toBeNull();
  });

  it('is spoiled when it cannot be read or has nobody to go on with', () => {
    for (const text of ['slop', '[]', '{}', page((r) => { r.format++; }), page((r) => { r.hero.weapon = 'spoon'; }), page((r) => { r.floor = 99; }), page((r) => { r.room = 99; }), page((r) => { r.hero.numbers.hp = 0; }), page((r) => { delete r.dungeon; })])
      expect(readRun(text)).toBe('spoiled');
  });

  it('knows that the Glass Blade added less before it could break', () => {
    const glass = (cracks?: number) => read(page((r) => { r.hero.artifacts.push('glass'); r.hero.numbers.cracks = cracks; })).hero.numbers.cracks;
    expect([glass(), glass(0), glass(3)]).toEqual([1, 0, 3]);
    expect(read(page()).hero.numbers.cracks).toBeUndefined();
  });

  it('turns the old chance of loot into luck', () => {
    const mods = (dropChance: number, curses: string[] = []) => read(page((r) => { r.hero.mods = { dropChance }; r.hero.curses = curses; })).hero.mods as Record<string, number>;
    expect(mods(0.4)).toEqual({ luck: 1.4 });
    // Bad Luck takes twice as much now
    expect(mods(-0.25, ['badluck'])).toEqual({ luck: 0.5 });
  });

  it('swaps the old pieces of armor for the new ones', () => {
    const run = read(page((r) => { r.dungeon.rooms[0].pickups = ['halfArmor', 'armor', 'twoArmors', 'key'].map((kind) => ({ kind, x: 1, y: 1 })); }));
    expect(run.dungeon.rooms[0].pickups.map((p) => p.kind)).toEqual(['helmet', 'armor', 'fullArmor', 'key']);
  });

  it('turns the count of deeds into what they add to the chance of the Witch', () => {
    const lean = (leaning?: number, now?: number) => read(page((r) => { Object.assign(r, { leaning, lean: now }); })).lean;
    expect([lean(-3), lean(0), lean(2), lean()]).toEqual([0.25, 0, -0.25, 0]);
    expect(lean(undefined, -0.45)).toBe(-0.45);
    // It adds up, but nobody is ever shut out
    expect([0, 0.25, -0.2, -0.45, 3].map((sum) => Math.round(witchChance(sum) * 100))).toEqual([50, 75, 30, 10, 90]);
  });

  it('knows runs from the time when only one gate could grow', () => {
    const old = (guest: unknown) => read(page((r) => { delete r.guests; r.guest = guest; r.dungeon.rooms[2].guest = { dir: 'n', kind: 'cleric' }; }));
    expect([old('witch').guests, old(null).guests]).toEqual([['witch'], []]);
    expect(old(null).dungeon.rooms[2]).toMatchObject({ guests: { n: 'cleric' } });
    expect('guest' in old(null).dungeon.rooms[2]).toBe(false);
  });

  it('knows the hidden rooms of old runs, which had one cracked wall and a door already inside', () => {
    const old = (open: boolean) => {
      let ids: number[] = [], dir = 'n' as Dir;
      const { rooms } = read(page((r) => {
        const all: any[] = r.dungeon.rooms, secret = all.find((q) => q.kind === 'secret');
        dir = (Object.keys(secret.cracks) as Dir[])[0];
        const host = all[secret.cracks[dir]], back = DIRS[dir].opposite;
        ids = [host.id, secret.id];
        for (const q of all) delete q.cracks;
        secret.doors[dir] = host.id;
        secret.hole = dir;
        if (open) Object.assign(host, { hole: back, doors: { ...host.doors, [back]: secret.id } });
        else host.crack = { dir: back, to: secret.id };
      })).dungeon, [host, secret] = ids.map((id) => rooms[id]), back = DIRS[dir].opposite;
      return { rooms, host, secret, dir, back };
    };
    const shut = old(false), open = old(true);
    expect([shut.host.cracks, shut.secret.cracks, shut.secret.doors, shut.host.doors[shut.back]]).toEqual([{ [shut.back]: shut.secret.id }, { [shut.dir]: shut.host.id }, {}, undefined]);
    expect('crack' in shut.host).toBe(false);
    expect([open.host.cracks, open.secret.cracks, open.secret.doors, open.host.doors[open.back]]).toEqual([{}, {}, { [open.dir]: open.host.id }, open.secret.id]);
    for (const room of [...shut.rooms, ...open.rooms]) expect(room.cracks).toBeDefined();
  });

  it('leaves out what is no longer in the game', () => {
    const run = read(page((r) => {
      r.hero.artifacts.push('spoon');
      r.hero.spells[0] = 'spoon';
      r.hero.upgrades.push(['spoon', 1]);
      r.dungeon.rooms[0].props.push({ kind: 'spoon', c: 1, r: 1 });
      r.dungeon.rooms[0].pickups.push({ kind: 'artifact', id: 'spoon', offer: false, x: 1, y: 1 }, { kind: 'heart', x: 1, y: 1 });
      r.table = { kind: 'level', cards: ['spoon'], redraw: false, picks: 1 };
    }));
    expect(run.hero).toMatchObject({ artifacts: ['whetstone'], spells: [null, null], upgrades: [['vigor', 2]] });
    expect(run.dungeon.rooms[0].props.some((p) => (p.kind as string) === 'spoon')).toBe(false);
    expect(run.dungeon.rooms[0].pickups.map((p) => p.kind)).toEqual(['heart']);
    expect(run.table).toBeNull();
  });

  it('luck and the deck go on from where they stopped', () => {
    const luck = new Rng(7);
    luck.next();
    const later = new Rng(luck.state);
    expect([later.next(), later.next()]).toEqual([luck.next(), luck.next()]);
    const pool = ['a', 'b', 'c', 'd'], deck = new Deck<string>(), other = new Deck<string>(), first = deck.deal(new Rng(1), pool, 2);
    other.shuffle(deck.dealt);
    expect([...other.deal(new Rng(2), pool, 4), ...first].sort()).toEqual(pool);
  });
});
