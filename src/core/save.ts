/** The run that waits for the player, kept in their browser. There is only one. */
import { ARTIFACT_IDS } from '../data/artifacts';
import { ENEMIES } from '../data/balance';
import type { GuestId } from '../data/bargains';
import type { Culprit } from '../data/culprits';
import { CURSE, CURSE_IDS } from '../data/curses';
import { FLOORS } from '../data/floors';
import type { Loose } from '../data/loot';
import { PROPS } from '../data/props';
import { SPELLS } from '../data/spells';
import { FORM_IDS } from '../data/transformations';
import { UPGRADES, type Card } from '../data/upgrades';
import { WEAPON_IDS } from '../data/weapons';
import type { Pacts } from '../game/Pacts';
import type { Player } from '../game/Player';
import type { Trinkets } from '../game/Trinkets';
import { isItem, type Dungeon, type ItemId, type Room } from '../world/dungeon';
import { DIRS, type Dir } from '../world/grid';
import { VERSION } from './version';

const KEY = 'slop-and-sorcery.run';
/** To be raised whenever a run is written down in a way that older pages do not fit. */
export const FORMAT = 1;

/** The cards on the table. */
export interface Table { kind: 'level' | 'boss' | 'forge' | 'pawn' | 'melt'; cards: Card[]; redraw: boolean; picks: number }

export interface SavedRun {
  format: number;
  version: string;
  seed: number;
  chosen: boolean;
  floor: number;
  dungeon: Dungeon;
  /** The room the hero stands in, and the side they came in by. */
  room: number;
  from: Dir | null;
  /** How far luck has got in each of its streams, and what has been dealt already: a run that goes on draws the same things as one that was never left. */
  streams: [name: string, state: number][];
  dealt: (ItemId | Card)[];
  plans: string[];
  withoutArena: number;
  /** Runs from before v0.9.0 do not have it. */
  withoutPenance?: number;
  stats: { time: number; kills: number; rooms: number; damage: number };
  toll: [Culprit, number][];
  lean: number;
  /** Runs from before v0.9.0 do not have it. */
  friend?: GuestId | null;
  flawless: boolean;
  /** The hero still has to choose the power of a boss. */
  boon: boolean;
  /** Whose gates are about to grow in the arena. */
  guests: GuestId[];
  /** The freed prisoner walks with the hero. */
  companion: boolean;
  /** Experience on its way to the hero. */
  souls: number;
  /** Things explained already. */
  told: { bomb: boolean; armor: boolean };
  table: Table | null;
  hero: ReturnType<Player['save']>;
  pacts: ReturnType<Pacts['save']>;
  /** Runs from before v0.8.0 do not have it. */
  trinkets?: ReturnType<Trinkets['save']>;
}

/** Up to v0.7.1 half a piece of armor was half of a breastplate, and the best find was a double armor. */
const RENAMED: Record<string, Loose> = { halfArmor: 'helmet', twoArmors: 'fullArmor' };

/** Up to v0.9.3 a floor had one cracked wall, and the hidden room had its way out before anybody made it. */
function nameCracks(rooms: (Room & { crack?: { dir: Dir; to: number } })[]): void {
  for (const room of rooms) room.cracks ??= {};
  for (const { id, crack, cracks } of rooms) {
    if (!crack) continue;
    const { dir, to } = crack, back = DIRS[dir].opposite;
    cracks[dir] = to;
    rooms[to].cracks[back] = id;
    delete rooms[to].doors[back];
    delete rooms[id].crack;
  }
}

const known = <T>(ids: readonly T[], list: readonly T[]): T[] => list.filter((id) => ids.includes(id));

/** Reads what was saved: null when there is nothing, 'spoiled' when it cannot be read. What is no longer in the game is left out. */
export function readRun(text: string | null): SavedRun | 'spoiled' | null {
  if (!text) return null;
  try {
    const run = JSON.parse(text) as SavedRun, { hero, dungeon, table } = run;
    if (run.format !== FORMAT || !WEAPON_IDS.includes(hero.weapon) || !FLOORS[run.floor] || !dungeon.rooms[run.room] || !(hero.numbers.hp > 0 || hero.numbers.armor > 0)) return 'spoiled';
    const spells = Object.keys(SPELLS) as (keyof typeof SPELLS)[], upgrades = Object.keys(UPGRADES) as (keyof typeof UPGRADES)[];
    hero.artifacts = known(ARTIFACT_IDS, hero.artifacts);
    hero.forms = known(FORM_IDS, hero.forms);
    hero.curses = known(CURSE_IDS, hero.curses);
    // Up to v0.6.2 the Glass Blade added 80% and never broke: as much as it adds now with one piece missing
    if (hero.artifacts.includes('glass')) hero.numbers.cracks ??= 1;
    // Up to v0.7.0 the chance of loot was added up straight, and Bad Luck took a quarter of a point instead of a half
    const mods = hero.mods as Partial<typeof hero.mods> & { dropChance?: number };
    mods.luck ??= 1 + (mods.dropChance ?? 0) - (hero.curses.includes('badluck') ? CURSE.badluck - 0.25 : 0);
    delete mods.dropChance;
    hero.upgrades = hero.upgrades.filter(([id]) => upgrades.includes(id));
    hero.spells = hero.spells.map((id) => (id && spells.includes(id) ? id : null));
    const items: readonly ItemId[] = [...ARTIFACT_IDS, ...spells];
    nameCracks(dungeon.rooms);
    // Up to v0.9.3 the deeds of the hero were only counted, and the sign of the result moved the chance by a quarter
    const old = run as Partial<SavedRun> & { leaning?: number; guest?: GuestId | null };
    old.lean ??= -Math.sign(old.leaning ?? 0) * 0.25 || 0;
    delete old.leaning;
    // ... and there was never more than one gate
    old.guests ??= old.guest ? [old.guest] : [];
    delete old.guest;
    for (const room of dungeon.rooms as (Room & { guest?: { dir: Dir; kind: GuestId } })[]) {
      if (room.guest) room.guests = { [room.guest.dir]: room.guest.kind };
      delete room.guest;
    }
    for (const room of dungeon.rooms) {
      room.props = room.props.filter(({ kind }) => kind in PROPS);
      room.waves = room.waves.map((wave) => wave.filter((kind) => kind in ENEMIES));
      room.pickups = room.pickups.filter((spot) => !isItem(spot) || items.includes(spot.id));
      for (const spot of room.pickups) if (!isItem(spot)) spot.kind = RENAMED[spot.kind] ?? spot.kind;
      room.goods = known(items, room.goods);
    }
    if (table) table.cards = known<Card>([...upgrades, ...FORM_IDS, ...ARTIFACT_IDS], table.cards);
    return { ...run, table: table?.cards.length ? table : null };
  } catch { return 'spoiled'; }
}

export function openRun(): SavedRun | 'spoiled' | null {
  try { return readRun(localStorage.getItem(KEY)); } catch { return null; }
}

export function writeRun(run: Omit<SavedRun, 'format' | 'version'>): void {
  try { localStorage.setItem(KEY, JSON.stringify({ format: FORMAT, version: VERSION, ...run })); } catch { /* the game goes on, only without a way back */ }
}

export function forgetRun(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ }
}
