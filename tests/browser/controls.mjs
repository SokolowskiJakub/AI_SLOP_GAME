// Test prawdziwą klawiaturą i myszą. Opcjonalny argument: folder na zrzuty ekranu.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { finish, openGame } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
const state = () => page.evaluate(() => {
  const s = window.podziemie.scene.getScene('game'), p = s.player;
  return {
    x: p.x, y: p.y, hp: p.hp, weapon: p.weapon, weapons: [...p.weapons], dodging: p.dodging, room: s.room.id, seed: s.dungeon.seed,
    enemies: s.enemies.length, kills: s.stats.kills, shots: s.projectiles.length, finished: s.finished, items: s.pickups.length,
    paused: window.podziemie.scene.isPaused('game'),
  };
});
const shot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
const wait = (ms) => page.waitForTimeout(ms);
/** Punkt świata na ekranie 1920x1080. */
const aim = (x, y) => page.mouse.move(x * 4, 120 + y * 4);
let code = 0;
try {
  await wait(800);
  await shot('title');
  await page.mouse.click(960, 800);
  // Na obciążonym komputerze start trwa dłużej, więc czekamy na grę, a nie na zegar.
  await page.waitForFunction(() => window.podziemie.scene.getScene('game').stats?.time > 0.4, null, { timeout: 15000 });

  let a = await state();
  await page.keyboard.down('d');
  await page.waitForFunction((x) => window.podziemie.scene.getScene('game').player.x > x + 15, a.x, { timeout: 3000 }).catch(() => {});
  await page.keyboard.up('d');
  let b = await state();
  assert(b.x > a.x + 15, 'D przesuwa w prawo');

  await page.keyboard.down('a'); await wait(30); await page.keyboard.press('Space', { delay: 40 }); await wait(30);
  assert((await state()).dodging, 'spacja uruchamia unik');
  await page.keyboard.up('a'); await wait(300);

  a = await state();
  // Broń ze startu leży losowo, więc podmieniamy środkową na łuk.
  await page.evaluate(() => { const s = window.podziemie.scene.getScene('game'); s.pickups[1].spot.id = 'bow'; s.player.placeAt(240, 112); });
  await wait(150);
  assert.deepEqual((await state()).weapons, ['sword'], 'samo wejście na broń jej nie bierze');
  await page.keyboard.press('f', { delay: 60 }); await wait(100);
  b = await state();
  assert.deepEqual(b.weapons, ['sword', 'bow'], 'F bierze broń');
  assert.equal(b.items, 0, 'pozostałe bronie znikają');
  await wait(300);
  await shot('bow');

  await aim(100, 130);
  await page.mouse.down(); await wait(750); await shot('bow-charged'); await page.mouse.up(); await wait(60);
  assert((await state()).shots >= 1, 'puszczenie przycisku wypuszcza strzałę');
  await page.keyboard.press('1', { delay: 40 }); await wait(40);
  assert.equal((await state()).weapon, 'sword');
  await page.mouse.wheel(0, 100); await wait(60);
  assert.equal((await state()).weapon, 'bow', 'kółko zmienia broń');

  const mapShown = () => page.evaluate(() => window.podziemie.scene.getScene('hud').bigMap.root.visible);
  await page.keyboard.down('Tab'); await wait(120);
  assert(await mapShown(), 'przytrzymany Tab pokazuje mapę');
  await shot('map');
  await page.keyboard.up('Tab'); await wait(120);
  assert(!(await mapShown()), 'puszczony Tab chowa mapę');

  await page.keyboard.press('Escape'); await wait(150);
  a = await state();
  assert(a.paused, 'Esc zatrzymuje grę');
  await shot('pause');
  await page.keyboard.press('Escape'); await wait(150);
  assert(!(await state()).paused, 'Esc wznawia grę');

  // Przejście przez drzwi na piechotę i walka
  const dir = await page.evaluate(() => { const s = window.podziemie.scene.getScene('game'); s.player.placeAt(240, 134); return Object.keys(s.room.doors)[0]; });
  await page.keyboard.press('1', { delay: 40 });
  await page.keyboard.down({ n: 'w', s: 's', w: 'a', e: 'd' }[dir]);
  for (let i = 0; i < 60 && (await state()).room === 0; i++) await wait(80);
  await page.keyboard.up({ n: 'w', s: 's', w: 'a', e: 'd' }[dir]);
  assert.notEqual((await state()).room, 0, 'drzwi prowadzą do następnej komnaty');
  await wait(1600);
  assert((await state()).enemies > 0, 'pojawiają się wrogowie');
  for (let i = 0; i < 40 && !(await state()).kills; i++) {
    const t = await page.evaluate(() => { const s = window.podziemie.scene.getScene('game'); s.player.hp = 10; const e = s.enemies[0]; if (!e) return null; s.player.placeAt(Math.max(30, Math.min(450, e.x + (e.x > 240 ? -18 : 18))), e.y); return { x: e.x, y: e.cy }; });
    if (t) await aim(t.x, t.y);
    await page.mouse.down(); await wait(120); if (i === 1) await shot('sword'); await page.mouse.up(); await wait(60);
  }
  assert((await state()).kills > 0, 'miecz zabija');

  // Śmierć i nowa wyprawa
  await page.evaluate(() => { const s = window.podziemie.scene.getScene('game'); for (let i = 0; i < 1; i++) { s.player.invulnerable = 0; s.player.dodgeT = 0; s.player.hp = 1; s.player.hurt(1, 0, 0); } });
  await wait(2000);
  assert.equal((await state()).finished, 'dead');
  await shot('dead');
  await page.keyboard.press('Enter'); await wait(700);
  b = await state();
  assert.equal(b.finished, null);
  assert.equal(b.hp, 10);
  assert.equal(b.room, 0);
  assert.deepEqual(b.weapons, ['sword'], 'nowa wyprawa zaczyna się od zera');
  await hold('a', 200);
  assert((await state()).x < 235, 'po restarcie sterowanie działa');
  const audio = await page.evaluate(() => window.audioLog);
  assert.equal(audio.decoded, readFileSync(new URL('../../src/core/sfx.ts', import.meta.url), 'utf8').match(/\{ volume:/g).length, 'wszystkie pliki dźwiękowe się wczytują');
  for (const [name, length] of [['unik', 0.25], ['strzał', 0.3], ['krata', 0.8], ['cios', 0.2], ['śmierć', 3]])
    assert(audio.played.includes(length), `słychać dźwięk: ${name}`);
  assert.deepEqual(errors, []);
  console.log('Sterowanie: OK');
} catch (e) {
  code = 1;
  await shot('failure');
  console.error('BŁĄD:', e.message, errors);
}
await finish(browser, code);
