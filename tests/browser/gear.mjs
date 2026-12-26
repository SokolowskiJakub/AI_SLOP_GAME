// Checks every weapon and spell and how they are swapped. Optional argument: folder for screenshots.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await page.mouse.click(960, 800);
await page.waitForFunction(() => window.__game.scene.getScene('game').stats?.time > 0.3);
if (shots) await page.screenshot({ path: `${shots}/start.png` });
await installArena(page);

const results = await page.evaluate(() => {
  const { s, input, step, attack, cast, setup, lost, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const row = [[120, 134], [145, 134], [230, 134]];

  let p = setup({ weapon: 'axe', dummies: [[122, 134], [96, 110], [200, 134]] });
  input.attackHeld = true; step(0.1);
  const early = lost(s.enemies[0]);
  step(0.25);
  check('axe: a wind-up first, then a wide hit', early === 0 && near(lost(s.enemies[0]), 26) && near(lost(s.enemies[1]), 26) && lost(s.enemies[2]) === 0, [early, ...s.enemies.map(lost)]);

  p = setup({ weapon: 'axe', dummies: [[122, 134]] });
  input.attackHeld = true; step(0.1); input.attackHeld = false; input.dodgePressed = true; input.my = 1; step(0.5);
  check('a dodge cancels an axe swing', lost(s.enemies[0]) === 0, lost(s.enemies[0]));

  p = setup({ weapon: 'daggers', dummies: [[116, 134]] });
  attack(0.15);
  const plain = lost(s.enemies[0]);
  p = setup({ weapon: 'daggers', dummies: [[116, 134]] });
  s.enemies[0].state = 'windup'; attack(0.15);
  check('daggers: double damage to an exposed enemy', near(plain, 6) && near(lost(s.enemies[0]), 12), [plain, lost(s.enemies[0])]);

  p = setup({ weapon: 'spear', dummies: [...row, [130, 160]] });
  attack(0.25);
  check('spear pierces a line, not the sides', near(lost(s.enemies[0]), 13) && near(lost(s.enemies[1]), 13) && lost(s.enemies[2]) === 0 && lost(s.enemies[3]) === 0, s.enemies.map(lost));

  p = setup({ weapon: 'staff', dummies: [[230, 160]] });
  attack(0.1); step(1.2);
  check('staff bolts turn towards the target', near(lost(s.enemies[0]), 9), lost(s.enemies[0]));

  p = setup({ spells: ['fireball'], dummies: [[200, 134], [235, 134], [330, 134]] });
  cast(0, 0.7);
  const hit = s.enemies.map(lost);
  check('the fireball explodes and sets on fire', hit[0] > 0 && hit[1] > 0 && hit[2] === 0 && s.enemies[0].afflicted, hit);

  p = setup({ spells: ['frost'], dummies: [[140, 134], [440, 60]] });
  cast(0, 0.1);
  const frozen = s.enemies.map((e) => e.exposed); s.enemies[0].hurt(10, 0, 0, false); step(8.1);
  check('Winter Breath freezes the whole room, the frozen take more', frozen[0] && frozen[1] && !s.enemies[0].exposed && near(lost(s.enemies[0]), 30), [frozen, lost(s.enemies[0])]);

  p = setup({ spells: ['frost'], dummies: [[140, 134]] });
  cast(0, 0.5); s.pending.push({ kind: 'skeleton', x: 300, y: 134, t: 0.1, rune: { destroy() {} } }); step(0.2);
  check('frost also catches newcomers', s.enemies.length === 2 && s.enemies[1].exposed, s.enemies.length);

  p = setup({ spells: ['storm'], dummies: [[130, 134], [180, 100], [440, 210]] });
  cast(0, 10);
  const total = s.enemies.reduce((a, e) => a + lost(e), 0), later = total; step(2);
  check('the storm hits the whole room and passes', s.enemies.every((e) => lost(e) > 0) && total > 300 && total < 460 && s.enemies.reduce((a, e) => a + lost(e), 0) === later, s.enemies.map(lost));

  p = setup({ spells: ['ward'], dummies: [[125, 134]] });
  cast(0, 0.1);
  const hp = p.hp, x = s.enemies[0].x;
  p.hurt(2, 125, 127); step(0.2);
  check('Soul Shield stops a hit and throws back', p.hp === hp && lost(s.enemies[0]) > 0 && s.enemies[0].x > x + 10, [p.hp, lost(s.enemies[0]), s.enemies[0].x - x]);
  step(1); p.hurt(2, 125, 127);
  const held = p.hp === hp;
  step(7); p.hurt(2, 125, 127);
  check('the shield holds further hits and wears off', held && p.hp === hp - 2, [held, p.hp]);

  p = setup({ spells: ['blink'], dummies: [[112, 134]] });
  const arenaEnemy = s.enemies[0];
  cast(0, 0.05);
  check('Shadow Step moves the hero and hurts at the starting point', p.x > 200 && p.x < 215 && lost(s.enemies[0]) > 0, [p.x, lost(s.enemies[0])]);
  p = setup({ spells: ['blink'] });
  p.placeAt(445, 134); s.enemies.push(new (Object.getPrototypeOf(arenaEnemy).constructor)(s, 'skeleton', 60, 60)); input.aimX = 900; cast(0, 0.05);
  check('Shadow Step does not go through the wall', p.x < 464 && !s.grid.boxHits(p.x, p.y - 3, 4, 3), p.x);

  p = setup({ spells: ['spirits'], dummies: [[260, 60], [260, 200]] });
  cast(0, 3);
  check('spirits find their targets', s.enemies.reduce((a, e) => a + lost(e), 0) >= 20, s.enemies.map(lost));

  p = setup({ spells: ['frost', 'storm'], dummies: [[130, 134]] });
  cast(0, 0.1); const spent = [...p.spellCharge]; cast(0, 0.1);
  check('a cast uses the charges of one spell only', spent.join() === '0,3' && p.spellCharge[0] === 0, spent);
  const after = [];
  for (let i = 0; i < 4; i++) { s.room.cleared = false; s.clearRoom(); after.push(p.spellCharge[0]); }
  check('every cleared room gives a charge, up to the full set', after.join() === '1,2,3,3', after);
  cast(0, 0.1);
  check('outside a fight a spell does not waste charges', (s.enemies = [], cast(0, 0.3), p.spellCharge[1] === 3), p.spellCharge[1]);
  p = setup({ spells: ['spirits'], dummies: [[130, 134]] }); p.takeUpgrade('focus'); p.takeUpgrade('focus');
  let free = 0;
  for (let i = 0; i < 400; i++) { p.spellCharge[0] = 1; cast(0, 1 / 60); free += p.spellCharge[0]; s.projectiles.forEach((q) => { q.dead = true; }); }
  check('two Focus upgrades: about half of the casts are free', free > 150 && free < 250, free);

  p = setup({ spells: ['storm'], dummies: [[130, 134]] }); cast(0, 0.05); const weak = lost(s.enemies[0]);
  p = setup({ spells: ['storm'], dummies: [[130, 134]] }); p.takeUpgrade('power'); cast(0, 0.05);
  check('Might +25%', near(lost(s.enemies[0]), weak * 1.25), [weak, lost(s.enemies[0])]);
  p = setup({ spells: ['storm'], dummies: [[130, 134]], weapon: 'staff' }); cast(0, 0.05);
  check('staff in hand +40%', near(lost(s.enemies[0]), weak * 1.4), [weak, lost(s.enemies[0])]);

  // Picking up and swapping
  setup({ weapon: 'bow', spells: ['frost', 'storm'] });
  s.waves = []; s.room.cleared = true;
  s.room.pickups = [{ kind: 'spell', id: 'ward', offer: true, x: 100, y: 134 }, { kind: 'spell', id: 'blink', offer: true, x: 200, y: 134 }, { kind: 'weapon', id: 'axe', offer: false, x: 300, y: 134 }];
  s.enterRoom(s.room, null);
  p = s.player; p.placeAt(100, 138); p.spellCharge[1] = 1; step(0.1);
  s.interact();
  check('with both slots full F does not take a spell', p.spells.join() === 'frost,storm', p.spells);
  return out;
});
if (shots) { await page.evaluate(() => window.arena.step(0.1)); await page.screenshot({ path: `${shots}/swap.png` }); }
await releaseArena(page);
await page.keyboard.press('e', { delay: 60 });
await page.waitForTimeout(200);
results.push(...await page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player, spells = s.pickups.filter((k) => k.spot.kind === 'spell').map((k) => k.spot.id);
  const out = [['E swaps the second spell, the old one drops, the other offer disappears', p.spells.join() === 'frost,ward' && spells.join() === 'storm' && p.spellCharge[1] === 2, [p.spells, spells, p.spellCharge]],
    ['a dropped spell remembers its charge', s.pickups.find((k) => k.spot.kind === 'spell')?.spot.charge === 1, '']];
  p.placeAt(300, 138);
  return out;
}));
await page.waitForTimeout(150);
await page.keyboard.press('f', { delay: 60 });
await page.waitForTimeout(200);
results.push(...await page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player;
  return [['a third weapon replaces the held one', p.weapons.join() === 'sword,axe' && p.weapon === 'axe' && s.pickups.some((k) => k.spot.id === 'bow'), [p.weapons, p.weapon]]];
}));
await page.evaluate(() => { const s = window.__game.scene.getScene('game'); s.room.cleared = false; s.waves = [['skeleton', 'skeleton', 'ghoul']]; s.spawnWave(); });
await page.waitForFunction(() => window.__game.scene.getScene('game').enemies.length === 3);
await page.keyboard.press('q', { delay: 60 });
await page.waitForTimeout(100);
results.push(['Q casts a spell', await page.evaluate(() => window.__game.scene.getScene('game').player.spellCharge[0] === 0), '']);
if (shots) {
  await page.screenshot({ path: `${shots}/cooldown.png` });
  await page.keyboard.press('p'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${shots}/pause.png` });
}
await finish(browser, report('Weapons and spells', results, errors));
