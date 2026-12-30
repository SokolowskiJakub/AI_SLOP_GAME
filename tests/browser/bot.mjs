// Measures difficulty: a bot plays full runs and collects artifacts and spells.
// Usage: node tests/browser/bot.mjs [dodge skill 0-1] [first seed] [seconds of work] [weapon]
import { playRuns } from './botPlayer.mjs';
import { finish, openGame, startRun } from './open.mjs';

const [skill = 0.7, first = 1, budget = 35] = process.argv.slice(2, 5).map(Number);
const weapon = process.argv[5] ?? 'sword';
const { browser, page, errors } = await openGame({ width: 960, height: 540 });
await startRun(page);
const runs = await playRuns(page, { skill, first, budget, weapon });

const won = runs.filter((r) => r.end === 'won'), stuck = runs.filter((r) => r.end === 'hung'), cut = runs.filter((r) => r.end === 'cut');
const avg = (l, k) => (l.length ? (l.reduce((a, r) => a + r[k], 0) / l.length).toFixed(1) : '-');
console.log(`${weapon}, dodge ${skill}: runs ${runs.length}, won ${won.length}, hung ${stuck.length}, out of time ${cut.length} | deaths per floor ${[1, 2, 3, 4].map((f) => `${runs.filter((r) => r.end === 'dead' && r.floor === f).length} (boss ${runs.filter((r) => r.end === 'dead' && r.floor === f && r.boss).length})`).join(', ')} | winning time ${avg(won, 'time')} s | rooms ${avg(runs, 'rooms')} | half hearts lost ${avg(runs, 'lost')} | level ${avg(runs, 'level')} | chests opened ${avg(runs, 'opened')} | hidden rooms ${avg(runs, 'secrets')} | arenas won ${runs.reduce((a, r) => a + r.prizes, 0)} of ${runs.reduce((a, r) => a + r.bells, 0)}`);
if (stuck.length) console.log(JSON.stringify(stuck.slice(0, 4)));
if (errors.length) console.log('errors:', errors.slice(0, 3));
await finish(browser, stuck.length || errors.length ? 1 : 0);
