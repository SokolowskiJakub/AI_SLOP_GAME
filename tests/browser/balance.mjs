// Compares spells, weapons or cards after a boss (transformations, boons): the same bot plays the same dungeons with each of them separately.
// The hero cannot die and gets no rewards, so what counts is half hearts lost and fight time.
// Usage: node tests/browser/balance.mjs [spells | weapons | cards] [runs each] [which ones, comma separated] [weapon for cards]
import { playRuns } from './botPlayer.mjs';
import { finish, openGame, startRun } from './open.mjs';

const [what = 'spells', runsEach = '60', only, hand = 'sword'] = process.argv.slice(2);
const count = Number(runsEach), spells = what === 'spells', cards = what === 'cards';
const all = cards ? ['wrath', 'vampirism', 'glassScythe', 'chainLightning', 'cuttingDodge', 'voidStep', 'fireTrail', 'hungryMagic', 'rampage'] : spells ? ['blink', 'spirits', 'fireball', 'ward', 'frost', 'storm', 'firewall', 'bell', 'stoneEye', 'soulChain', 'undo', 'hallucination', 'swap', 'double'] : ['axe', 'daggers', 'spear', 'bow', 'crossbow', 'chakram', 'staff', 'tome', 'orbs'];
/** The first entry is the baseline: a sword without spells, or the weapon without any card. */
const names = ['', ...(only?.split(',') ?? all)];
/** Browsers working at the same time. More of them finish sooner, but take the whole processor away from its owner. */
const AT_ONCE = 4;
/** Runs are played in portions, so that all browsers stay busy until the end. */
const PORTION = 6;
const table = names.map((name) => [name, []]), browsers = [], errors = [];
const jobs = table.flatMap(([name, runs]) => Array.from({ length: Math.ceil(count / PORTION) }, (_, i) => ({ name, runs, first: 1 + i * 100 })));
const work = async () => {
  const game = await openGame({ width: 640, height: 360 });
  browsers.push(game.browser);
  await startRun(game.page);
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { name, runs, first } = job;
    runs.push(...await playRuns(game.page, { first, count: Math.min(PORTION, count), budget: 60, measure: true, ...(cards
      // The cards come after the first boss, so they are tried on the second floor.
      ? { weapon: hand, floor: 1, spells: ['storm'], cards: name ? [name] : [] }
      : { weapon: spells || !name ? 'sword' : name, spells: spells && name ? [name] : [] }) }));
  }
  errors.push(...game.errors);
};
await Promise.all(Array.from({ length: Math.min(AT_ONCE, jobs.length) }, work));
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const base = new Map(table[0][1].map((r) => [r.seed, r]));
console.log(`runs per entry: ${table.map(([, r]) => r.length).join('/')}`);
for (const [name, runs] of table) {
  const pairs = runs.filter((r) => base.has(r.seed));
  const saved = pairs.map((r) => base.get(r.seed).lost - r.lost), faster = pairs.map((r) => base.get(r.seed).fight - r.fight);
  const se = (l) => Math.sqrt(mean(l.map((v) => (v - mean(l)) ** 2)) / l.length);
  console.log(`${(name || (spells ? 'no spell' : hand)).padEnd(13)} casts ${mean(runs.map((r) => r.casts)).toFixed(1)} | lost ${mean(runs.map((r) => r.lost)).toFixed(1)} ${cards ? ` | healed ${mean(runs.map((r) => r.healed)).toFixed(1)}` : ''} | fight ${mean(runs.map((r) => r.fight)).toFixed(0)} s`
    + (name ? ` | gain: ${mean(saved).toFixed(1)} ± ${se(saved).toFixed(1)} half hearts, ${mean(faster).toFixed(0)} ± ${se(faster).toFixed(0)} s` : ''));
}
for (const [name, runs] of table) for (const r of runs) if (r.slow) console.log(`fight longer than 3 minutes: ${name || 'baseline'}, seed ${r.seed}`, JSON.stringify(r.slow));
if (errors.length) console.log('errors:', errors.slice(0, 3));
await Promise.race([Promise.all(browsers.map((b) => b.close())), new Promise((r) => setTimeout(r, 3000))]);
await finish(browsers[0], errors.length ? 1 : 0);
