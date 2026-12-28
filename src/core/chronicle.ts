/** The chronicle: the last runs and the records, kept in the browser of the player. */
import { ARTIFACT_IDS, type ArtifactId } from '../data/artifacts';
import { CULPRITS, type Culprit } from '../data/culprits';
import { FLOORS } from '../data/floors';
import { SPELLS, type SpellId } from '../data/spells';
import { FORM_IDS, type FormId } from '../data/transformations';
import { WEAPON_IDS, type WeaponId } from '../data/weapons';

const KEY = 'slop-and-sorcery.chronicle';
/** How many runs the book remembers. */
export const PAGES = 20;

/** What can be beaten: how deep, how many enemies, and how fast the whole dungeon. */
export type RecordId = 'depth' | 'kills' | 'time';

/** One run, as the chronicle tells it. Hearts are counted in halves, time in seconds. */
export interface Run {
  hero: WeaponId;
  won: boolean;
  floor: number;
  /** How much of that floor was behind the hero, from 0 to 1; 1 is the arena of the boss. */
  share: number;
  killer: Culprit | null;
  time: number; rooms: number; kills: number; level: number; coins: number; lost: number;
  forms: FormId[]; spells: SpellId[]; relics: ArtifactId[];
  /** Who took how many half hearts, the worst first. */
  toll: [Culprit, number][];
  /** From 0 to 1: decides which words the chronicler uses, so a page reads the same every time. */
  ink: number;
  /** Records broken by this run. */
  best: RecordId[];
  /** The seed of the dungeon; older pages do not know theirs. */
  seed: number | null;
  /** The player asked for this seed, so the run breaks no records. */
  chosen: boolean;
  /** The version of the game; another one may build a different dungeon from the same seed. */
  version: string;
}

export interface Book { /** The newest first. */ runs: Run[]; records: Partial<Record<RecordId, number>> }

/** Deeper floors count for more than any number of rooms. */
export const depthOf = (run: Pick<Run, 'floor' | 'rooms'>): number => run.floor * 1000 + run.rooms;

/** Adds a run to the book and notes what it has beaten. The very first run only sets the marks, and a chosen seed does not count. */
export function written({ runs, records }: Book, run: Run): Book {
  const marks: Partial<Record<RecordId, number>> = run.chosen ? {} : { depth: depthOf(run), kills: run.kills, ...(run.won && { time: Math.floor(run.time) }) };
  const best: RecordId[] = [], next = { ...records };
  for (const [id, mark] of Object.entries(marks) as [RecordId, number][]) {
    const old = records[id], beaten = old !== undefined && (id === 'time' ? mark < old : mark > old);
    if (beaten) best.push(id);
    if (beaten || old === undefined) next[id] = mark;
  }
  return { runs: [{ ...run, best }, ...runs].slice(0, PAGES), records: next };
}

const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Reads what was saved. Things that are no longer in the game are left out instead of breaking the page. */
export function readBook(saved: string | null): Book {
  const book: Book = { runs: [], records: {} };
  let data: any;
  try { data = JSON.parse(saved ?? 'null'); } catch { return book; }
  const known = <Id extends string>(ids: readonly Id[], list: unknown): Id[] => (Array.isArray(list) ? list.filter((id) => ids.includes(id)) : []);
  for (const r of Array.isArray(data?.runs) ? data.runs : []) {
    if (!WEAPON_IDS.includes(r?.hero) || ![r.floor, r.share, r.time, r.rooms, r.kills, r.level, r.coins, r.lost, r.ink].every(number) || r.floor >= FLOORS.length) continue;
    book.runs.push({
      hero: r.hero, won: !!r.won, floor: r.floor, share: r.share, time: r.time, rooms: r.rooms, kills: r.kills, level: r.level, coins: r.coins, lost: r.lost, ink: r.ink,
      killer: known(CULPRITS, [r.killer])[0] ?? null,
      forms: known(FORM_IDS, r.forms), spells: known(Object.keys(SPELLS) as SpellId[], r.spells), relics: known(ARTIFACT_IDS, r.relics),
      toll: (Array.isArray(r.toll) ? r.toll : []).filter((row: any) => CULPRITS.includes(row?.[0]) && number(row[1])),
      best: known(['depth', 'kills', 'time'] as const, r.best),
      seed: number(r.seed) ? r.seed : null, chosen: !!r.chosen, version: typeof r.version === 'string' ? r.version : '',
    });
  }
  for (const id of ['depth', 'kills', 'time'] as const) if (number(data?.records?.[id])) book.records[id] = data.records[id];
  return book;
}

export function openBook(): Book {
  try { return readBook(localStorage.getItem(KEY)); } catch { return readBook(null); }
}

/** Writes the run down and returns the book with it. */
export function writeDown(run: Run): Book {
  const book = written(openBook(), run);
  try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* the page is still shown, only not remembered */ }
  return book;
}
