// Mierzy trudność: bot przechodzi całe wyprawy, zbiera artefakty i zaklęcia.
// Użycie: node tests/browser/bot.mjs [skuteczność uników 0-1] [pierwsze ziarno] [sekundy pracy] [broń]
import { playRuns } from './botPlayer.mjs';
import { finish, openGame } from './open.mjs';

const [skill = 0.7, first = 1, budget = 35] = process.argv.slice(2, 5).map(Number);
const weapon = process.argv[5] ?? 'sword';
const { browser, page, errors } = await openGame({ width: 960, height: 540 });
await page.mouse.click(480, 400);
await page.waitForTimeout(700);
const runs = await playRuns(page, { skill, first, budget, weapon });

const won = runs.filter((r) => r.end === 'won'), stuck = runs.filter((r) => r.end === 'zawieszenie');
const avg = (l, k) => (l.length ? (l.reduce((a, r) => a + r[k], 0) / l.length).toFixed(1) : '-');
console.log(`${weapon}, uniki ${skill}: wypraw ${runs.length}, wygrane ${won.length}, zawieszone ${stuck.length} | śmierci na piętrach ${[1, 2, 3].map((f) => `${runs.filter((r) => r.end === 'dead' && r.floor === f).length} (boss ${runs.filter((r) => r.end === 'dead' && r.floor === f && r.boss).length})`).join(', ')} | czas wygranej ${avg(won, 'time')} s | komnaty ${avg(runs, 'rooms')} | stracone połówki ${avg(runs, 'lost')} | poziom ${avg(runs, 'level')} | otwarte skrzynie ${avg(runs, 'opened')}`);
if (stuck.length) console.log(JSON.stringify(stuck.slice(0, 4)));
if (errors.length) console.log('błędy:', errors.slice(0, 3));
await finish(browser, stuck.length || errors.length ? 1 : 0);
