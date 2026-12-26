/** Volume of each group of sounds, remembered between visits. */
export const GROUPS = ['all', 'music', 'hero', 'foes', 'spells', 'world'] as const;
/** all: everything together; hero: weapons, dodges and wounds; world: doors, chests, loot and menus. */
export type Group = (typeof GROUPS)[number];

/** Settings go from 0 to this many steps. */
export const STEPS = 10;
/** At this setting sounds play just as they were mixed, so there is some room to make them louder. */
const NORMAL = 8;
const KEY = 'slop-and-sorcery.volume';

const levels = Object.fromEntries(GROUPS.map((g) => [g, NORMAL])) as Record<Group, number>;
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<Group, unknown>>;
  for (const g of GROUPS) if (Number.isInteger(saved[g])) levels[g] = clamp(saved[g] as number);
} catch { /* the defaults stay */ }

function clamp(level: number): number { return Math.max(0, Math.min(STEPS, level)); }

export const levelOf = (group: Group): number => levels[group];
/** The ear hears loudness unevenly, so the gain grows with the square of the setting. */
export const gainOf = (group: Group): number => (levels[group] / NORMAL) ** 2;

export function saveLevel(group: Group, level: number): void {
  levels[group] = clamp(Math.round(level));
  // Some browsers block storage for files opened from disk
  try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* the setting lasts until the page is closed */ }
}
