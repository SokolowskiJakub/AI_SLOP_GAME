// Checks the way down to the next floor: every hero, every floor, skipping, and what the game does before and after.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { game, s, step, setup } = window.arena, { scene } = game, d = scene.getScene('descent'), hud = scene.getScene('hud');
  const out = [], HEROES = ['sword', 'axe', 'daggers', 'spear', 'bow', 'crossbow', 'chakram', 'staff', 'tome', 'orbs'];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const down = () => scene.isActive('descent');
  const key = (code, repeat = false) => d.input.keyboard.emit('keydown', { code, repeat });
  /** On the stairs of the given floor, counted from 0; ends when the scene has begun. */
  const leave = (weapon, floor = 0, options = {}) => {
    const p = setup({ weapon, ...options });
    s.floor = floor; s.enterRoom(s.dungeon.rooms.find((r) => r.kind === 'start'), null); step(0.1);
    s.takeStairs();
    for (let i = 0; i < 60 && !down(); i++) step(1 / 60);
    return p;
  };
  const missing = () => d.children.list.filter((o) => o.texture?.key === '__MISSING').length;

  // --- Every hero, on their way to every floor
  const wrong = [], ways = new Set();
  for (const [i, weapon] of HEROES.entries()) {
    const floor = i % 3; leave(weapon, floor);
    const path = [], bad = []; let lost = 0, time = 0;
    const clock = s.stats.time, size = d.act.cues.length;
    for (; time < 5 && down(); time += 0.05) {
      lost = Math.max(lost, missing());
      if (d.t) { path.push(Math.round(d.act.pose(d.t).y)); const { x } = d.hero; if (d.t > 0.45 && (x < 62 || x > 258)) bad.push([d.t, x]); }
      step(0.05);
    }
    ways.add(path.join());
    // Before the end everybody stands on the ground, not above it and not in it
    if (lost || bad.length || path.at(-1) !== 420 || Math.max(...path) > 420 || path[0] !== 100 || d.next !== size) wrong.push([weapon, lost, bad[0], path[0], path.at(-1), Math.max(...path), d.next, size]);
    if (time < 2.8 || time > 3.6 || s.floor !== floor + 1 || s.room.kind !== 'start' || s.transitioning || s.stats.time - clock > 0.2) wrong.push([weapon, 'after', time, s.floor, s.room.kind, s.transitioning, s.stats.time - clock]);
  }
  check('every hero comes down to the ground inside the shaft, in about three seconds, with every drawing in place', !wrong.length, wrong);
  check('no two heroes go the same way', ways.size === HEROES.length, ways.size);
  step(0.2);
  check('afterwards the game and the bar are back, and the shaft is out of memory', scene.isActive('game') && scene.isVisible('game') && scene.isActive('hud') && !down() && !game.textures.exists('shaft') && !game.textures.exists('shaft-dark'), [scene.isActive('game'), scene.isActive('hud')]);

  // --- What stands still in the meantime
  leave('sword'); step(0.5);
  check('the room and the bar wait', scene.isPaused('game') && scene.isSleeping('hud') && !scene.isVisible('game'), [scene.isPaused('game'), scene.isSleeping('hud')]);
  game.events.emit('blur'); step(0.1);
  check('a lost window does not open the pause over it', !hud.panel && down(), '');
  const saved = () => JSON.parse(localStorage.getItem('slop-and-sorcery.run'))?.floor;
  const before = saved(); step(4);
  check('the saved run moves to the next floor only at the bottom', before !== 1 && saved() === 1 && s.floor === 1, [before, saved()]);

  // --- The name of the floor is told once
  const banners = []; s.events.on('banner', (text) => banners.push(text));
  leave('bow', 1); banners.length = 0; step(2.6); const title = [d.name.text, d.name.alpha]; step(2);
  check('the scene shows the name of the floor, and the room does not repeat it', title[0].includes('III') && title[1] === 1 && s.floor === 2 && !banners.length, [title, banners]);

  setup(); s.floor = 0; s.events.emit('banner', 'The way down is open'); s.events.emit('hint', 'A long message about something in the arena'); step(0.2); const said = hud.banner.text; s.takeStairs(); step(4);
  check('what the bar was saying in the arena is not finished on the next floor', said === 'The way down is open' && s.floor === 1 && !hud.banner.alpha, [said, hud.banner.text, hud.banner.alpha]);

  // --- Skipping
  let p = leave('chakram'); step(0.1); key('KeyF'); step(0.4);
  check('the key that opened the stairs does not close the scene', down() && d.t > 0.4, d.t);
  key('KeyW', true); key('KeyM'); key('AltLeft'); step(0.3);
  check('a key that is held down, the sound and Alt do not end it', down(), '');
  key('KeyM'); key('KeyM'); banners.length = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); key('Space'); step(0.3);
  check('any other key ends it at once', !down() && s.floor === 1 && !s.transitioning, [down(), s.floor]);
  step(0.5);
  check('and then the room says where the hero is, and the key does nothing more', banners.length === 1 && banners[0].includes('II') && p.dodgeT <= 0 && s.floor === 1, [banners, p.dodgeT]);
  leave('staff'); step(0.6); d.input.emit('pointerdown'); d.input.emit('pointerdown'); step(0.4);
  check('so does a click, and two of them do not skip a floor', !down() && s.floor === 1, s.floor);

  // --- The hero looks as in the room
  const pixels = () => { const img = s.textures.get('hero-dressed').getSourceImage(); return img.getContext('2d').getImageData(0, 0, 124 * 3, 74).data.join(); };
  leave('axe'); step(0.2); const plain = pixels(); step(4);
  p = leave('axe', 0, { relics: ['crown'] }); step(0.2);
  check('what the hero wears shows here too', pixels() !== plain, '');
  step(4);
  p = setup({ weapon: 'axe', relics: ['crown'] }); p.transform('thrownAxe'); s.floor = 0; s.room.cleared = true; step(0.1); const whole = pixels();
  p.arm.throw(p, 1); step(0.1); const empty = pixels(); s.takeStairs(); while (!down()) step(1 / 60); step(0.1); const held = pixels(); step(4);
  check('a thrown axe is back in the hand, also on the floor below', empty !== whole && held === whole && pixels() === whole && s.floor === 1, [empty !== whole, held === whole, pixels() === whole]);

  // --- The ends of it
  leave('tome'); step(0.5); setup(); step(0.1);
  check('a new run ends the way down', !down() && scene.isActive('hud') && s.floor === 0 && !s.transitioning, [down(), scene.isActive('hud'), s.floor]);
  setup(); s.floor = 3; s.takeStairs(); step(0.3);
  check('the last stairs lead out, not down', !down() && s.finished === 'won', s.finished);
  localStorage.removeItem('slop-and-sorcery.chronicle');
  return out;
});
await finish(browser, report('The way down', results, errors));
