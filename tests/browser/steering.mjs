// Playing without a mouse, on a real keyboard with the arrow keys or with a gamepad that the page believes in, and giving the keys new places.
// Usage: node tests/browser/steering.mjs [arrows|pad|keys]; without a name all parts run, one after another.
import { finish, openGame, startRun } from './open.mjs';
import { report } from './arena.mjs';
import { padDown, padUp, plugIn, stick, tap } from './padStub.mjs';

const { browser, page, errors } = await openGame();
const results = [], check = (name, ok, info = '') => results.push([name, !!ok, info]);
const wait = (ms) => page.waitForTimeout(ms);
const active = (scene) => page.waitForFunction((id) => window.__game.scene.isActive(id), scene, { timeout: 15000 }).then(() => true, () => false);
const running = () => page.waitForFunction(() => window.__game.scene.getScene('game').stats?.time > 0.3, null, { timeout: 30000 });
const inGame = (fn, arg) => page.evaluate(([code, a]) => { const s = window.__game.scene.getScene('game'), h = window.__game.scene.getScene('hud'); return new Function('s', 'p', 'h', 'a', `return (${code})(s, s.player, h, a)`)(s, s.player, h, a); }, [fn.toString(), arg]);
const title = () => page.evaluate(() => { const t = window.__game.scene.getScene('title'); return { at: t.items[t.at], hint: t.hint.text, window: t.children.list.find((o) => ['controls', 'help', 'ask'].includes(o.name))?.name ?? null }; });
const chosen = () => page.evaluate(() => localStorage.getItem('slop-and-sorcery.controls'));

/** An empty room with one enemy who only stands there; its eyes can be seen from afar. Every shot is written down with its direction in degrees. */
const stage = (x, y, weapon = 'staff', eyes = 1) => inGame((s, p, _h, a) => {
  if (!s.shots.staged) { s.shots.staged = true; const shoot = s.shots.add.bind(s.shots); s.shots.add = (shot) => { window.fired.push(Math.round((Math.atan2(shot.vy, shot.vx) * 180) / Math.PI)); return shoot(shot); }; }
  const room = s.dungeon.rooms.find((r) => r.kind === 'fight');
  if (s.room !== room) { s.enterRoom(room, Object.keys(room.doors)[0]); s.transitioning = false; }
  room.props = []; room.pits = []; s.props.clear(); s.grid = new s.grid.constructor([]); s.pending = []; s.waves = []; s.shots.list.forEach((q) => { q.dead = true; });
  if (!s.enemies.length) throw new Error('nobody came');
  s.enemies.splice(1).forEach((e) => { e.dead = true; e.destroy?.(); });
  const e = s.enemies[0]; e.update = e.drawOverlay = () => {}; e.asleep = false; e.hp = e.maxHp = 1e6; e.x = a.x; e.y = a.y; e.barT = 0; e.showEyes(a.eyes);
  p.weapon = a.weapon; p.placeAt(240, 150); p.hp = 10; p.attackCooldown = p.dodgeCooldown = p.dodgeT = p.vx = p.vy = 0; p.charging = false;
  window.fired = [];
  // The direction of the enemy, in degrees as well
  return (Math.atan2(e.cy - p.cy, a.x - 240) * 180) / Math.PI;
}, { x, y, weapon, eyes });
const fired = () => page.evaluate(() => window.fired);
/** On a busy computer a frame may take longer than the press of a key. */
const shot = () => page.waitForFunction(() => window.fired.length, null, { timeout: 3000 }).then(() => wait(60), () => {});
const at = () => inGame((_s, p) => ({ x: p.x, y: p.y, dodging: p.dodging }));
const settled = () => page.waitForFunction(() => window.__game.scene.getScene('game').enemies.length, null, { timeout: 15000 });
const enter = async () => { await inGame((s) => { const room = s.dungeon.rooms.find((r) => r.kind === 'fight'); s.enterRoom(room, Object.keys(room.doors)[0]); }); await settled(); };
const close = (angle, want, by = 3) => Math.abs(((angle - want + 540) % 360) - 180) <= by;

async function arrows() {
  await page.keyboard.press('c'); await wait(100);
  check('C opens the controls in the menu', (await title()).window === 'controls', await title());
  await page.keyboard.press('d'); await wait(60);
  check('looking changes nothing', (await chosen()) === null);
  await page.keyboard.press('Enter'); await wait(60);
  check('Enter chooses the arrow keys', (await chosen()) === 'arrows');
  await page.keyboard.press('Escape'); await wait(60);
  check('Esc closes the window', (await title()).window === null);
  await page.reload(); await active('title'); await wait(500);
  await startRun(page, 'staff'); await wait(300);

  let a = await at();
  await page.keyboard.down('ArrowRight'); await wait(300); await page.keyboard.up('ArrowRight');
  let b = await at();
  // A shot throws the hero back a little
  check('an arrow does not move the hero', b.x <= a.x && b.x > a.x - 5, [a, b]);
  await page.keyboard.down('d'); await wait(300); await page.keyboard.up('d');
  check('D does', (await at()).x > b.x + 10);
  await enter();

  const lean = await stage(330, 125);
  await page.keyboard.press('ArrowRight', { delay: 120 }); await shot();
  check('a shot to the right leans towards the enemy there', (await fired()).length === 1 && close((await fired())[0], lean), [await fired(), lean]);
  await stage(330, 150);
  await page.keyboard.press('ArrowLeft', { delay: 120 }); await shot();
  check('a shot to the left goes straight, whoever is behind', (await fired()).length === 1 && close((await fired())[0], 180, 1), await fired());
  await stage(330, 125, 'staff', 0);
  await page.keyboard.press('ArrowRight', { delay: 120 }); await shot();
  check('nor does it give away whoever hides in the dark', (await fired()).length === 1 && close((await fired())[0], 0, 1), await fired());
  await stage(330, 150); await page.mouse.move(240, 300); await page.mouse.down(); await wait(250); await page.mouse.up();
  check('the mouse does not attack', (await fired()).length === 0, await fired());
  check('and its cursor is gone', await page.evaluate(() => document.querySelector('canvas').style.cursor) === 'none');
  await stage(100, 60, 'bow');
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('ArrowDown'); await wait(700); await page.keyboard.up('ArrowRight'); await wait(25); await page.keyboard.up('ArrowDown'); await wait(150);
  check('an arrow drawn with two keys flies along the diagonal', (await fired()).length === 1 && close((await fired())[0], 45, 1), await fired());
  await stage(330, 150);
  await inGame((_s, p) => { p.spells = ['blink', 'fireball']; p.spellCharge = [9, 9]; });
  await page.keyboard.down('a'); await wait(120); await page.keyboard.press('q', { delay: 40 }); await wait(60);
  b = await at(); await page.keyboard.up('a');
  check('the Shadow Step goes where the hero walks', b.x < 150, b);
  await stage(330, 125);
  await page.keyboard.down('d'); await wait(60); await page.keyboard.up('d'); await wait(250); await page.evaluate(() => { window.fired = []; });
  await page.keyboard.press('e', { delay: 40 }); await wait(60);
  check('a spell flies at the enemy in front', (await fired()).length === 1 && (await fired())[0] < -8, await fired());

  await inGame((s) => { s.choice = ['vigor', 'power', 'boots']; s.choiceKind = 'level'; });
  await wait(600);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await wait(150);
  check('the arrows and Enter pick a card', await inGame((s, p) => !s.choice && p.upgrades.has('power') && !p.upgrades.has('vigor')), await inGame((s, p) => [s.choice, [...p.upgrades]]));

  await page.keyboard.press('Escape'); await wait(150);
  await page.keyboard.press('c'); await wait(100);
  const paused = () => inGame((_s, _p, h) => ({ open: !!h.window, texts: h.panel?.list.map((o) => o.text).filter(Boolean) ?? [] }));
  check('C opens the controls in the pause', (await paused()).open && (await paused()).texts.includes('Arrow keys'));
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); await wait(100);
  check('the choice can be changed there, and the pause is written anew', (await chosen()) === 'mouse' && (await paused()).texts.includes('Mouse'), await paused());
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(150);
  await stage(330, 150);
  a = await at(); await page.keyboard.down('ArrowLeft'); await wait(250); await page.keyboard.up('ArrowLeft');
  check('with the mouse the arrows move the hero again', (await at()).x < a.x - 10 && (await fired()).length === 0);

}

async function keys() {
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('slop-and-sorcery.keys') ?? '{}'));
  const line = (name, scene = 'title') => page.evaluate(([n, id]) => { const root = window.__game.scene.getScene(id).children.getByName('controls'), b = root.list.find((o) => o.name === `key-${n}`).getBounds(); return [b.centerX, b.centerY]; }, [name, scene]);
  const said = (scene = 'title') => page.evaluate((id) => window.__game.scene.getScene(id).children.getByName('controls')?.list.map((o) => o.text).filter(Boolean) ?? null, scene);
  await page.keyboard.press('c'); await wait(100);
  await page.keyboard.press('s'); await page.keyboard.press('Enter'); await wait(60);
  check('Enter on a line waits for a key', (await said()).includes('press a key'), await said());
  await page.keyboard.press('Escape'); await wait(60);
  check('Esc leaves the key as it was, and the window open', (await said())?.includes('press a key') === false && !(await saved()).mouse, await said());
  await page.keyboard.press('Enter'); await page.keyboard.press('F2'); await wait(60);
  check('a key of the browser is refused', (await said()).some((t) => t.startsWith('The browser')) && (await said()).includes('press a key'), await said());
  await page.keyboard.press('t'); await wait(60);
  check('another one is taken', (await saved()).mouse?.up === 'KeyT' && (await said()).includes('T'), await saved());
  await page.mouse.click(...await line('dodge')); await wait(60); await page.keyboard.press('ShiftLeft'); await wait(60);
  check('a click changes a key as well', (await saved()).mouse?.dodge === 'ShiftLeft', await saved());
  await page.mouse.click(...await line('spell1')); await wait(60); await page.keyboard.press('e'); await wait(60);
  check('two actions that want one key change places', (await saved()).mouse?.spell1 === 'KeyE' && (await saved()).mouse?.spell2 === 'KeyQ', await saved());
  check('the third spell has a button of the mouse to spare', (await said()).includes('C / Right button'), await said());
  await page.mouse.click(...await line('use')); await wait(60); await page.mouse.click(960, 300, { button: 'right' }); await wait(60);
  check('a button of the mouse can be a key, and then it is not to spare', (await saved()).mouse?.use === 'Mouse2' && (await said()).includes('C'), await said());
  await page.mouse.click(...await line('sound')); await wait(60); await page.keyboard.press('c'); await wait(60);
  check('a key of the window only counts as a new key', (await saved()).mouse?.sound === 'KeyC' && (await said()) !== null, await saved());
  await page.keyboard.press('Escape'); await wait(60);
  await page.reload(); await active('title'); await wait(500);
  await startRun(page, 'staff'); await wait(300);

  const labels = () => inGame((_s, _p, h) => h.slots.map((o) => (o.label.visible ? o.label.text : null)));
  check('the frames of the spells show the new keys', JSON.stringify(await labels()) === '["","E","Q",null]', await labels());
  await inGame((s, p) => { p.placeAt(100, 200); p.dodgeT = 0; const spot = { kind: 'artifact', id: 'thirdHand', offer: true, x: 100, y: 196 }; s.room.pickups.push(spot); s.showPickup(spot); });
  await wait(150);
  check('the prompt names the new key', await inGame((s) => s.prompt.text) === 'Right button: take', await inGame((s) => s.prompt.text));
  await page.mouse.click(960, 700, { button: 'right', delay: 40 }); await wait(100);
  check('and the right button takes the Third Hand', await inGame((_s, p) => p.has('thirdHand') && p.spells.length === 3), await inGame((_s, p) => p.spells));
  await enter(); await stage(330, 150);
  let a = await at(); await page.keyboard.down('t'); await wait(250); await page.keyboard.up('t');
  check('the new key moves the hero', (await at()).y < a.y - 10, [a, await at()]);
  await wait(200); a = await at(); await page.keyboard.down('w'); await wait(200); await page.keyboard.up('w');
  check('and the old one does not', Math.abs((await at()).y - a.y) < 2, [a, await at()]);
  await page.keyboard.press('Space', { delay: 40 }); await wait(60);
  check('nor does the old key dodge', !(await at()).dodging);
  await page.keyboard.press('ShiftLeft', { delay: 40 });
  check('the new one does', await page.waitForFunction(() => { const p = window.__game.scene.getScene('game').player; return p.dodging || p.dodgeCooldown > 0; }, null, { timeout: 1500 }).then(() => true, () => false));
  // The third spell
  await page.evaluate(() => localStorage.removeItem('slop-and-sorcery.keys'));
  await page.keyboard.press('Escape'); await wait(150); await page.keyboard.press('q'); await active('title');
  await page.reload(); await active('title'); await wait(400);
  await page.keyboard.press('Enter'); await active('game'); await running();
  check('the hand is still there after a break, and so are the usual keys', JSON.stringify(await labels()) === '["","Q","E","C"]', await labels());
  await settled().catch(() => {}); await stage(330, 150);
  const drop = (id) => inGame((s, p, _h, what) => { p.placeAt(100, 200); const spot = { kind: 'spell', id: what, offer: false, x: 100, y: 196 }; s.room.pickups.push(spot); s.showPickup(spot); }, id);
  await inGame((_s, p) => { p.learn('frost', 0); p.learn('fireball', 1); });
  await drop('storm'); await wait(120); await page.keyboard.press('f', { delay: 40 }); await wait(120);
  check('the empty hand takes a third spell', await inGame((_s, p) => p.spells.join()) === 'frost,fireball,storm', await inGame((_s, p) => p.spells));
  await page.keyboard.press('c', { delay: 40 }); await wait(120);
  check('C casts it and opens nothing', await inGame((_s, p, h) => p.spellCharge[2] === 0 && !h.panel), await inGame((_s, p) => p.spellCharge));
  await inGame((_s, p) => { p.spellCharge[2] = 9; });
  await page.mouse.click(960, 700, { button: 'right', delay: 40 }); await wait(120);
  check('so does the right button', await inGame((_s, p) => p.spellCharge[2] < 9), await inGame((_s, p) => p.spellCharge));
  await drop('spirits'); await wait(120);
  check('with three full hands the prompt names three keys', await inGame((s) => s.prompt.text) === 'Q, E or C: replace that spell', await inGame((s) => s.prompt.text));
  await page.keyboard.press('c', { delay: 40 }); await wait(120);
  check('and the third one swaps the third spell', await inGame((s, p) => p.spells.join() === 'frost,fireball,spirits' && s.room.pickups.some((o) => o.id === 'storm')), await inGame((_s, p) => p.spells));

  await page.keyboard.press('Escape'); await wait(150); await page.keyboard.press('c'); await wait(100);
  await page.mouse.click(...await line('pause', 'hud')); await wait(60); await page.keyboard.press('b'); await wait(60);
  await page.mouse.click(...await line('restore', 'hud')); await wait(60);
  check('the usual keys come back with one click', Object.keys((await saved()).mouse).length === 0, await saved());
  await page.mouse.click(...await line('pause', 'hud')); await wait(60); await page.keyboard.press('b'); await wait(60);
  await page.keyboard.press('Escape'); await page.keyboard.press('b'); await wait(150);
  check('a new key of the pause ends it', !(await page.evaluate(() => window.__game.scene.isPaused('game'))));
  await page.keyboard.press('b'); await wait(150);
  check('and begins it', await page.evaluate(() => window.__game.scene.isPaused('game')));
}

async function pad() {
  // A run from before waits in the menu
  await startRun(page); await wait(300);
  await page.keyboard.press('Escape'); await wait(150); await page.keyboard.press('q'); await active('title');
  await page.reload(); await active('title'); await wait(500);
  await plugIn(page); await wait(100);
  check('a gamepad that lies on the desk changes nothing', !(await title()).hint.includes('stick'), await title());
  await stick(page, 'left', 0, 1); await wait(100); await stick(page, 'left', 0, 0); await wait(60);
  let a, b, t = await title();
  check('the stick goes through the menu', t.at === 'play', t);
  check('and somebody without sound hears why', t.hint.startsWith('No sound?'), t);
  await tap(page, 'down'); await tap(page, 'a');
  check('the cross and A open the help', (await title()).window === 'help', await title());
  await tap(page, 'b');
  check('B closes it', (await title()).window === null);
  await tap(page, 'up');
  await page.evaluate(() => localStorage.setItem('slop-and-sorcery.hero', 'staff'));
  await tap(page, 'a');
  check('a new game asks about the old run', (await title()).window === 'ask', await title());
  await tap(page, 'left'); await tap(page, 'a');
  check('A goes on to the heroes', await active('heroes'));
  await wait(300); await tap(page, 'right');
  check('the cross goes through the heroes', await page.evaluate(() => window.__game.scene.getScene('heroes').chosen) === 'tome');
  await tap(page, 'left'); await tap(page, 'a'); await running(); await wait(200);
  check('A begins the run, and the frames of the spells show the buttons', (await inGame((_s, _p, h) => h.children.list.map((o) => o.text))).includes('LB'));
  await enter();

  const lean = await stage(330, 125);
  a = await at(); await stick(page, 'left', -0.8, 0); await wait(300); await stick(page, 'left', 0.1, 0.05); await wait(60);
  b = await at();
  check('the left stick moves the hero, and at rest it does not', b.x < a.x - 10, [a, b]);
  await stage(330, 125);
  await stick(page, 'right', 0.1, 0.95); await wait(80); await padDown(page, 'rt'); await wait(150); await padUp(page, 'rt'); await stick(page, 'right', 0, 0); await wait(60);
  check('the right stick aims and the trigger attacks', (await fired()).length === 1 && close((await fired())[0], 84, 2), await fired());
  await stage(330, 125);
  await stick(page, 'left', 0.7, 0); await wait(300); await stick(page, 'left', 0, 0); await stage(330, 125);
  await tap(page, 'rt', 120);
  check('without it the hero aims at whoever is in front', (await fired()).length === 1 && close((await fired())[0], lean), [await fired(), lean]);
  await stage(330, 125); await stick(page, 'left', 0, 0.9); await padDown(page, 'lt');
  check('the left trigger dodges', await page.waitForFunction(() => window.__game.scene.getScene('game').player.dodging, null, { timeout: 1500 }).then(() => true, () => false));
  await padUp(page, 'lt'); await stick(page, 'left', 0, 0); await wait(400);
  await inGame((_s, p) => { p.spells = ['frost', null]; p.spellCharge = [9, 0]; p.bombs = 2; });
  await tap(page, 'lb');
  check('LB casts the first spell', await inGame((_s, p) => p.spellCharge[0] < 9));
  await tap(page, 'x');
  check('X leaves a bomb', await inGame((s, p) => p.bombs === 1 && s.bombs.length === 1));
  await padDown(page, 'y'); await wait(100);
  check('Y shows the map', await inGame((_s, _p, h) => h.bigMap.root.visible)); await padUp(page, 'y');
  await inGame((_s, p) => { p.takeArtifact('thirdHand'); p.learn('ward', 2, 9); }); await wait(60);
  await tap(page, 'y');
  check('with the Third Hand Y casts the third spell', await inGame((_s, p) => p.spellCharge[2] < 9));
  await padDown(page, 'back'); await wait(100);
  check('and View still shows the map', await inGame((_s, _p, h) => h.bigMap.root.visible)); await padUp(page, 'back');
  await inGame((s, p) => { p.placeAt(100, 200); p.dodgeT = 0; const spot = { kind: 'spell', id: 'storm', offer: true, x: 100, y: 196 }; s.room.pickups.push(spot); s.showPickup(spot); });
  await wait(150);
  check('the prompt names the button', await inGame((s) => s.prompt.text) === 'A: take', await inGame((s) => s.prompt.text));
  await tap(page, 'a');
  check('A takes what lies there', await inGame((_s, p) => p.spells.includes('storm')));

  // Whoever holds a direction when the cards appear does not choose by accident
  await stick(page, 'left', 1, 0); await wait(60);
  await inGame((s) => { s.choice = ['vigor', 'power', 'boots']; s.choiceKind = 'level'; }); await wait(900);
  check('a held stick does not run through the cards', await inGame((_s, _p, h) => h.card) === 0, await inGame((_s, _p, h) => h.card));
  await stick(page, 'left', 0, 0); await wait(60); await tap(page, 'right'); await tap(page, 'right'); await tap(page, 'a'); await wait(100);
  check('the cross and A pick a card', await inGame((_s, p) => p.upgrades.has('boots')), await inGame((_s, p) => [...p.upgrades]));

  await tap(page, 'start');
  check('Menu pauses', await page.evaluate(() => window.__game.scene.isPaused('game')));
  await tap(page, 'back');
  check('View opens the controls', (await inGame((_s, _p, h) => h.window?.constructor && h.children.getByName('controls') !== null)));
  await tap(page, 'b');
  check('B closes only the window', await inGame((_s, _p, h) => !h.window && !!h.panel));
  await tap(page, 'b');
  check('and then the pause', !(await page.evaluate(() => window.__game.scene.isPaused('game'))));
  await page.keyboard.press('Tab'); await wait(80);
  check('a key takes the game back from the gamepad', (await inGame((_s, _p, h) => h.children.list.map((o) => o.text))).includes('Q'));
  await plugIn(page, 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
  await tap(page, 'lb');
  check('another gamepad has other names', (await inGame((_s, _p, h) => h.children.list.map((o) => o.text))).includes('L1'));
  await page.evaluate(() => { window.pad.connected = false; }); await wait(200);
  check('an unplugged gamepad pauses the game', await page.evaluate(() => window.__game.scene.isPaused('game')));
  await plugIn(page); await tap(page, 'y');
  check('Y in the pause saves and leaves', await active('title'));
  await wait(400); t = await title();
  check('and the menu offers to go on', t.at === 'continue', t);
  await tap(page, 'a'); await active('game'); await running(); await wait(300);
  const seed = await inGame((s) => s.seed);
  await padDown(page, 'x'); await page.waitForFunction((old) => { const s = window.__game.scene.getScene('game'); return s.seed !== old && s.stats?.time > 0.1; }, seed, { timeout: 9000 }).catch(() => {}); await padUp(page, 'x');
  check('X held for four seconds begins a new run', (await inGame((s) => s.seed)) !== seed);

  await inGame((_s, p) => { p.invulnerable = 0; p.hp = 1; p.armor = 0; p.hurt(1, 0, 0, 'skeleton'); });
  await wait(900); await tap(page, 'a');
  check('A skips the last moments', await page.waitForFunction(() => window.__game.scene.getScene('hud').ended, null, { timeout: 5000 }).then(() => true, () => false));
  await tap(page, 'y');
  check('Y in the chronicle goes to the heroes', await active('heroes'));
}

const parts = { arrows, pad, keys }, name = process.argv[2];
try {
  for (const part of name ? [name] : Object.keys(parts)) {
    await parts[part]();
    if (!name && part !== 'keys') { await page.evaluate(() => localStorage.clear()); await page.reload(); await active('title'); await wait(500); }
  }
} catch (e) {
  check('the test runs to its end', false, e.message);
}
// A browser says itself that a gamepad cannot turn the sound on
await finish(browser, report('Steering', results, errors.filter((e) => !e.includes('AudioContext'))));
