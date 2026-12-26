// Porównuje siłę zaklęć albo broni: ten sam bot przechodzi te same lochy z każdą z nich osobno.
// Bohater nie ginie i nie dostaje nagród, więc liczą się utracone połówki serc i czas walki.
// Użycie: node tests/browser/balance.mjs [spells | weapons] [ile wypraw] [które, po przecinku]
import { playRuns } from './botPlayer.mjs';
import { finish, openGame } from './open.mjs';

const [what = 'spells', runsEach = '60', only] = process.argv.slice(2);
const count = Number(runsEach), spells = what === 'spells';
const all = spells ? ['blink', 'spirits', 'fireball', 'ward', 'frost', 'storm'] : ['axe', 'daggers', 'spear', 'bow', 'staff'];
/** Pierwsza pozycja to punkt odniesienia: miecz bez zaklęć. */
const names = ['', ...(only?.split(',') ?? all)];
/** Karty dzielące pracę nad jedną pozycją; razem najwyżej 14, żeby nie zapchać procesora. */
const tabs = Math.max(1, Math.min(count, Math.floor(14 / names.length)));
const browsers = [];
const errors = [];
const play = async (name, tab) => {
  const game = await openGame({ width: 640, height: 360 });
  browsers.push(game.browser);
  await game.page.mouse.click(320, 270);
  await game.page.waitForFunction(() => window.podziemie.scene.getScene('game').stats?.time > 0.1, null, { timeout: 30000 });
  const runs = await playRuns(game.page, { first: 1 + tab * 100, count: Math.ceil(count / tabs), budget: 60, weapon: spells || !name ? 'sword' : name, spells: spells && name ? [name] : [], measure: true });
  errors.push(...game.errors);
  return runs;
};
const table = await Promise.all(names.map(async (name) => [name, (await Promise.all(Array.from({ length: tabs }, (_, tab) => play(name, tab)))).flat()]));
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const base = new Map(table[0][1].map((r) => [r.seed, r]));
console.log(`wypraw na pozycję: ${table.map(([, r]) => r.length).join('/')}`);
for (const [name, runs] of table) {
  const pairs = runs.filter((r) => base.has(r.seed));
  const saved = pairs.map((r) => base.get(r.seed).lost - r.lost), faster = pairs.map((r) => base.get(r.seed).fight - r.fight);
  const se = (l) => Math.sqrt(mean(l.map((v) => (v - mean(l)) ** 2)) / l.length);
  console.log(`${(name || (spells ? 'bez zaklęcia' : 'sword')).padEnd(13)} rzuty ${mean(runs.map((r) => r.casts)).toFixed(1)} | utracone ${mean(runs.map((r) => r.lost)).toFixed(1)} | walka ${mean(runs.map((r) => r.fight)).toFixed(0)} s`
    + (name ? ` | zysk: ${mean(saved).toFixed(1)} ± ${se(saved).toFixed(1)} połówki, ${mean(faster).toFixed(0)} ± ${se(faster).toFixed(0)} s` : ''));
}
if (errors.length) console.log('błędy:', errors.slice(0, 3));
await Promise.race([Promise.all(browsers.map((b) => b.close())), new Promise((r) => setTimeout(r, 3000))]);
await finish(browsers[0], errors.length ? 1 : 0);
