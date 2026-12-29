// Compares spells, weapons or cards after a boss (transformations, boons): the same bot plays the same dungeons with each of them separately.
// The hero cannot die and gets no rewards, so what counts is half hearts lost and fight time.
// Usage: node tests/browser/balance.mjs [spells | weapons | cards | own] [runs each] [which ones, comma separated] [weapon for cards]
// "own" plays every weapon three times: as it is, with the transformation that belongs to it, and with the Wrath of the Fallen as a yardstick.
import { playRuns } from './botPlayer.mjs';
import { finish, openGame, startRun } from './open.mjs';

const [what = 'spells', runsEach = '60', only, hand = 'sword'] = process.argv.slice(2);
const count = Number(runsEach), picked = only?.split(',');
const OWN = { sword: 'riposte', axe: 'thrownAxe', daggers: 'pistol', spear: 'vault', bow: 'quiver', crossbow: 'cannon', chakram: 'yinYang', staff: 'ray', tome: 'inks', orbs: 'constellation' }, WEAPONS = Object.keys(OWN);
const CARDS = ['wrath', 'vampirism', 'glassScythe', 'chainLightning', 'cuttingDodge', 'voidStep', 'fireTrail', 'hungryMagic', 'rampage'];
const SPELLS = ['blink', 'spirits', 'fireball', 'ward', 'frost', 'storm', 'firewall', 'bell', 'stoneEye', 'soulChain', 'undo', 'hallucination', 'swap', 'double'];
/** Cards come after the first boss, so they are tried on the second floor. */
const carded = (weapon, card) => ({ weapon, floor: 1, spells: ['storm'], cards: card ? [card] : [] });
/** What is played: its name, the options of the bot, and the entry it is compared with. */
const entry = (name, options, base) => ({ name, options, base, runs: [] });
const against = (base, others) => [base, ...others.map(([name, options]) => entry(name, options, base))];
const table = {
  spells: () => against(entry('no spell', { weapon: 'sword' }), (picked ?? SPELLS).map((id) => [id, { weapon: 'sword', spells: [id] }])),
  weapons: () => against(entry('sword', { weapon: 'sword' }), (picked ?? WEAPONS.slice(1)).map((id) => [id, { weapon: id }])),
  cards: () => against(entry(hand, carded(hand)), (picked ?? CARDS).map((id) => [id, carded(hand, id)])),
  own: () => (picked ?? WEAPONS).flatMap((id) => against(entry(id, carded(id)), [OWN[id], 'wrath'].map((card) => [`  ${card}`, carded(id, card)]))),
}[what]();
/** Browsers working at the same time. More of them finish sooner, but take the whole processor away from its owner. */
const AT_ONCE = 4;
/** Runs are played in portions, so that all browsers stay busy until the end. */
const PORTION = 6;
const browsers = [], errors = [];
const jobs = table.flatMap((e) => Array.from({ length: Math.ceil(count / PORTION) }, (_, i) => ({ ...e, first: 1 + i * 100 })));
const work = async () => {
  const game = await openGame({ width: 640, height: 360 });
  browsers.push(game.browser);
  await startRun(game.page);
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    job.runs.push(...await playRuns(game.page, { first: job.first, count: Math.min(PORTION, count), budget: 60, measure: true, ...job.options }));
  }
  errors.push(...game.errors);
};
await Promise.all(Array.from({ length: Math.min(AT_ONCE, jobs.length) }, work));
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const error = (l) => Math.sqrt(mean(l.map((v) => (v - mean(l)) ** 2)) / l.length);
console.log(`runs per entry: ${table.map((e) => e.runs.length).join('/')}`);
for (const { name, runs, base } of table) {
  const of = (key) => mean(runs.map((r) => r[key]));
  let line = `${name.padEnd(16)} casts ${of('casts').toFixed(1)} | lost ${of('lost').toFixed(1)} | healed ${of('healed').toFixed(1)} | fight ${of('fight').toFixed(0)} s`;
  if (base) {
    const before = new Map(base.runs.map((r) => [r.seed, r])), pairs = runs.filter((r) => before.has(r.seed));
    const saved = pairs.map((r) => before.get(r.seed).lost - r.lost), faster = pairs.map((r) => before.get(r.seed).fight - r.fight);
    line += ` | gain: ${mean(saved).toFixed(1)} ± ${error(saved).toFixed(1)} half hearts, ${mean(faster).toFixed(0)} ± ${error(faster).toFixed(0)} s (${(100 * mean(faster) / mean(base.runs.map((r) => r.fight))).toFixed(0)}%)`;
  }
  console.log(line);
}
for (const { name, runs } of table) for (const r of runs) if (r.slow) console.log(`fight longer than 3 minutes: ${name.trim()}, seed ${r.seed}`, JSON.stringify(r.slow));
if (errors.length) console.log('errors:', errors.slice(0, 3));
await Promise.race([Promise.all(browsers.map((b) => b.close())), new Promise((r) => setTimeout(r, 3000))]);
await finish(browsers[0], errors.length ? 1 : 0);
