// Bot przechodzi całe wyprawy w przyspieszonym czasie i mierzy trudność.
// Użycie: node tests/browser/bot.mjs [skuteczność uników 0-1] [pierwsze ziarno] [sekundy pracy] [sword|bow]
import { finish, openGame } from './open.mjs';

const [skill = 0.7, first = 1, budget = 35, weapon = 'sword'] = process.argv.slice(2).map((v, i) => (i < 3 ? Number(v) : v));
const { browser, page, errors } = await openGame({ width: 960, height: 540 });
await page.mouse.click(480, 400);
await page.waitForTimeout(700);

const runs = await page.evaluate(async ({ skill, first, budget, weapon }) => {
  const game = window.podziemie;
  game.loop.stop();
  const s = game.scene.getScene('game');
  let now = performance.now();
  const DT = 1000 / 60;
  const step = () => { now += DT; game.headlessStep(now, DT); };
  const until = performance.now() + budget * 1000;
  const results = [];
  const TARGET = { n: [240, 12], s: [240, 238], w: [4, 131], e: [476, 131] };

  for (let seed = first; performance.now() < until; seed++) {
    game.scene.stop('game');
    game.scene.start('game', { seed });
    for (let i = 0; i < 5; i++) step();
    const field = new s.flow.constructor();
    const seen = new WeakMap();
    let spaceWas = false, stuck = 0;

    // Droga do najbliższej nieodwiedzonej komnaty; finał na końcu.
    const nextDoor = () => {
      const rooms = s.dungeon.rooms, from = { [s.room.id]: null }, q = [s.room.id], open = [];
      while (q.length) {
        const id = q.shift();
        if (!rooms[id].cleared) { open.push(id); continue; }
        for (const [d, to] of Object.entries(rooms[id].doors)) if (!(to in from)) { from[to] = [id, d]; q.push(to); }
      }
      let id = open.find((i) => rooms[i].kind !== 'final') ?? open[0];
      if (id === undefined) return null;
      while (from[id][0] !== s.room.id) id = from[id][0];
      return from[id][1];
    };
    const goTo = (x, y) => {
      const p = s.player;
      field.build(s.grid, x, y);
      const n = s.grid.lineClear(p.x, p.y - 3, x, y, 5) ? { x, y } : field.next(p.x, p.y - 3) ?? { x, y };
      const dx = n.x - p.x, dy = n.y - (p.y - 3), d = Math.hypot(dx, dy);
      return d < 2 ? [0, 0] : [dx / d, dy / d];
    };
    s.readInput = () => {
      const p = s.player;
      const input = { mx: 0, my: 0, aimX: p.x + 10, aimY: p.cy, attackPressed: false, attackHeld: false, dodgePressed: false };
      if (s.room.cleared) {
        const heart = s.pickups.find((k) => k.kind === (p.hp < 10 ? 'heart' : weapon === 'bow' ? 'bow' : ''));
        const relic = s.pickups.find((k) => k.kind === 'artifact');
        let t = heart ? [heart.x, heart.y - 3] : relic ? [relic.x, relic.y - 3] : s.stairs ? [240, 127] : null;
        if (!t) { const d = nextDoor(); if (d) t = TARGET[d]; }
        if (t) [input.mx, input.my] = goTo(...t);
        return input;
      }
      p.select(weapon);
      let target = null, best = 1e9;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - p.x, e.cy - p.cy) + (weapon === 'sword' && e.kind === 'cultist' ? -30 : 0);
        if (d < best) { best = d; target = e; }
      }
      // Zagrożenia: każde ocenia raz i zauważa z prawdopodobieństwem równym skuteczności.
      const notice = (o, key) => { if (seen.get(o)?.key !== key) seen.set(o, { key, ok: Math.random() < skill }); return seen.get(o).ok; };
      let away = null;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - p.x, e.cy - p.cy);
        const danger = (e.kind === 'skeleton' && e.state === 'windup' && e.t < 0.12 && d < 36) || (e.kind === 'ghoul' && e.state === 'strike' && d < 48);
        if (e.state === 'move') seen.delete(e);
        if (danger && notice(e, 'a')) {
          const a = Math.atan2(p.cy - e.cy, p.x - e.x) + (e.kind === 'ghoul' ? 1.5 : 0.4);
          away = [Math.cos(a), Math.sin(a)];
        }
      }
      for (const o of s.projectiles) {
        const dx = p.x - o.x, dy = p.cy - o.y;
        if (o.fromPlayer || Math.hypot(dx, dy) > 24 || dx * o.vx + dy * o.vy < 0 || !notice(o, 'a')) continue;
        const l = Math.hypot(o.vx, o.vy);
        away = [-o.vy / l, o.vx / l];
      }
      if (target) {
        input.aimX = target.x; input.aimY = target.cy;
        const d = Math.hypot(target.x - p.x, target.cy - p.cy);
        if (weapon === 'sword') {
          if (d > 26) [input.mx, input.my] = goTo(target.x, target.y - 3);
          input.attackHeld = d < 36;
        } else {
          if (d < 75) { const a = Math.atan2(p.cy - target.cy, p.x - target.x) + 0.6; input.mx = Math.cos(a); input.my = Math.sin(a); }
          else if (!s.grid.lineClear(p.x, p.y - 3, target.x, target.y - 3, 3)) [input.mx, input.my] = goTo(target.x, target.y - 3);
          input.attackHeld = p.charge < 0.95;
        }
      } else [input.mx, input.my] = goTo(240, 131);
      if (away && !spaceWas) { [input.mx, input.my] = away; input.dodgePressed = true; }
      spaceWas = !!away;
      return input;
    };

    let steps = 0;
    while (!s.finished && steps < 60 * 900 && performance.now() < until + 15000) {
      const px = s.player.x, py = s.player.y, room = s.room.id, kills = s.stats.kills;
      for (let i = 0; i < 60; i++) { if (s.choice) s.pick(Math.floor(Math.random() * s.choice.length)); step(); }
      steps += 60;
      const still = Math.hypot(s.player.x - px, s.player.y - py) < 1 && room === s.room.id && kills === s.stats.kills && !s.enemies.length && !s.pending.length;
      stuck = still ? stuck + 1 : 0;
      if (stuck > 8) break;
      if (steps % 1200 === 0) await new Promise((r) => setTimeout(r));
    }
    results.push({ seed, end: s.finished ?? 'zawieszenie', time: Math.round(s.stats.time), rooms: s.stats.rooms, kills: s.stats.kills, lost: s.stats.damage, level: s.player.level, relics: [...s.player.artifacts], at: [s.room.id, Math.round(s.player.x), Math.round(s.player.y)] });
    for (let i = 0; i < 80; i++) step();
  }
  return results;
}, { skill, first, budget, weapon });

const won = runs.filter((r) => r.end === 'won'), stuck = runs.filter((r) => r.end === 'zawieszenie');
const avg = (l, k) => (l.length ? (l.reduce((a, r) => a + r[k], 0) / l.length).toFixed(1) : '-');
console.log(`${weapon}, uniki ${skill}: wypraw ${runs.length}, wygrane ${won.length}, zawieszone ${stuck.length} | czas wygranej ${avg(won, 'time')} s | komnaty ${avg(runs, 'rooms')} | stracone połówki ${avg(runs, 'lost')} | poziom ${avg(runs, 'level')}`);
if (stuck.length) console.log(JSON.stringify(stuck.slice(0, 4)));
if (errors.length) console.log('błędy:', errors.slice(0, 3));
await finish(browser, stuck.length || errors.length ? 1 : 0);
