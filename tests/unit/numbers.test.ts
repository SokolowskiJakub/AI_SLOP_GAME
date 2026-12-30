import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ENEMIES, HP_PER_DEPTH, type EnemyKind } from '../../src/data/balance';
import { BOSSES, BOSS_CALLS, BOSS_RAGE, SHELL, type BossId } from '../../src/data/bosses';
import { FLOORS, HP_PER_FLOOR, READERS } from '../../src/data/floors';
import { UP, xpToNext } from '../../src/data/upgrades';
import { en } from '../../src/i18n/en';

/** Rooms with a fight are at most this far from the entrance; see tryGenerate in src/world/dungeon.ts. */
const FURTHEST = 6;
const ROMAN = ['I', 'II', 'III', 'IV', 'V'], floors = FLOORS.map((_, i) => i), ways = Array.from({ length: FURTHEST }, (_, i) => i + 1);
const share = (depth: number, floor: number): number => 1 + HP_PER_DEPTH * (depth - 1) + HP_PER_FLOOR * floor;
const row = (cells: (string | number)[]): string => `| ${cells.join(' | ')} |`;
const table = (head: string[], left: number, rows: (string | number)[][]): string => [row(head), `|${head.map((_, i) => (i < left ? '---' : '---:')).join('|')}|`, ...rows.map(row)].join('\n');
const percent = (n: number): string => `${Math.round(n * 100)}%`;
const name = (id: EnemyKind | BossId): string => en.chronicle.culprits[id][0];

/** The floors where an enemy can be met in an ordinary fight; readers live in the Grimoire of any floor. */
const lives = (kind: EnemyKind): number[] => floors.filter((f) => READERS.includes(kind) || FLOORS[f].early.includes(kind) || FLOORS[f].late.includes(kind));
const range = (kind: EnemyKind, floor: number): string => [1, FURTHEST].map((d) => Math.round(ENEMIES[kind].hp * share(d, floor))).join(' to ');

const growth = (): string => table(['Floor', ...ways.map((d) => `Room ${d}`)], 1, floors.map((f) => [en.floorName(f), ...ways.map((d) => percent(share(d, f)))]));

function page(): string {
  const kinds = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => lives(k).length).sort((a, b) => lives(a)[0] - lives(b)[0] || ENEMIES[a].hp - ENEMIES[b].hp);
  let total = 0;
  const levels = Array.from({ length: 15 }, (_, i) => [i + 2, xpToNext(i + 1), total += xpToNext(i + 1)]);
  const insight = UP.insight.map((_, i) => percent(UP.insight.slice(0, i + 1).reduce((a, b) => a + b, 0)));
  return `# The numbers

How much health everybody has, how it grows on the way down, and what experience is worth. This page is made from the data of the game: a test compares the two, and \`npm test -- -u\` writes it anew.

## Bosses

${table(['Floor', 'Boss', 'Health', 'Calls helpers at', 'Goes into a rage below', 'Souls'], 2, FLOORS.map(({ boss }, i) => [ROMAN[i], name(boss), BOSSES[boss].hp, BOSS_CALLS.map((c) => Math.round(BOSSES[boss].hp * c)).join(' and '), Math.round(BOSSES[boss].hp * BOSS_RAGE), BOSSES[boss].xp || 'the run is won']))}

The health of a boss is always the same. The shell of the Bellfounder lets only ${percent(SHELL.armor)} of the damage through, and ${percent(SHELL.open)} while it is cracked.

## How the health of enemies grows

Every room between an enemy and the entrance of the floor adds **${percent(HP_PER_DEPTH)}** of its basic health, and every floor adds another **${percent(HP_PER_FLOOR)}**. A room next to the entrance is the first one, and none is further than the sixth.

${growth()}

## Health and souls of every enemy

From the first room to the sixth, on every floor where the enemy lives. Souls are experience, and their number does not depend on the floor.

${table(['Enemy', 'Souls', 'Basic health', ...floors.map((f) => `Floor ${ROMAN[f]}`)], 1, kinds.map((k) => [name(k), ENEMIES[k].xp, ENEMIES[k].hp, ...floors.map((f) => (lives(k).includes(f) ? range(k, f) : ''))]))}

A chest may turn out to be a mimic: ${ENEMIES.mimic.hp} basic health and ${ENEMIES.mimic.xp} souls. The Blood Arena and the helpers of bosses follow the same rules.

## Experience and levels

The second level takes ${xpToNext(1)} souls, and every next one ${xpToNext(2) - xpToNext(1)} more than the one before. A floor usually gives about three levels, and every level is a choice of one upgrade out of three.

${table(['Level', 'Souls for this level', 'Souls in all'], 0, levels)}

The upgrade ${en.upgrades.insight[0]} makes every soul worth more: by ${insight.slice(0, -1).join(', then ')} and in the end by ${insight.at(-1)}.
`;
}

it('the page with the numbers says what the game does', async () => {
  await expect(page()).toMatchFileSnapshot('../../docs/numbers.md');
});

it('and so does the short version in the README', () => {
  const readme = readFileSync('README.md', 'utf8');
  floors.forEach((f) => expect(readme).toContain(`**${name(FLOORS[f].boss)}**<br>${en.floorName(f).replace(/^[IVX]+\. /, '')} | ${BOSSES[FLOORS[f].boss].hp} |`));
  expect(readme).toContain(growth());
  expect(readme).toContain(`takes ${xpToNext(1)} souls, and every next one ${xpToNext(2) - xpToNext(1)} more`);
});
