import { describe, expect, it } from 'vitest';
import { depthOf, PAGES, readBook, written, type Book, type Run } from '../../src/core/chronicle';
import { CULPRITS } from '../../src/data/culprits';
import { FLOORS } from '../../src/data/floors';
import { WEAPON_IDS } from '../../src/data/weapons';
import { en } from '../../src/i18n/en';
import { pl } from '../../src/i18n/pl';

const run = (over: Partial<Run> = {}): Run => ({
  hero: 'sword', won: false, floor: 0, share: 0.4, killer: 'ghoul', time: 300, rooms: 5, kills: 12, level: 4, coins: 7, lost: 11,
  forms: ['whirl'], spells: ['frost'], relics: ['crown'], toll: [['ghoul', 8], ['spikes', 3]], ink: 0.5, best: [], seed: 123456, chosen: false, version: 'v0.4.2', ...over,
});
const empty: Book = { runs: [], records: {} };

describe('The chronicle', () => {
  it('sets the marks with the first run and praises only the ones that beat them', () => {
    let book = written(empty, run());
    expect(book.runs[0].best).toEqual([]);
    expect(book.records).toEqual({ depth: 5, kills: 12 });
    book = written(book, run({ rooms: 9, kills: 12 }));
    expect(book.runs[0].best).toEqual(['depth']);
    book = written(book, run({ floor: 1, rooms: 8, kills: 40 }));
    expect(book.runs[0].best).toEqual(['depth', 'kills']);
    expect(depthOf({ floor: 1, rooms: 8 })).toBeGreaterThan(depthOf({ floor: 0, rooms: 30 }));
  });

  it('counts the time of won runs only, and there the shorter one is better', () => {
    let book = written(written(empty, run()), run({ won: true, killer: null, floor: 2, time: 1500 }));
    expect(book.records.time).toBe(1500);
    expect(book.runs[0].best).not.toContain('time');
    book = written(book, run({ time: 20 }));
    expect(book.records.time).toBe(1500);
    book = written(book, run({ won: true, killer: null, floor: 2, time: 1200.7 }));
    expect(book.runs[0].best).toContain('time');
    expect(book.records.time).toBe(1200);
  });

  it('writes a run with a chosen seed down, but not among the records', () => {
    const first = written(empty, run()), book = written(first, run({ kills: 500, rooms: 90, won: true, time: 9, chosen: true }));
    expect(book.runs[0].best).toEqual([]);
    expect(book.records).toEqual(first.records);
    expect(written(empty, run({ chosen: true })).records).toEqual({});
  });

  it('opens pages from before the seeds', () => {
    const { seed, chosen, version, ...old } = run();
    expect(readBook(JSON.stringify({ runs: [old] })).runs[0]).toEqual({ ...old, seed: null, chosen: false, version: '' });
  });

  it(`remembers the last ${PAGES} runs, the newest first`, () => {
    let book = empty;
    for (let i = 0; i < PAGES + 5; i++) book = written(book, run({ coins: i }));
    expect(book.runs).toHaveLength(PAGES);
    expect(book.runs[0].coins).toBe(PAGES + 4);
  });

  it('survives saving, broken files and things that left the game', () => {
    const book = written(written(empty, run()), run({ kills: 90 }));
    expect(readBook(JSON.stringify(book))).toEqual(book);
    for (const saved of [null, '', '{', '[]', '7', '{"runs":7,"records":3}', '{"runs":[null,{},{"hero":"sword"}]}']) expect(readBook(saved)).toEqual(empty);
    const strange = { ...run(), killer: 'dragon', forms: ['whirl', 'gone'], relics: 'crown', toll: [['dragon', 2], ['ghoul', 1], 5] };
    expect(readBook(JSON.stringify({ runs: [strange, { ...run(), floor: 99 }] })).runs).toEqual([run({ killer: null, relics: [], toll: [['ghoul', 1]] })]);
  });

  it('has something to say about every death in both languages', () => {
    for (const { chronicle } of [en, pl]) {
      expect(Object.keys(chronicle.culprits).sort()).toEqual([...CULPRITS].sort());
      const stories = new Set<string>();
      for (const hero of WEAPON_IDS) for (const killer of [...CULPRITS, null]) for (let floor = 0; floor < FLOORS.length; floor++) for (const [share, ink] of [[0.3, 0.1], [1, 0.5], [0, 0.99]]) {
        const story = chronicle.story(run({ hero, killer, floor, share, ink, kills: floor }));
        expect(story).not.toMatch(/undefined|\.\.|,,|  /);
        expect(story.length).toBeLessThan(260);
        stories.add(story);
      }
      expect(stories.size).toBeGreaterThan(500);
      expect(chronicle.story(run({ won: true, killer: null, floor: 2 }))).not.toMatch(/undefined/);
    }
    // Polish numbers
    for (const [kills, words] of [[1, 'padł jeden potwór'], [3, 'padły 3 potwory'], [12, 'padło 12 potworów'], [22, 'padły 22 potwory'], [25, 'padło 25 potworów']] as const) expect(pl.chronicle.story(run({ kills }))).toContain(words);
    expect(pl.chronicle.story(run({ hero: 'staff' }))).toMatch(/Medium (i tak )?zeszło/);
  });
});
