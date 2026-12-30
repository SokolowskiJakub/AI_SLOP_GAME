// Checks the end of a run: who gets the blame, the last moments of the hero and the pages of the chronicle.
import { readFileSync } from 'node:fs';
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const culprits = readFileSync(new URL('../../src/data/culprits.ts', import.meta.url), 'utf8').match(/CULPRITS = \[(.*?)\]/s)[1].match(/\w+/g);
const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate((ALL) => {
  const { game, s, input, step, setup } = window.arena, KEY = 'slop-and-sorcery.chronicle';
  const out = [], hud = game.scene.getScene('hud');
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const texts = (o = hud.panel) => o.list.flatMap((c) => (c.list ? texts(c) : c.type === 'Text' ? [c.text.replace(/\s+/g, ' ')] : []));
  /** The newest page as it looks when the quill has finished. */
  const finished = () => { hud.openPage(); return texts(); };
  const over = () => { hud.ended = false; hud.panel?.destroy(); hud.panel = null; };
  localStorage.removeItem(KEY);

  // --- Who gets the blame
  const blame = (prepare, time = 4) => {
    over();
    const p = setup(); p.hp = 3; p.armor = 0; prepare(p, s);
    for (let t = 0; t < time && !s.finished; t += 0.05) { p.invulnerable = 0; step(0.05); }
    return [s.killer, [...s.toll.keys()].join()];
  };
  const foe = (kind, x, y) => { s.waves = []; s.pending.push({ kind, x, y, t: 0, rune: { destroy() {} } }); };
  for (const [kind, x] of [['skeleton', 120], ['cultist', 190], ['ghoul', 170], ['spitter', 190], ['toller', 160], ['prism', 190], ['drowner', 120], ['skitter', 140]])
    check(`the blame goes to the right enemy: ${kind}`, blame(() => foe(kind, x, 134), 14).join('|') === `${kind}|${kind}`, [s.killer, [...s.toll]]);
  check('the blame goes to spikes', blame((p) => { s.room.cleared = true; const spikes = [{ kind: 'spikes', c: 6, r: 7 }]; s.room.props = spikes; s.props.build(spikes); p.hp = 1; p.placeAt(104, 126); }, 8)[0] === 'spikes', s.killer);
  check('the blame goes to the own bomb', blame((p) => { s.room.cleared = true; p.bombs = 1; p.hp = 1; s.placeBomb(); }, 6)[0] === 'bomb', s.killer);
  check('the blame goes to a powder keg', blame((p) => { s.room.cleared = true; const kegs = [{ kind: 'keg', c: 6, r: 8 }]; s.room.props = kegs; s.props.build(kegs); p.hp = 2; s.props.smashAt(104, 136); }, 6)[0] === 'keg', s.killer);

  // --- The last moments
  localStorage.removeItem(KEY);
  over();
  let p = setup({ relics: ['crown'], spells: ['frost'] });
  s.room.mood = 'lit'; s.enterRoom(s.room, null); s.enemies.forEach((e) => e.destroy()); s.enemies = []; s.pending = []; p.placeAt(110, 134); foe('ghoul', 150, 134); step(0.1);
  p.transform('whirl');
  const ghoul = s.enemies[0], torches = s.torches.length, zoom = s.cameras.main.zoom;
  p.hp = 1; p.armor = 0; p.invulnerable = 0; p.hurt(1, 150, 134, 'ghoul');
  step(0.4);
  const slow = s.dying.pace, clock = s.stats.time;
  step(0.8);
  const fewer = s.torches.length;
  const falling = [p.sprite.texture.key, +p.sprite.frame.name.slice(1), s.dying.things.length];
  step(1.85);
  const { x, y, width, height } = s.cameras.main.worldView;
  check('time slows down and the run clock stops', slow < 0.2 && s.stats.time === clock, [slow, clock]);
  check('torches go out one after another', torches === 3 && fewer > 0 && fewer < torches && !s.torches.length, [torches, fewer, s.torches.length]);
  check('the view comes closer and stays inside the room', s.cameras.main.zoom > zoom * 1.6 && x >= -0.5 && y >= -0.5 && x + width <= 480.5 && y + height <= 240.5, [s.cameras.main.zoom, x, y, width, height]);
  check('in the end only the eyes of the killer are left', s.dying.light === 0 && s.dying.lamp === 0 && s.dying.killer === ghoul && ghoul.eyes.alpha > 0.9, [s.dying.light, s.dying.lamp, ghoul.eyes.alpha]);
  check('the hero falls in their own way, facing the killer, and what they wore falls off', falling[0] === 'death-sword' && falling[1] > 0 && falling[1] < 7 && falling[2] === 1 && p.sprite.frame.name === 'f7' && !p.sprite.flipX, [falling, p.sprite.frame.name]);
  check('the chronicle waits for the end', !hud.panel && !localStorage.getItem(KEY), '');
  step(1);
  check('then the chronicle opens and the run is written down', hud.panel && JSON.parse(localStorage.getItem(KEY)).runs.length === 1, localStorage.getItem(KEY));
  const writing = hud.panel.list.some((c) => c.type === 'Image' && c.texture.key === 'menu-quill');
  let read = finished();
  check('a quill writes the new page', writing && !hud.panel.list.some((c) => c.texture?.key === 'menu-quill'), writing);
  check('the page tells who died, how and with what', read.includes('The Wanderer') && read.some((t) => t.includes('a ghoul came running')) && read.includes('Ghoul'), read);

  // --- Skipping and turning pages
  over();
  p = setup({ weapon: 'axe' }); s.stats.kills = 9; s.stats.rooms = 7; p.hp = 1; p.armor = 0; p.invulnerable = 0; p.hurt(1, 0, 0, 'keg');
  hud.skip(); const early = !!hud.panel;
  step(0.5); hud.skip();
  const book = JSON.parse(localStorage.getItem(KEY));
  check('a key ends the last moments early, but not in the first blink', !early && hud.panel && book.runs.length === 2 && book.runs[0].hero === 'axe', [early, book.runs.length]);
  hud.input.keyboard.emit('keydown', { code: 'Enter' });
  check('the same press does not start the next run', s.finished === 'dead' && game.scene.isActive('hud'), s.finished);
  step(4);
  check('nothing is written twice', JSON.parse(localStorage.getItem(KEY)).runs.length === 2, '');
  check('a better run breaks records', book.runs[0].best.includes('kills') && texts().some((t) => t.startsWith('New record')), book.runs[0].best);
  hud.ended = true;
  hud.turn(1); const older = texts(); hud.turn(1); const last = hud.page; hud.turn(-1); hud.turn(-1); const newest = texts();
  check('pages turn back to older runs and stop at the ends', older.includes('The Wanderer') && last === 1 && newest.includes('The Executioner') && hud.page === 0, [older[1], last, hud.page]);

  // --- Every possible page
  const missing = [], RUN = book.runs[0], HEROES = ['sword', 'axe', 'daggers', 'spear', 'bow', 'crossbow', 'chakram', 'staff', 'tome', 'orbs'];
  const pictures = (o) => o.list.flatMap((c) => (c.list ? pictures(c) : c.type === 'Image' ? [c] : []));
  let low = 0;
  for (const [i, killer] of ALL.entries()) for (const won of [false, true]) {
    hud.book = { runs: [{ ...RUN, hero: HEROES[i % 10], won, killer: won ? null : killer, floor: i % 4, share: won ? 1 : (i % 5) / 4, toll: [[killer, 5], ['spikes', 3], ['bomb', 2], ['keg', 1]], forms: ['whirl', 'vampirism', 'rampage'], relics: ['crown', 'candle', 'belt', 'eye', 'imp', 'guard', 'thorns', 'spark', 'split', 'soulJar', 'magnet', 'keyring', 'hood', 'glass', 'fang', 'urn'], ink: (i * 0.137) % 1 }], records: {} };
    hud.page = 0; hud.openPage();
    for (const image of pictures(hud.panel)) if (image.texture.key === '__MISSING') missing.push(killer);
    for (const t of hud.panel.list) if (t.type === 'Text') { const b = t.getBounds(); if (b.top < 120 || b.bottom > 1000) continue; low = Math.max(low, b.bottom); if (b.left < 335 || b.right > 1590 || (b.left < 905 && b.right > 905)) missing.push([t.text, b.left, b.right]); }
  }
  check('every killer and every hero has a page with all its pictures and texts in place', !missing.length && low < 870, [missing, low]);

  // --- Every hero dies in their own way
  const looks = [];
  for (const weapon of HEROES) {
    over(); p = setup({ weapon }); p.hp = 1; p.armor = 0; p.invulnerable = 0; p.hurt(1, p.x - 40, p.y, 'skeleton');
    const seen = new Set();
    for (let t = 0; t < 3; t += 0.1) { step(0.1); seen.add(p.sprite.frame.name); }
    if (seen.size !== 8 || p.sprite.texture.key !== `death-${weapon}` || !p.sprite.flipX) looks.push([weapon, seen.size, p.sprite.texture.key]);
  }
  check('all ten deaths play all their frames', !looks.length, looks);

  // --- A won run
  over(); localStorage.removeItem(KEY);
  p = setup({ weapon: 'orbs' }); s.floor = 2; s.win(); s.events.emit('finished');
  const won = JSON.parse(localStorage.getItem(KEY)).runs[0];
  read = finished();
  check('a won run gets its own page', won.won && won.killer === null && won.share === 1 && read.some((t) => t.includes('walked out into the light')), [won, read]);
  localStorage.removeItem(KEY);
  return out;
}, culprits);
await finish(browser, report('Death and the chronicle', results, errors));
