// A test with a real keyboard and mouse. Optional argument: folder for screenshots.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { finish, openGame, startRun } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
const state = () => page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player;
  return {
    x: p.x, y: p.y, hp: p.hp, weapon: p.weapon, spells: p.spells.filter(Boolean), dodging: p.dodging, room: s.room.id, seed: s.dungeon.seed,
    enemies: s.enemies.length, kills: s.stats.kills, shots: s.shots.list.length, finished: s.finished, items: s.pickups.length,
    paused: window.__game.scene.isPaused('game'),
  };
});
const shot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
const wait = (ms) => page.waitForTimeout(ms);
/** A world point on the 1920x1080 screen. */
const aim = (x, y) => page.mouse.move(x * 4, 120 + y * 4);
let code = 0;
try {
  await wait(800);
  await shot('title');
  // The language: English at first, L or a click changes it, and the choice survives a reload
  const lang = () => page.evaluate(() => `${document.documentElement.lang} ${document.title}`);
  const button = (name) => page.evaluate((n) => { const b = window.__game.scene.getScene('title').children.getByName(`menu-${n}`).getBounds(); return [b.centerX, b.centerY]; }, name);
  const titleReady = () => page.waitForFunction(() => window.__game?.scene?.getScene('title')?.children?.getByName('menu-language') && window.__game.scene.isActive('title'), null, { timeout: 15000 });
  assert.equal(await lang(), 'en Slop & Sorcery', 'the game starts in English');
  await page.keyboard.press('l');
  assert.equal(await lang(), 'pl Slop i czary', 'L switches to Polish');
  await page.reload();
  await titleReady();
  await wait(500);
  assert.equal(await lang(), 'pl Slop i czary', 'the language is remembered');
  await page.mouse.click(...await button('language'));
  await wait(500);
  assert.equal(await lang(), 'en Slop & Sorcery', 'a click switches to English');
  assert(await page.evaluate(() => window.__game.scene.isActive('title')), 'choosing a language does not start the game');

  // How to play: the keys choose it and open it, Esc closes it
  const help = () => page.evaluate(() => !!window.__game.scene.getScene('title').children.getByName('help'));
  await page.mouse.click(1500, 300); await wait(60);
  assert(await page.evaluate(() => window.__game.scene.isActive('title')), 'a click outside the buttons does nothing');
  await page.mouse.move(...await button('play')); await wait(60);
  await page.keyboard.press('s'); await page.keyboard.press('Enter'); await wait(100);
  assert(await help(), 'S and Enter open the help');
  await shot('help');
  await page.keyboard.press('Escape'); await wait(60);
  assert(!(await help()), 'Esc closes the help');

  // Volume: V opens the window, a click and the keys change a setting, and it survives a reload
  const levels = () => page.evaluate(() => JSON.parse(localStorage.getItem('slop-and-sorcery.volume') ?? '{}'));
  const shown = (scene) => page.evaluate((name) => !!window.__game.scene.getScene(name).children.list.find((o) => o.list?.some((c) => c.name === 'volume-music')), scene);
  await page.keyboard.press('v'); await wait(100);
  assert(await shown('title'), 'V opens the volume settings');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowLeft'); await wait(60);
  assert.equal((await levels()).music, 7, 'the keys turn the music down');
  const foes = await page.evaluate(() => { const b = window.__game.scene.getScene('title').children.list.flatMap((o) => o.list ?? []).find((c) => c.name === 'volume-foes').getBounds(); return b.centerY; });
  await page.mouse.click(960, foes); await wait(60);
  assert.equal((await levels()).foes, 2, 'a click on the bar sets the volume');
  await shot('volume');
  await page.keyboard.press('Enter'); await wait(100);
  assert(await page.evaluate(() => window.__game.scene.isActive('title')), 'the game does not start from under the window');
  await page.keyboard.press('Escape'); await wait(60);
  assert(!(await shown('title')), 'Esc closes the settings');
  await page.reload(); await titleReady(); await wait(500);
  await page.keyboard.press('v'); await wait(100);
  assert.deepEqual([(await levels()).music, (await levels()).foes, (await levels()).all], [7, 2, 8], 'the volume is remembered');
  await page.keyboard.press('v'); await wait(60);

  // The choice of the hero: a click calls one to the fire, another click starts the run
  await page.mouse.click(...await button('play'));
  const chosen = () => page.evaluate(() => window.__game.scene.getScene('heroes').chosen);
  const tile = (id) => page.evaluate((name) => { const b = window.__game.scene.getScene('heroes').children.getByName(`hero-${name}`).getBounds(); return [b.centerX, b.centerY]; }, id);
  await page.waitForFunction(() => window.__game.scene.isActive('heroes'), null, { timeout: 15000 });
  await wait(400);
  assert.equal(await chosen(), 'sword', 'the sword is highlighted at first');
  await page.keyboard.press('d'); await wait(80);
  assert.equal(await chosen(), 'axe', 'D highlights the next hero');
  const camp = () => page.evaluate(() => { const s = window.__game.scene.getScene('heroes'); return { tag: s.tag.visible ? s.tag.text : null, there: s.figures.find((f) => f.id === s.chosen).q === 1, turn: s.turn }; });
  await page.mouse.move(...await tile('bow')); await wait(120);
  assert.deepEqual([await chosen(), (await camp()).tag], ['axe', 'The Hunter'], 'pointing shows only the name');
  await shot('heroes-tag');
  await page.mouse.down(); await page.mouse.up(); await wait(60);
  assert.equal(await chosen(), 'bow', 'a click calls the hero to the fire');
  await page.waitForFunction(() => window.__game.scene.getScene('heroes').turn > 0, null, { timeout: 8000 });
  assert((await camp()).there, 'the hero attacks after walking to the front');
  await shot('heroes');
  const go = await page.evaluate(() => { const b = window.__game.scene.getScene('heroes').card.getByName('hero-go').getBounds(); return [b.centerX, b.centerY]; });
  await page.mouse.click(...go);
  // Starting takes longer on a busy computer, so wait for the game and not for the clock.
  await page.waitForFunction(() => window.__game.scene.getScene('game').stats?.time > 0.4, null, { timeout: 15000 });

  let a = await state();
  await page.keyboard.down('d');
  await page.waitForFunction((x) => window.__game.scene.getScene('game').player.x > x + 15, a.x, { timeout: 3000 }).catch(() => {});
  await page.keyboard.up('d');
  let b = await state();
  assert(b.x > a.x + 15, 'D moves right');

  // Watched in every frame: on a busy computer the dodge may begin late or be over before anybody asks.
  const rolled = page.waitForFunction(() => window.__game.scene.getScene('game').player.dodging, null, { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.down('a'); await wait(30); await page.keyboard.press('Space', { delay: 40 });
  assert(await rolled, 'Space starts a dodge');
  await page.keyboard.up('a'); await wait(300);

  a = await state();
  assert.equal(a.weapon, 'bow', 'the chosen hero brings their weapon');
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); for (const [i, id] of ['frost', 'storm'].entries()) { const spot = { kind: 'spell', id, offer: true, x: 200 + i * 80, y: 104 }; s.room.pickups.push(spot); s.showPickup(spot); } s.player.placeAt(200, 108); });
  await wait(150);
  assert.deepEqual((await state()).spells, [], 'walking over a spell does not take it');
  await page.keyboard.press('f', { delay: 60 }); await wait(100);
  b = await state();
  assert.deepEqual(b.spells, ['frost'], 'F takes the spell');
  assert.equal(b.items, 0, 'the other spell disappears');
  await wait(300);
  await shot('bow');

  await aim(100, 130);
  await page.mouse.down(); await wait(750); await shot('bow-charged'); await page.mouse.up(); await wait(60);
  assert((await state()).shots >= 1, 'releasing the button looses an arrow');

  const mapShown = () => page.evaluate(() => window.__game.scene.getScene('hud').bigMap.root.visible);
  await page.keyboard.down('Tab'); await wait(120);
  assert(await mapShown(), 'holding Tab shows the map');
  assert(await page.waitForFunction(() => { const map = window.__game.scene.getScene('hud').bigMap; return map.open === 1 && map.map.root.list.every((o) => o.visible); }, null, { timeout: 3000 }).then(() => true, () => false), 'it rolls out, with every room on it');
  await shot('map');
  await page.keyboard.up('Tab'); await page.waitForFunction(() => !window.__game.scene.getScene('hud').bigMap.root.visible, null, { timeout: 3000 }).catch(() => {});
  assert(!(await mapShown()), 'releasing Tab hides the map');

  await page.keyboard.press('Escape'); await wait(150);
  a = await state();
  assert(a.paused, 'Esc pauses the game');
  await shot('pause');
  await page.keyboard.press('v'); await wait(100);
  assert(await shown('hud'), 'V opens the volume settings during a pause');
  await page.keyboard.press('Escape'); await wait(100);
  assert(!(await shown('hud')) && (await state()).paused, 'Esc goes back to the pause first');
  await page.keyboard.press('Escape'); await wait(150);
  assert(!(await state()).paused, 'Esc resumes the game');

  // Walking through a door and fighting; the armory next to the start has no enemies
  const dir = await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.player.placeAt(240, 134); return Object.keys(s.room.doors).find((d) => s.dungeon.rooms[s.room.doors[d]].kind === 'fight'); });
  await page.keyboard.down({ n: 'w', s: 's', w: 'a', e: 'd' }[dir]);
  for (let i = 0; i < 60 && (await state()).room === 0; i++) await wait(80);
  await page.keyboard.up({ n: 'w', s: 's', w: 'a', e: 'd' }[dir]);
  assert.notEqual((await state()).room, 0, 'the door leads to the next room');
  await wait(1600);
  assert((await state()).enemies > 0, 'enemies appear');
  // The rooms are random: a rock between the hero and the enemy would stop every arrow
  const rock = await page.evaluate(() => { const s = window.__game.scene.getScene('game'), solid = [[60, 197], [69, 197], [78, 197]].some(([x, y]) => s.grid.boxHits(x, y, 4, 3)); s.room.props = []; s.room.pits = []; s.props.clear(); s.grid = new s.grid.constructor([]); return solid; });
  if (rock) console.log('(there was a rock in the way)');

  // Nothing pressed in the heat of a fight gets lost
  const calm = () => page.evaluate(() => {
    const s = window.__game.scene.getScene('game'), p = s.player;
    s.enemies.forEach((e) => { e.update = () => {}; e.x = 60; e.y = 200; });
    p.hp = 10; p.placeAt(240, 150); p.dodgeCooldown = p.dodgeT = p.vx = p.vy = 0; p.spellCharge[0] = 99;
    window.dodges = 0; p.startDodge = function (i) { window.dodges++; window.dodgeDir = [i.mx, i.my]; return Object.getPrototypeOf(this).startDodge.call(this, i); };
  });
  const dodges = () => page.evaluate(() => [window.dodges, ...(window.dodgeDir ?? [])]);
  await calm(); await page.keyboard.down('w'); await page.keyboard.down('d'); await wait(40);
  await page.evaluate(() => window.__game.scene.getScene('game').freeze(0.15));
  await page.keyboard.press('Space', { delay: 40 }); await wait(260);
  assert.deepEqual(await dodges(), [1, 1, -1], 'a dodge pressed and released during the stop of time after a hit still happens');
  await calm(); await wait(40);
  await page.keyboard.press('Space', { delay: 30 }); await page.keyboard.press('q', { delay: 30 });
  assert((await state()).dodging, 'the spell key comes during the dodge');
  await wait(350);
  assert(await page.evaluate(() => window.__game.scene.getScene('game').player.spellCharge[0] < 99), 'a spell called for during a dodge follows it');
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.choice = ['vigor']; s.choiceKind = 'level'; });
  await wait(120);
  await calm(); await page.keyboard.press('Space', { delay: 30 });
  await page.evaluate(() => window.__game.scene.getScene('game').pick(0));
  await wait(300);
  a = await state();
  assert(a.x > 245 && a.y < 145, 'keys held through a window still move the hero');
  assert.equal((await dodges())[0], 0, 'a key pressed in a window does not act in the game');
  await page.keyboard.up('w'); await page.keyboard.up('d');
  for (let i = 0; i < 40 && !(await state()).kills; i++) {
    const t = await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.player.hp = 10; const e = s.enemies[0]; if (!e) return null; s.player.placeAt(Math.max(30, Math.min(450, e.x + (e.x > 240 ? -18 : 18))), e.y); return { x: e.x, y: e.cy }; });
    if (t) await aim(t.x, t.y);
    await page.mouse.down(); await wait(500); if (i === 1) await shot('sword'); await page.mouse.up(); await wait(60);
  }
  assert((await state()).kills > 0, 'the bow kills');

  // Death and a new run
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); for (let i = 0; i < 1; i++) { s.player.invulnerable = 0; s.player.dodgeT = 0; s.player.hp = 1; s.player.armor = 0; s.player.hurt(1, 0, 0, 'skeleton'); } });
  await wait(2000);
  assert.equal((await state()).finished, 'dead');
  await shot('dying');
  // The first Enter skips the last moments, the second one starts again
  const chronicle = () => page.waitForFunction(() => window.__game.scene.getScene('hud').ended, null, { timeout: 5000 });
  await page.keyboard.press('Enter'); await chronicle();
  await shot('dead');
  await page.keyboard.press('Enter'); await wait(700);
  b = await state();
  assert.equal(b.finished, null);
  assert.equal(b.hp, 10);
  assert.equal(b.weapon, 'bow', 'Enter starts another run with the same hero');
  assert.equal(b.room, 0);
  assert.deepEqual(b.spells, [], 'a new run starts from scratch');
  await hold('a', 200);
  assert((await state()).x < 235, 'controls work after a restart');
  // M turns off the music, then everything, then brings it all back
  const hint = () => page.evaluate(() => window.__game.scene.getScene('hud').hint.text);
  const heard = [];
  for (let i = 0; i < 3; i++) { await page.keyboard.press('m'); await wait(60); heard.push(await hint()); }
  assert.deepEqual(heard, ['Music off', 'Sound off', 'Sound and music on'], 'M goes through the sound settings');
  await page.waitForFunction((n) => window.audioLog.loops.length > n, 1, { timeout: 15000 });
  await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.player.invulnerable = 0; s.player.hp = 1; s.player.armor = 0; s.player.hurt(1, 0, 0, 'skeleton'); });
  await chronicle();
  await page.keyboard.press('h');
  await page.waitForFunction(() => window.__game.scene.isActive('heroes') && !window.__game.scene.isActive('game'), null, { timeout: 5000 });
  assert.equal(await chosen(), 'bow', 'H goes back to the choice and the last hero is highlighted');
  const audio = await page.evaluate(() => window.audioLog);
  assert(audio.decoded >= readFileSync(new URL('../../src/core/sfx.ts', import.meta.url), 'utf8').match(/\{ group: '\w+', volume:/g).length, 'all sound files load');
  for (const [name, length] of [['dodge', 0.25], ['bow', 0.3], ['gate', 0.8], ['swing', 0.2], ['death', 3]])
    assert(audio.played.includes(length), `sound plays: ${name}`);
  assert(audio.loops.length >= 3, 'the menu, the floor and the menu again have their music');
  // The page that shows while the game loads: gone at the title, and on a phone it first says what the game needs
  assert(await page.evaluate(() => !document.getElementById('loading')), 'the loading screen is gone');
  const phone = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })).newPage();
  await phone.goto(page.url());
  await phone.waitForSelector('#loading button', { timeout: 15000 });
  assert(await phone.evaluate(() => !window.__game && document.querySelector('#loading p').textContent.includes('mouse')), 'a phone hears that the game needs a mouse');
  const fits = await phone.evaluate(() => [...document.querySelectorAll('#loading > *')].every((e) => { const b = e.getBoundingClientRect(); return b.top >= 8 && b.bottom <= innerHeight - 8; }));
  assert(fits, 'the note fits on a phone');
  if (shots) await phone.screenshot({ path: `${shots}/phone.png` });
  await phone.tap('#loading button');
  await phone.waitForFunction(() => window.__game?.scene?.isActive('title') && !document.getElementById('loading'), null, { timeout: 30000 });
  // The legend of the map stays inside its window in both languages
  for (const lang of ['pl', 'en']) {
    // Leaving a run saves it, so it can only be forgotten on the title screen
    for (const forget of [false, true]) {
      if (forget) await page.evaluate((l) => { localStorage.clear(); localStorage.setItem('slop-and-sorcery.language', l); }, lang);
      await page.reload();
      await page.waitForFunction(() => window.__game?.scene?.isActive('title'), null, { timeout: 15000 });
    }
    await startRun(page);
    const [sheet, signs, names] = await page.evaluate(() => {
      const map = window.__game.scene.getScene('hud').bigMap, box = (o) => { const b = o.getBounds(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
      map.explain();
      return [box(map.sheet), map.legend.list.map(box), map.legend.list.filter((o) => o.text).length];
    });
    assert(names >= 17 && signs.every(([left, top, right, bottom]) => left >= sheet[0] + 50 && right <= sheet[2] - 50 && top > sheet[1] + 700 && bottom <= sheet[3] - 36), `the legend of the map fits (${lang}): ${JSON.stringify([sheet, names, signs])}`);
  }
  assert.deepEqual(errors, []);
  console.log('Controls: OK');
} catch (e) {
  code = 1;
  await shot('failure');
  console.error('FAILED:', e.message, errors);
}
await finish(browser, code);
