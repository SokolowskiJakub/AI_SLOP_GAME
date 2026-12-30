// Checks the saved run: leaving and coming back changes nothing in any room, a fight begins again from the door, and nobody gains by leaving.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const KEY = 'slop-and-sorcery.run';
const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate((KEY) => {
  const { game, s, step, setup, hidden, guest, court } = window.arena, out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const page = () => localStorage.getItem(KEY), read = () => JSON.parse(page());
  const load = (text) => { game.scene.stop('game'); game.scene.start('game', { saved: JSON.parse(text) }); step(1 / 60); };
  /** Leaves the game and comes back, as the menu does. */
  const again = () => { s.leaveRun(); load(page()); };
  const calm = () => { for (const q of s.pending) q.rune.destroy(); s.pending = []; for (const e of s.enemies) e.destroy(); s.enemies = []; s.waves = []; };
  /** Where two pages differ. */
  const differ = (a, b, at = '') => {
    if (a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9)) return [];
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [`${at}: ${JSON.stringify(a)?.slice(0, 60)} / ${JSON.stringify(b)?.slice(0, 60)}`];
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differ(a[k], b[k], `${at}.${k}`));
  };
  const run = (seed, hero = 'sword', floor = 0) => {
    game.scene.stop('game'); game.scene.start('game', { seed, hero }); step(0.05);
    if (floor) { Object.assign(s, { floor, seenPlans: [], withoutArena: 9 }); s.deck.shuffle(); s.startFloor(); }
    return s.player;
  };

  // Every room of four floors, at the door and once it is calm: the page written after coming back is the same page
  const wrong = [], sizes = [], kinds = new Set();
  let slowest = 0;
  for (const [seed, hero, floor] of [[11, 'sword', 0], [12, 'orbs', 1], [13, 'staff', 2], [14, 'axe', 3]]) {
    run(seed, hero, floor);
    s.player.coins = 40; s.player.keys = 5; s.friend = floor ? 'cleric' : null;
    for (let id = 0; id < s.dungeon.rooms.length; id++) {
      const { kind, doors, hole } = s.dungeon.rooms[id], from = hole ?? Object.keys(doors)[0];
      kinds.add(kind);
      s.enterRoom(s.dungeon.rooms[id], from);
      const door = page(), pickups = JSON.stringify(s.room.pickups), props = JSON.stringify(s.room.props), at = [s.player.x, s.player.y];
      // The page as it was written before the hero stepped in: a closed tab leaves this one behind
      load(door);
      wrong.push(...differ(JSON.parse(door), read()).map((d) => `${floor} ${kind} at the door ${d}`));
      if (s.room.id !== id || JSON.stringify(s.room.pickups) !== pickups || JSON.stringify(s.room.props) !== props || s.player.x !== at[0] || s.player.y !== at[1]) wrong.push(`${floor} ${kind}: another room behind the door`);
      calm();
      if (s.boss) { s.boss.destroy?.(); s.boss = null; }
      if (!s.room.cleared) { s.room.cleared = true; s.openDoors(false); }
      const start = performance.now(); s.keepRun(); slowest = Math.max(slowest, performance.now() - start);
      const inside = read(); sizes.push(page().length);
      again();
      wrong.push(...differ(inside, read()).map((d) => `${floor} ${kind} inside ${d}`));
      calm(); s.boss = null;
      s.room.cleared = true;
    }
  }
  check('a run left in any room goes on from the same page', !wrong.length, wrong.slice(0, 6));
  check('it covers every kind of room', ['start', 'fight', 'armory', 'shop', 'arena', 'secret', 'vat', 'final'].every((k) => kinds.has(k)), [...kinds]);
  check('writing it down takes no time', slowest < 20 && Math.max(...sizes) < 400000, [slowest.toFixed(1), Math.max(...sizes)]);

  // The hero: everything they carry, once
  let p = run(21, 'axe');
  for (const id of ['whetstone', 'chainmail', 'dice', 'bread', 'cloak', 'glass']) if (s.textures.exists(id)) p.takeArtifact(id);
  p.takeUpgrade('vigor'); p.takeUpgrade('blade'); p.transform('glassScythe'); p.takeCurse('purse'); p.learn('fireball', 0); p.learn('ward', 1); p.spellCharge[1] = 1;
  Object.assign(p, { coins: 17, keys: 3, bombs: 4, armor: 2, pride: 0.12, cracks: 2 }); p.gainXp(20); p.pendingLevels = 0;
  const hero = () => ({ ...JSON.parse(JSON.stringify(p.save())), might: p.might, pace: p.pace, cap: String(p.heartCap), has: [...p.artifacts].join() });
  const was = hero();
  again(); p = s.player;
  check('the hero comes back with everything, and nothing counts twice', !differ(was, hero()).length && p !== undefined, differ(was, hero()));

  // A fight begins again from the door, and nothing from it stays
  p = run(22);
  const fight = s.dungeon.rooms.find((r) => r.kind === 'fight' && !r.reward), side = Object.keys(fight.doors)[0];
  s.enterRoom(fight, side); step(2);
  const places = () => s.pending.map((q) => [q.kind, q.x, q.y]);
  const hp = p.hp; p.hp -= 3; p.coins += 9; p.gainXp(30); s.stats.kills += 4;
  s.enemies.forEach((e) => { e.hp = 1; });
  const early = page(); step(1.5);
  check('nothing is written during a fight', page() === early && !s.atPeace, s.atPeace);
  again(); p = s.player;
  check('left in the middle, the fight begins anew: no wounds, no loot, no experience', p.hp === hp && p.coins === 0 && p.level === 1 && s.stats.kills === 0 && !s.room.cleared && places().length > 0, [p.hp, p.coins, p.level, s.stats.kills]);
  const first = JSON.stringify(places()); again();
  check('and its enemies come out in the same places', JSON.stringify(places()) === first, [first, places()]);

  // The same room ten times over: what the armory, a chest and the cards hold does not change
  p = run(23, 'bow', 1); p.keys = 9; p.coins = 60;
  const goods = [];
  for (let i = 0; i < 10; i++) { const r = s.dungeon.rooms.find((q) => q.kind === 'shop'); if (!i) s.enterRoom(r, Object.keys(r.doors)[0]); again(); goods.push(JSON.stringify(s.room.pickups)); }
  check('ten visits, one and the same shop', new Set(goods).size === 1, goods.slice(0, 2));
  p = s.player;
  const ware = s.pickups.find((k) => ['heart', 'armor', 'key', 'bomb'].includes(k.spot.kind)); p.hp = 1; p.armor = 0; p.bombs = 0;
  p.placeAt(ware.spot.x, ware.spot.y + 4); s.interact();
  const paid = p.coins, left = s.room.pickups.length; again(); p = s.player;
  check('what has been paid for stays paid for', p.coins === paid && paid < 60 && s.room.pickups.length === left && left < JSON.parse(goods[0]).length, [paid, p.coins, left]);

  const host = s.dungeon.rooms.find((r) => r.kind === 'fight' && !r.reward && r.id !== 0);
  host.props = [{ kind: 'strongbox', c: 14, r: 7 }]; host.pits = []; host.waves = []; host.cleared = true; host.visited = true;
  s.enterRoom(host, Object.keys(host.doors)[0]);
  const open = () => { const spot = s.room.props.find((q) => q.kind === 'strongbox'); s.openChest(spot); return JSON.stringify(s.room.pickups); };
  s.keepRun(); const shut = page(), once = open();
  load(shut);
  check('a chest opened for the second time holds the same', open() === once && once.length > 10, once);

  p = s.player; p.pendingLevels = 1; s.offerUpgrades('level');
  const cards = s.choice.join(); again();
  check('cards on the table lie there when the player comes back', s.choice?.join() === cards && s.choiceKind === 'level', [cards, s.choice]);
  s.pick(0); again();
  check('a chosen card is not offered again', s.choice === null && [...s.player.upgrades].length === 1, s.choice);

  // The boss: its power is still to be chosen, and the gate of the guest still grows
  p = run(24, 'sword', 1);
  const den = s.dungeon.rooms.find((r) => r.kind === 'final');
  s.enterRoom(den, Object.keys(den.doors)[0]); calm(); s.boss = null;
  s.clearRoom(); s.growth = { kinds: ['cleric'], t: -1 }; s.keepRun(); again();
  check('after a boss its power still waits, and so does the gate', s.boonReady && s.growth?.kinds.join() === 'cleric' && !!s.stairs, [s.boonReady, s.growth]);
  step(1.2);
  check('the cards of the boss come', s.choiceKind === 'boss' && s.choice.length >= 3, s.choice);
  s.pick(s.choice.findIndex((id) => id !== undefined)); again(); step(5);
  const there = s.dungeon.rooms.find((r) => r.kind === 'cleric');
  check('the gate grows after coming back', !!there && !!s.room.guests, s.room.guests);
  s.enterRoom(there, Object.keys(there.doors)[0]); step(0.3); const gifts = JSON.stringify(s.room.pickups); again();
  check('the Cleric lays out the same gifts', JSON.stringify(s.room.pickups) === gifts && gifts.length > 40, gifts);

  // Before the gate begins to grow the hero may look around elsewhere
  p = run(24, 'sword', 1);
  const nest = s.dungeon.rooms.find((r) => r.kind === 'final'), before = s.dungeon.rooms[Object.values(nest.doors)[0]];
  before.cleared = true; s.enterRoom(nest, Object.keys(nest.doors)[0]); calm(); s.boss = null; s.clearRoom(); s.boonReady = false; s.growth = { kinds: ['witch'], t: -1 };
  s.enterRoom(before, null); step(2); const patient = s.growth?.kinds.join() === 'witch' && !before.guests;
  s.enterRoom(nest, Object.keys(nest.doors)[0]); step(5);
  check('a gate waits for a hero who has walked out too soon', patient && Object.values(nest.guests ?? {}).join() === 'witch', [patient, nest.guests]);

  // The Medal: both gates wait, and the one that has closed stays closed
  {
    p = run(24, 'sword', 1); p.takeArtifact('medal');
    const hall = () => s.dungeon.rooms.find((r) => r.kind === 'final');
    s.enterRoom(hall(), Object.keys(hall().doors)[0]); calm(); s.boss = null; s.clearRoom(); s.boonReady = false; s.growth = { kinds: ['cleric', 'witch'], t: -1 }; s.keepRun(); again();
    const waiting = s.growth?.kinds.join(); step(5);
    const twoGates = Object.values(hall().guests ?? {}).join(), entered = s.dungeon.rooms.find((r) => r.kind === 'witch');
    s.enterRoom(entered, Object.keys(entered.doors)[0]); step(0.2); again(); const { shut } = hall();
    s.enterRoom(hall(), null); again(); step(0.2);
    check('two gates grow after coming back, and the closed one stays closed', waiting === 'cleric,witch' && twoGates === waiting && !!shut && hall().shut === shut && s.grid.solidAt(...{ n: [240, 19], s: [240, 231], w: [8, 128], e: [472, 128] }[shut]), [waiting, twoGates, shut]);
  }

  // Hidden rooms: what has been paid for is given out, and the prisoner stays with the hero
  let h = hidden('altar'); p = h.p; p.hp = p.maxHp;
  p.placeAt(s.secret.x, s.secret.y + 6); s.secret.use(); const blood = p.hp; again();
  check('leaving right after the sacrifice gives the artifact all the same', s.player.hp === blood && s.room.pickups.some((k) => k.kind === 'artifact'), [blood, s.player.hp, s.room.pickups]);
  h = hidden('prisoner'); h.p.keys = 1; h.p.placeAt(s.secret.x, s.secret.y + 6); s.secret.use(); step(0.1); again();
  check('the freed prisoner comes along', !!s.companion && s.player.keys === 0 && !s.secret.prompt, [!!s.companion, s.player.keys]);
  h = hidden('lair'); again();
  check('sleepers sleep on', s.enemies.length > 0 && s.enemies.every((e) => e.asleep) && s.room.cleared, s.enemies.length);

  // The arena: leaving in the middle of the waves means the bell has not been struck
  const c = court(); again(); s.player.placeAt(s.arena.bell.image.x, s.arena.bell.image.y + 8); s.keepRun(); s.arena.ring(); step(1); const rung = s.arena.open; again();
  check('the arena begins from before the bell', rung && !s.room.uses && s.room.cleared && s.pickups.some((k) => k.spot.caged) && !!c.room, [rung, s.room.uses]);
  const w = guest('witch'); const deal = JSON.stringify(s.room.pickups); again();
  check('the Witch keeps her prices', JSON.stringify(s.room.pickups) === deal && !!w.room && deal.includes('cost'), deal);

  // The end of a run leaves nothing to come back to
  p = run(25); const alive = !!page(); s.keepRun(); p.hp = 1; p.armor = 0; p.shield = false; p.hurt(9, 0, 0, 'skeleton');
  check('death takes the page away at once', alive && s.finished === 'dead' && page() === null, [s.finished, page()?.length]);
  step(1); s.keepRun(); check('and nothing brings it back', page() === null);
  run(26); s.win(); check('so does victory', page() === null);
  setup({});
  return out;
}, KEY);

// The way through the menu with a real keyboard
const check = (name, ok, info = '') => results.push([name, !!ok, info]);
const active = (scene) => page.waitForFunction((id) => window.__game.scene.isActive(id), scene, { timeout: 15000 }).then(() => true, () => false);
const title = () => page.evaluate(() => { const t = window.__game.scene.getScene('title'); return { items: t.items, at: t.items[t.at], ask: !!t.children.getByName('ask') }; });
const where = () => page.evaluate(() => { const s = window.__game.scene.getScene('game'), { x, y, hp, coins } = s.player; return { seed: s.seed, room: s.room.id, x, y, hp, coins, hero: s.player.weapon, time: s.stats.time }; });
await page.evaluate(() => { const { game, s, step } = window.arena; game.scene.stop('game'); game.scene.start('game', { seed: 99, hero: 'spear' }); step(0.5); s.player.coins = 7; step(1.2); });
await releaseArena(page);
await page.waitForTimeout(600);
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
const left = await where();
await page.keyboard.press('q');
check('Q in the pause goes to the main menu', await active('title'));
await page.waitForTimeout(400);
let t = await title();
check('the menu offers to go on, and that comes first', t.items[0] === 'continue' && t.at === 'continue', t);
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
check('a new game asks first', (await title()).ask && !(await page.evaluate(() => window.__game.scene.isActive('heroes'))), await title());
await page.keyboard.press('Enter'); await page.waitForTimeout(150);
t = await title();
check('the safe answer is chosen at first', !t.ask && await page.evaluate(() => window.__game.scene.isActive('title')), t);
await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter');
check('the run goes on', await active('game') && await active('hud'));
await page.waitForTimeout(500);
const back = await where();
check('with the same hero in the same room', back.seed === left.seed && back.room === left.room && back.hp === left.hp && back.coins === 7 && back.hero === 'spear' && back.time >= left.time - 0.1, [left, back]);

// Closing the tab is as good as leaving
await page.waitForTimeout(1200);
await page.reload();
await active('title'); await page.waitForTimeout(500);
check('a reloaded page still knows the run', (await title()).items[0] === 'continue', await title());
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(150); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
check('whoever insists goes to choose a hero', await active('heroes'));
check('and until then the old run is safe', await page.evaluate((k) => !!localStorage.getItem(k), KEY));

// A page that cannot be read never stops the game
const good = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
const spoilt = async (text) => {
  await page.evaluate(([k, value]) => localStorage.setItem(k, value), [KEY, text]);
  await page.reload(); await active('title'); await page.waitForTimeout(400);
};
const seen = () => page.evaluate((k) => ({ items: window.__game.scene.getScene('title').items, kept: localStorage.getItem(k) }), KEY);
for (const [name, text] of [['not a page at all', 'slop'], ['a page of another format', JSON.stringify({ ...good, format: 0 })]]) {
  await spoilt(text);
  const now = await seen();
  check(`${name}: the menu opens without it`, now.items[0] === 'play' && now.kept === null, now);
}
await spoilt(JSON.stringify({ ...good, streams: null }));
await page.keyboard.press('Enter'); await page.waitForTimeout(900);
const now = await seen();
check('a page torn in half: back to the menu', await active('title') && !(await page.evaluate(() => window.__game.scene.isActive('hud') || window.__game.scene.isActive('game'))) && now.items[0] === 'play' && now.kept === null, now);
await startRun(page); await page.waitForTimeout(300);
await page.keyboard.press('Escape'); await page.waitForTimeout(150); await page.keyboard.press('q'); await active('title'); await page.waitForTimeout(300);
check('and the next run is kept as usual', (await title()).at === 'continue', await title());
await finish(browser, report('Saved run', results, errors));
