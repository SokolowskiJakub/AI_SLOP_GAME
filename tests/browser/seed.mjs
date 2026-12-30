// Checks seeds: the same one gives the same run whatever the order of things, and it can be typed, pasted and played again.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { game, s, step } = window.arena, out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  /** Goes through all rooms of the first floor and writes down everything that chance has decided. */
  const run = (seed, { backwards = false, barrels = 0, hero = 'sword' } = {}) => {
    game.scene.stop('game'); game.scene.start('game', { seed, hero }); step(0.1);
    const p = s.player, found = {}, order = (list) => (backwards ? [...list].reverse() : list);
    const kinds = () => s.room.pickups.map((k) => k.id ?? k.kind);
    const calm = () => { for (const q of s.pending) q.rune.destroy(); s.pending = []; for (const e of s.enemies) e.destroy(); s.enemies = []; };
    p.placeAt = () => {}; p.hurt = () => false; s.updatePickups = () => {};
    for (const room of order(s.dungeon.rooms)) {
      if (room.kind === 'start') continue;
      s.enterRoom(room, null);
      const note = found[`${room.kind} ${room.id}`] = { plan: room.plan, mood: room.mood, at: kinds(), places: s.pending.map((q) => [q.kind, q.x, q.y]) };
      calm();
      if (room.kind !== 'fight') continue;
      s.waves = []; s.clearRoom(); note.spoils = kinds(); room.pickups.length = 0;
      for (const chest of room.props.filter((q) => q.kind === 'chest' || q.kind === 'strongbox')) { p.keys = 1; s.openChest(chest); note[chest.kind] = kinds(); room.pickups.length = 0; }
      // Some players break everything, some only a little
      const things = s.props.list.filter((q) => ['barrel', 'crate', 'jar', 'ore'].includes(q.spot.kind)).slice(barrels);
      note.things = order(things).map((q) => { s.props.remove(q); const luck = s.props.luck(q); return [`${q.spot.c} ${q.spot.r}`, luck.next()]; }).sort();
    }
    found.levels = [0, 1, 2].map(() => { p.pendingLevels = 1; s.offerUpgrades('level'); return s.choice; });
    s.enterRoom(s.dungeon.rooms.find((r) => r.kind === 'final'), null); calm(); s.boss = null;
    s.offerUpgrades('boss'); found.boon = s.choice; s.choice = null;
    s.floor = 1; s.startFloor(); found.below = s.dungeon.rooms.map((r) => [r.kind, r.plan, r.gx, r.gy, r.waves]); calm();
    delete p.placeAt; delete p.hurt; delete s.updatePickups;
    return found;
  };
  const same = (a, b) => Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const first = run(77), again = run(77), other = run(78);
  check('the same seed gives the same floors, enemies, loot, goods and cards', !same(first, again).length, same(first, again));
  check('another seed gives another run', same(first, other).length > 5, same(first, other));
  const back = run(77, { backwards: true });
  check('the order of rooms changes nothing', !same(first, back).length, same(first, back).map((k) => [k, first[k], back[k]]));
  const lazy = run(77, { barrels: 2 }), chests = (f) => Object.values(f).map((n) => [n.spoils, n.chest, n.strongbox]);
  check('broken barrels change nothing in chests', JSON.stringify(chests(first)) === JSON.stringify(chests(lazy)), '');
  // A whole run in which everything is looked at: goods, chests, gifts, guests, the forge and the cards after a boss
  const repeats = [], few = [];
  for (let seed = 1; seed <= 12; seed++) {
    game.scene.stop('game'); game.scene.start('game', { seed, hero: ['sword', 'bow', 'staff'][seed % 3] }); step(0.1);
    const p = s.player, met = [], see = (ids) => met.push(...ids.filter(Boolean)), lying = () => see(s.room.pickups.map((k) => k.id));
    p.hurt = () => false; s.updatePickups = () => {};
    for (let floor = 0; floor < 4; floor++) {
      if (floor) { s.floor = floor; s.startFloor(); }
      const early = s.dungeon.rooms.map((r) => [...r.goods]), rooms = [...s.dungeon.rooms];
      if (seed % 4 === 0 && floor === 1) p.takeArtifact('dice');
      for (const room of rooms) {
        if (room.kind === 'start' || room.kind === 'final') continue;
        s.enterRoom(room, null);
        for (const q of s.pending) q.rune.destroy(); s.pending = []; for (const e of s.enemies) e.destroy(); s.enemies = [];
        if (room.kind === 'fight') {
          s.waves = []; s.clearRoom();
          for (const chest of room.props.filter((q) => q.kind === 'strongbox')) { p.keys = 1; s.openChest(chest); }
        }
        lying(); room.pickups.length = 0;
        if (early[room.id].some((id) => !room.goods.includes(id) && !p.artifacts.has(id))) few.push([room.kind, early[room.id], room.goods]);
      }
      s.enterRoom(rooms.find((r) => r.kind === 'final'), null); for (const e of s.enemies) e.destroy(); s.enemies = []; s.boss = null;
      s.giveArtifact(240, 134); lying(); s.room.pickups.length = 0;
      s.offerUpgrades('boss'); see(s.choice ?? []); if (s.choice) s.pick(0);
    }
    const twice = met.filter((id, i) => met.indexOf(id) !== i);
    if (twice.length || met.length < 25) repeats.push([seed, met.length, twice]);
    delete p.hurt; delete s.updatePickups;
  }
  check('no artifact, spell or card of a boss turns up twice in a run', !repeats.length, repeats);
  check('what waits in a room is decided when the floor is made', !few.length, few);
  const bow = run(77, { hero: 'bow' }), plans = (f) => Object.entries(f).map(([k, n]) => [k, n.plan, n.places]);
  check('another hero meets the same enemies in the same rooms', JSON.stringify(plans(first)) === JSON.stringify(plans(bow)), '');
  return out;
});
await releaseArena(page);

// --- The window and the chronicle, with a real keyboard
const check = (name, ok, info = '') => results.push([name, !!ok, info]);
const wait = (ms) => page.waitForTimeout(ms);
const typed = () => page.evaluate(() => { const w = window.__game.scene.getScene('heroes').window; return w && w.signs; });
const label = () => page.evaluate(() => window.__game.scene.getScene('heroes').seedLabel.text);
const current = () => page.evaluate(() => { const s = window.__game.scene.getScene('game'); return [s.seed, s.chosen, s.player.weapon]; });
const heroes = async () => { await page.evaluate(() => { const g = window.__game; for (const key of ['game', 'hud']) g.scene.stop(key); g.scene.start('heroes'); }); await page.waitForFunction(() => window.__game.scene.isActive('heroes')); await wait(400); };
/** Waits for a new run. The one that has just ended still counts as active for a moment, so its hero is remembered. */
const running = () => page.waitForFunction(() => {
  const s = window.__game.scene.getScene('game');
  if (!window.__game.scene.isActive('game') || s.player === window.lastHero || !(s.stats?.time > 0.2)) return false;
  window.lastHero = s.player;
  return true;
}, null, { timeout: 30000 });

await heroes();
await page.keyboard.press('s'); await wait(100);
const empty = await typed();
await page.keyboard.type('a0d-1k7'); await wait(100);
const letters = await typed();
await page.keyboard.press('Enter'); await wait(100);
check('S opens the window, and signs that a seed never has are skipped', empty === '' && letters === 'ADK7', [empty, letters]);
check('half a seed is not accepted', (await typed()) === 'ADK7', await typed());
await page.keyboard.press('Backspace'); await wait(60);
const shorter = await typed();
await page.evaluate(() => { const data = new DataTransfer(); data.setData('text', 'Seed K7Q-2XF · v0.4.2'); window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data })); }); await wait(60);
check('Backspace erases, and a seed can be pasted with everything around it', shorter === 'ADK' && (await typed()) === 'K7Q2XF', [shorter, await typed()]);
await page.keyboard.press('Escape'); await wait(100);
check('Esc closes only the window and changes nothing', (await typed()) === null && !(await label()).includes('K7Q') && await page.evaluate(() => window.__game.scene.isActive('heroes')), await label());
await page.keyboard.press('s'); await wait(60); await page.keyboard.type('k7q2xf'); await page.keyboard.press('Enter'); await wait(150);
check('the chosen seed waits next to the heroes', (await label()).includes('K7Q-2XF') && await page.evaluate(() => window.__game.scene.isActive('heroes')), await label());
await page.keyboard.press('Enter'); await running();
const [seed, chosen, hero] = await current();
check('the run begins in the chosen dungeon', chosen && seed === 332882597, [seed, chosen]);

const die = async () => {
  // A single blow can come too early, while the room is still opening on a busy computer
  await page.waitForFunction(() => { const p = window.__game.scene.getScene('game').player; if (!p.dead) { p.hp = 1; p.armor = 0; p.invulnerable = 0; p.hurt(9, 0, 0, 'skeleton'); } return p.dead; }, null, { polling: 100, timeout: 15000 });
  await wait(600); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.getScene('hud').ended, null, { timeout: 30000 });
  return page.evaluate(() => window.__game.scene.getScene('hud').panel.list.filter((c) => c.type === 'Text').map((c) => c.text));
};
let read = await die();
check('the last page shows the seed and says that it does not count', read.some((t) => t.startsWith('Seed K7Q-2XF')) && read.includes('A chosen seed does not count for records') && read.some((t) => t.includes('S: same seed')), read);
await page.keyboard.press('s'); await running();
const replay = await current();
check('S plays the same seed with the same hero', replay[0] === seed && replay[1] && replay[2] === hero, replay);
await die();
await page.keyboard.press('Enter'); await running();
const fresh = await current();
check('Enter goes into a new random dungeon', fresh[0] !== seed && !fresh[1], fresh);

// Holding R: a tap is still a bomb, a long press gives the bomb back and begins a new run
const bombs = () => page.evaluate(() => { const s = window.__game.scene.getScene('game'); return [s.player.bombs, s.bombs.length]; });
const started = () => page.evaluate(() => window.__game.scene.getScene('game').seed);
const hold = async (ms) => { await page.keyboard.down('r'); await wait(ms); };
await page.evaluate(() => { window.__game.scene.getScene('game').player.bombs = 2; });
await page.keyboard.press('r'); await wait(150);
const tapped = await bombs(); await wait(1600);
await hold(1500); const holding = await bombs(), bar = await page.evaluate(() => window.__game.scene.getScene('hud').holdBar.root.visible);
await page.keyboard.up('r'); await wait(200);
check('a tap of R puts down a bomb, a longer press takes it back', tapped.join() === '1,1' && holding.join() === '1,0' && bar, [tapped, holding, bar]);
check('R let go too early changes nothing', (await started()) === fresh[0] && !(await page.evaluate(() => window.__game.scene.getScene('hud').holdBar.root.visible)), await started());
await hold(4600); await running();
const next = await current(); await wait(1200);
check('R held for four seconds begins a new run with the same hero, and only one', next[0] !== fresh[0] && !next[1] && next[2] === fresh[2] && (await started()) === next[0], [fresh, next, await started()]);
await page.keyboard.up('r'); await wait(100);
await page.keyboard.press('Escape'); await wait(200); await hold(4600); await running(); await page.keyboard.up('r');
const paused = await current();
check('it works from the pause too', paused[0] !== next[0] && !(await page.evaluate(() => window.__game.scene.getScene('hud').panel)), [next, paused]);
await finish(browser, report('Seeds', results, errors));
