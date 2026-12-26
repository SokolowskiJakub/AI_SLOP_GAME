// Compares spells or weapons: the same bot plays the same dungeons with each of them separately.
// The hero cannot die and gets no rewards, so what counts is half hearts lost and fight time.
// Usage: node tests/browser/balance.mjs [spells | weapons] [runs each] [which ones, comma separated]
import { playRuns } from './botPlayer.mjs';
import { finish, openGame } from './open.mjs';

const [what = 'spells', runsEach = '60', only] = process.argv.slice(2);
const count = Number(runsEach), spells = what === 'spells';
const all = spells ? ['blink', 'spirits', 'fireball', 'ward', 'frost', 'storm'] : ['axe', 'daggers', 'spear', 'bow', 'staff'];
/** The first entry is the baseline: a sword without spells. */
const names = ['', ...(only?.split(',') ?? all)];
/** Browser tabs sharing the work on one entry; at most 14 in total, to keep the processor usable. */
const tabs = Math.max(1, Math.min(count, Math.floor(14 / names.length)));
const browsers = [];
const errors = [];
const play = async (name, tab) => {
  const game = await openGame({ width: 640, height: 360 });
  browsers.push(game.browser);
  await game.page.mouse.click(320, 270);
  await game.page.waitForFunction(() => window.__game.scene.getScene('game').stats?.time > 0.1, null, { timeout: 30000 });
  const runs = await playRuns(game.page, { first: 1 + tab * 100, count: Math.ceil(count / tabs), budget: 60, weapon: spells || !name ? 'sword' : name, spells: spells && name ? [name] : [], measure: true });
  errors.push(...game.errors);
  return runs;
};
const table = await Promise.all(names.map(async (name) => [name, (await Promise.all(Array.from({ length: tabs }, (_, tab) => play(name, tab)))).flat()]));
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const base = new Map(table[0][1].map((r) => [r.seed, r]));
console.log(`runs per entry: ${table.map(([, r]) => r.length).join('/')}`);
for (const [name, runs] of table) {
  const pairs = runs.filter((r) => base.has(r.seed));
  const saved = pairs.map((r) => base.get(r.seed).lost - r.lost), faster = pairs.map((r) => base.get(r.seed).fight - r.fight);
  const se = (l) => Math.sqrt(mean(l.map((v) => (v - mean(l)) ** 2)) / l.length);
  console.log(`${(name || (spells ? 'no spell' : 'sword')).padEnd(13)} casts ${mean(runs.map((r) => r.casts)).toFixed(1)} | lost ${mean(runs.map((r) => r.lost)).toFixed(1)} | fight ${mean(runs.map((r) => r.fight)).toFixed(0)} s`
    + (name ? ` | gain: ${mean(saved).toFixed(1)} ± ${se(saved).toFixed(1)} half hearts, ${mean(faster).toFixed(0)} ± ${se(faster).toFixed(0)} s` : ''));
}
if (errors.length) console.log('errors:', errors.slice(0, 3));
await Promise.race([Promise.all(browsers.map((b) => b.close())), new Promise((r) => setTimeout(r, 3000))]);
await finish(browsers[0], errors.length ? 1 : 0);
