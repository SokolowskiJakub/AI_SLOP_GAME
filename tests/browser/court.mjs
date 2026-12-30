// Checks the arena with the bell: how often it comes, the waves, the time to breathe and the prize behind bars.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, court, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  /** Waits for the runes to turn into enemies, counts everybody and takes them down, also those who dive or leave somebody behind. */
  const beat = () => {
    step(1.4);
    const kinds = s.enemies.map((e) => e.kind);
    for (let i = 0; i < 200 && (s.enemies.length || s.pending.length); i++) { s.player.hp = s.player.maxHp; for (const e of [...s.enemies]) { e.dodgeT = 0; e.hurt(9999, 0, 0, false); } step(0.05); }
    return kinds;
  };
  const DOOR = { n: [240, 19], s: [240, 231], w: [8, 128], e: [472, 128] };
  const shut = () => Object.keys(s.room.doors).every((d) => s.grid.solidAt(...DOOR[d]));
  const ring = () => { s.player.placeAt(240, 143); step(0.05); const text = s.prompt.visible ? s.prompt.text : null; s.interact(); return text; };
  const prize = () => s.pickups.find((k) => k.spot.kind === 'artifact');
  const leave = () => { const start = s.dungeon.rooms[0], room = s.room; s.enterRoom(start, null); step(0.1); s.enterRoom(room, Object.keys(room.doors)[0]); step(0.1); };
  const fightAll = () => { ring(); const sizes = []; for (let i = 0; i < 5; i++) { sizes.push(beat().length); if (i < 4) step(3.05); } step(0.2); return sizes; };

  // --- How often it comes
  const chances = [], real = s.luck;
  s.luck = function (name, of) { const stream = real.call(s, name, of); return name === 'arena' ? { chance: (c) => { chances.push(Math.round(c * 100)); return chances.length === 3; } } : stream; };
  s.withoutArena = 0;
  const seen = [];
  for (let i = 0; i < 5; i++) { s.floor = Math.min(i, 2); s.seenPlans = []; s.startFloor(); seen.push(s.dungeon.rooms.some((r) => r.kind === 'arena')); }
  delete s.luck;
  check('20% at first, 20 points more on every floor without one, and anew once it has come', chances.join() === '20,40,60,20,40' && seen.join() === 'false,false,true,false,false', [chances, seen]);

  // --- Before the bell
  let { p, room } = court();
  step(3);
  check('nobody comes until the bell rings', s.room.cleared && !s.enemies.length && !s.pending.length && !shut(), [s.enemies.length]);
  const caged = prize(), id = caged.spot.id;
  p.placeAt(caged.spot.x, caged.spot.y); step(0.1); s.interact(); step(0.1);
  const bars = () => s.children.list.filter((o) => o.texture?.key === 'prizecage-bars').length;
  check('the prize can be seen between the bars, but not taken', bars() === 1 && caged.image.visible && prize() === caged && !p.artifacts.has?.(id) && ![...p.artifacts].includes(id), id);
  leave();
  check('the hero may leave and come back: the same prize, the bell still waits', prize()?.spot.id === id && s.arena && !s.arena.open && !s.room.uses, prize()?.spot.id);
  p.placeAt(60, 60); step(0.05);
  check('the bell is out of reach from afar', !s.arena.prompt, '');

  // --- Five waves
  const text = ring();
  step(0.1);
  check('F at the bell shuts the doors and calls the first wave', /bell/.test(text) && !s.room.cleared && s.arena.wave === 1 && shut(), [text, s.arena.wave]);
  const sizes = [], rests = [], kinds = [];
  for (let wave = 1; wave <= 5; wave++) {
    const who = beat();
    sizes.push(who.length); kinds.push(who);
    if (wave === 5) break;
    // Nobody comes for three seconds, then the next wave is called
    let t = 0;
    while (s.arena.wave === wave && t < 6) { step(1 / 60); t += 1 / 60; }
    rests.push(Math.round(t * 10) / 10);
  }
  check('waves of 2, 3, 4, 5 and 6 enemies', sizes.join() === '2,3,4,5,6', sizes);
  check('three seconds to breathe between the waves', rests.length === 4 && rests.every((t) => near(t, 3)), rests);
  step(0.3);
  check('after the last one the doors open and the bars go down', s.room.cleared && !prize().spot.caged && !shut() && !bars() && s.props.imageOf('prizecage').spot.open, [s.room.cleared, prize()?.spot]);
  leave();
  p.placeAt(240, 143); step(0.05);
  check('the bell rings only once', !s.arena.prompt && s.room.cleared && !s.enemies.length, '');
  check('the cage stays open for whoever comes back', !bars() && prize()?.spot.id === id && !prize().spot.caged, prize()?.spot);
  p.placeAt(prize().spot.x, prize().spot.y); step(0.1); s.interact(); step(0.2);
  check('the prize can be taken', [...p.artifacts].includes(id) && !prize(), [...p.artifacts]);

  // --- What drops in the meantime
  const drops = [0, 0];
  for (const lucky of [0, 1]) {
    court({ seed: 9 });
    ring(); step(0.1);
    const old = s.luck;
    s.luck = function (name, of) { const stream = old.call(s, name, of); return name === 'breather' ? Object.assign(Object.create(stream), { chance: (c) => (drops.odds = c, !!lucky) }) : stream; };
    s.dropLoot = () => { drops[lucky]++; };
    beat(); step(0.5);
    delete s.luck; delete s.dropLoot;
  }
  check('something may drop between the waves: a chance of 25%', drops[0] === 0 && drops[1] === 1 && drops.odds === 0.25, [...drops, drops.odds]);

  // --- The prize
  const prizes = new Set();
  let same = true;
  for (let seed = 1; seed <= 24; seed++) { court({ seed }); prizes.add(prize().spot.id); if (seed < 4) { const first = prize().spot.id; court({ seed }); same &&= prize().spot.id === first; } }
  check('prizes vary, and the same seed gives the same one', prizes.size > 10 && same, prizes.size);
  ({ p } = court());
  s.pickups.filter((k) => k.spot.caged).forEach((k) => s.removePickup(k, 'dust'));
  s.room.pickups = [];
  step(0.05);
  const before = s.pickups.length;
  const dry = fightAll();
  check('with no artifact left there is ordinary loot instead', dry.length === 5 && s.room.cleared && s.pickups.length - before >= 4, [dry, before, s.pickups.length]);

  // --- On every floor
  for (const floor of [0, 1, 2, 3]) {
    ({ p, room } = court({ floor, seed: 20 + floor }));
    const count = fightAll();
    check(`floor ${floor + 1}: the arena can be won`, count.join() === '2,3,4,5,6' && s.room.cleared && !prize().spot.caged, count);
  }
  return out;
});
await finish(browser, report('Arena', results, errors));
