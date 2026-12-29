import { describe, expect, it } from 'vitest';
import { FORMAT, readRun, type SavedRun } from '../../src/core/save';
import { Rng } from '../../src/core/rng';
import { Deck } from '../../src/world/deck';
import { generateDungeon } from '../../src/world/dungeon';

/** A page with what readRun looks at. */
const page = (change: (run: any) => void = () => {}): string => {
  const run: any = {
    format: FORMAT, version: 'v0', floor: 0, room: 0, dungeon: generateDungeon(5), table: null,
    hero: { weapon: 'axe', numbers: { hp: 3 }, artifacts: ['whetstone'], forms: [], curses: [], upgrades: [['vigor', 2]], spells: ['ward', null] },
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

  it('gives back what the Glass Scythe took before it was changed', () => {
    const run = read(page((r) => { Object.assign(r.hero, { forms: ['glassScythe'], heartCap: 6, form: { damage: 2.4 } }); Object.assign(r.hero.numbers, { maxHp: 6, shattered: 4 }); }));
    expect(run.hero.form.damage).toBeCloseTo(1.2);
    expect(run.hero.numbers).toEqual({ hp: 3, maxHp: 10 });
    expect(run.hero).not.toHaveProperty('heartCap');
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
