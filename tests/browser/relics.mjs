// Checks every artifact and upgrade separately. Optional argument: folder for screenshots.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await startRun(page);

await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, attack, lost, near } = window.arena;
  const setup = (relics, dummies, weapon) => window.arena.setup({ relics, dummies, weapon });
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);

  let p = setup([], [[120, 134]]);
  attack(0.2);
  check('the sword deals 10 at base', near(lost(s.enemies[0]), 10), lost(s.enemies[0]));

  p = setup(['fang'], [[120, 134, 1]]);
  p.hp = 5; s.stats.kills = 9; attack(0.2);
  check('Ghoul Fang heals on the 10th kill', p.hp === 6, p.hp);

  p = setup(['ember'], [[122, 134]]);
  p.strike(s.enemies[0], 0, 0, 0, false);
  const calm = s.enemies[0].afflicted;
  p.strike(s.enemies[0], 0, 0, 0, true); step(3);
  check('Lamp Ash ignites only on heavy hits', !calm && near(lost(s.enemies[0]), 20), lost(s.enemies[0]));

  p = setup(['bile'], [[120, 134]]);
  p.strike(s.enemies[0], 0, 0, 0, false); step(3.5);
  check('Bile Vial poisons', near(lost(s.enemies[0]), 12), lost(s.enemies[0]));

  p = setup(['spark'], [[120, 134], [170, 134], [400, 60]]);
  for (let i = 0; i < 5; i++) p.strike(s.enemies[0], 0, 0, 0, false);
  check('the spark strikes a nearby enemy, not a distant one', near(lost(s.enemies[1]), 14) && lost(s.enemies[2]) === 0, s.enemies.map(lost));

  p = setup(['thorns'], [[130, 134]]);
  input.mx = 1; input.dodgePressed = true; step(0.3);
  check('Thorn Cloak hurts once per dodge', near(lost(s.enemies[0]), 10), lost(s.enemies[0]));

  p = setup(['split'], [], 'bow');
  attack(1.1);
  check('Triple String: 3 arrows', s.projectiles.length === 3 && s.projectiles[1].damage < s.projectiles[0].damage, s.projectiles.length);

  p = setup(['guard'], []);
  const first = p.hurt(2, 0, 0), after1 = p.hp; step(1); p.hurt(2, 0, 0);
  check('the skull blocks only the first hit', first && after1 === 10 && p.hp === 8, p.hp);
  s.enterRoom(s.room, null);
  check('the skull recharges in a new room', p.shield);

  p = setup(['eye'], [[120, 134], [300, 134]]);
  p.strike(s.enemies[0], 10, 0, 0, false); p.strike(s.enemies[1], 10, 0, 0, false);
  check('eye: bonus only beyond sight range', near(lost(s.enemies[0]), 10) && near(lost(s.enemies[1]), 13), s.enemies.map(lost));

  p = setup(['urn', 'bile'], [[120, 134, 1], [140, 134], [300, 134]]);
  const [, close, far] = s.enemies;
  p.strike(s.enemies[0], 5, 0, 0, false); step(0.3);
  check('the urn explodes after a poisoned enemy', near(lost(close), 16) && lost(far) === 0, [lost(close), lost(far)]);

  p = setup(['urn', 'bile'], [[120, 134, 1], [145, 134, 3], [170, 134, 3]]);
  s.enemies.forEach((e) => e.poison());
  p.strike(s.enemies[0], 5, 0, 0, false); step(1);
  check('explosions chain', s.enemies.length === 0 && s.stats.kills === 3, s.stats.kills);

  p = setup(['vengeance'], [[120, 134]]);
  p.hurt(1, 0, 0); p.strike(s.enemies[0], 10, 0, 0, false);
  const angry = lost(s.enemies[0]); step(4.2); p.strike(s.enemies[0], 10, 0, 0, false);
  check('Vengeance Stone works and wears off', near(angry, 16) && near(lost(s.enemies[0]), 26), [angry, lost(s.enemies[0])]);

  p = setup(['feather'], [[190, 134]]);
  input.mx = 1; input.dodgePressed = true; step(0.24); input.mx = 0; p.placeAt(170, 134); p.featherT = 1; attack(0.2);
  const one = lost(s.enemies[0]); s.enemies[0].x = p.x + 20; step(0.3); s.enemies[0].x = p.x + 20; s.enemies[0].y = 134; attack(0.2);
  check('the feather doubles one attack', near(one, 20) && near(lost(s.enemies[0]), 30), [one, lost(s.enemies[0])]);
  p = setup(['feather'], []);
  input.mx = 1; input.dodgePressed = true; step(0.3);
  check('the feather charges after a dodge', p.featherT > 1);

  const swings = (relics, hp, prep) => { p = setup(relics, []); p.hp = hp; prep?.(p); let n = 0; const slash = s.fx.slash; s.fx.slash = () => n++; attack(6); s.fx.slash = slash; return n; };
  const base = swings([], 2), rage = swings(['breath'], 2), healthy = swings(['breath'], 10);
  check('Last Breath speeds up only at low health', rage > base * 1.2 && healthy === base, [base, rage, healthy]);
  const swift = swings([], 10, (q) => { for (let i = 0; i < 3; i++) q.takeUpgrade('swift'); });
  check('Light Blade speeds up attacks', swift > base * 1.2, [base, swift]);

  p = setup([], [[120, 134]]);
  p.takeUpgrade('blade'); attack(0.2);
  check('Strong Arm +15%', near(lost(s.enemies[0]), 11.5), lost(s.enemies[0]));
  p = setup([], []);
  p.hp = 9; p.takeUpgrade('vigor');
  check('Vigor: one more heart', p.maxHp === 12 && p.hp === 11, [p.hp, p.maxHp]);
  const shotsIn = (prep) => { p = setup([], [], 'bow'); prep?.(p); let n = 0; const shoot = s.shoot; s.shoot = () => n++; for (let i = 0; i < 360; i++) { input.attackHeld = p.charge < 1; step(1 / 15); } s.shoot = shoot; return n; };
  const slow = shotsIn(), quick = shotsIn((q) => { q.takeUpgrade('grip'); q.takeUpgrade('grip'); });
  check('Steady Hand: faster bow', quick > slow * 1.25, [slow, quick]);
  p = setup([], [], 'bow'); p.takeUpgrade('tip'); attack(1.1);
  check('Keen Aim +18%', near(s.projectiles[0].damage, 34 * 1.18), s.projectiles[0].damage);
  const run = (prep) => { p = setup([], []); prep?.(p); input.mx = 1; step(1); return p.x - 100; };
  const walk = run(), jog = run((q) => q.takeUpgrade('boots'));
  check('Soft Boots +8%', Math.abs(jog / walk - 1.08) < 0.02, [walk, jog]);
  const wait = (prep) => { p = setup([], []); prep?.(p); input.dodgePressed = true; step(0.02); return p.dodgeCooldown; };
  check('shorter cloak', wait((q) => q.takeUpgrade('cape')) < wait() - 0.15);
  p = setup([], []); p.takeUpgrade('lantern'); step(0.05);
  check('brighter lamp', near(p.visionRadius, 70 * 1.25), p.visionRadius);

  // Statistics on the screen: what changed and whether it is for the better
  const hud = window.__game.scene.getScene('hud');
  const row = (id, dt = 16) => { hud.update(0, dt); const r = hud.stats.rows.find((q) => q.id === id); return `${r.value.text} ${r.change.text} ${r.value.style.color}`; };
  const GREEN = '#7ee06a', RED = '#ff6b5e', PLAIN = '#efe6d2';
  p = setup(); const usual = row('damage');
  p.takeUpgrade('blade'); const once = row('damage'); p.takeUpgrade('blade'); const twice = row('damage');
  hud.stats.update(10); const later = row('damage');
  check('a better statistic shows in green by how much, then calms down', [usual, once, twice, later].join('|') === `100%  ${PLAIN}|115% +15% ${GREEN}|130% +30% ${GREEN}|130%  ${PLAIN}`, [usual, once, twice, later]);
  p.takeUpgrade('cape'); const dodge = row('dodge');
  check('a shorter wait is better too', dodge === `1 s -0.2 s ${GREEN}`, dodge);
  p.takeArtifact('breath'); p.hp = 1; row('attackSpeed'); hud.stats.update(10); p.hp = p.maxHp; const lost2 = row('attackSpeed');
  check('a worse statistic shows in red', lost2.endsWith(RED) && lost2.includes(' -'), lost2);

  // The full path: a kill, souls, a level-up after clearing the room, an artifact from the treasure
  p = setup([], [[130, 134, 1]]);
  s.room.reward = 'artifact'; p.xp = 11;
  p.strike(s.enemies[0], 5, 0, 0, false);
  step(3);
  check('a level-up waits for a choice and stops the world', p.level === 2 && s.choice?.length === 3, [p.level, s.choice]);
  const t0 = s.stats.time; step(0.5);
  check('the world stands still during the choice', s.stats.time === t0);
  return out;
});
await releaseArena(page);
await page.waitForTimeout(700);
if (shots) await page.screenshot({ path: `${shots}/levelup.png` });
await page.keyboard.press('2', { delay: 60 });
await page.waitForTimeout(500);
results.push(...await page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player;
  return [
    ['the 2 key picks a card', p.upgrades.size === 1 && !s.choice, [...p.upgrades]],
    ['skarb: dwa artefakty do wyboru', s.pickups.filter((k) => k.spot.kind === 'artifact').length === 2, ''],
  ];
}));
if (shots) await page.screenshot({ path: `${shots}/treasure.png` });
results.push(...await page.evaluate(async () => {
  const s = window.__game.scene.getScene('game'), p = s.player, k = s.pickups.find((q) => q.spot.kind === 'artifact');
  p.placeAt(k.spot.x, k.spot.y + 5);
  await new Promise((r) => setTimeout(r, 300));
  return [['an artifact is not picked up on its own', p.artifacts.size === 0, p.artifacts.size]];
}));
await page.keyboard.press('f', { delay: 60 });
await page.waitForTimeout(200);
results.push(...await page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player;
  return [['F bierze jeden, a drugi znika', p.artifacts.size === 1 && !s.pickups.some((q) => q.spot.kind === 'artifact') && !s.room.pickups.some((q) => q.kind === 'artifact'), p.artifacts.size]];
}));
await page.evaluate(() => { const p = window.__game.scene.getScene('game').player; ['fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath'].forEach((a) => p.takeArtifact(a)); });
if (shots) await page.screenshot({ path: `${shots}/relics.png` });
await page.keyboard.press('p');
await page.waitForTimeout(200);
if (shots) await page.screenshot({ path: `${shots}/pause2.png` });

await finish(browser, report('Artifacts and upgrades', results, errors));
