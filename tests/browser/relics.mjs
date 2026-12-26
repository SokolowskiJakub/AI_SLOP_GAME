// Sprawdza działanie każdego artefaktu i ulepszenia z osobna. Opcjonalny argument: folder na zrzuty ekranu.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await page.mouse.click(960, 800);
await page.waitForFunction(() => window.podziemie.scene.getScene('game').stats?.time > 0.3);

await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, attack, lost, near } = window.arena;
  const setup = (relics, dummies, weapon) => window.arena.setup({ relics, dummies, weapon });
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);

  let p = setup([], [[120, 134]]);
  attack(0.2);
  check('miecz bazowo zadaje 10', near(lost(s.enemies[0]), 10), lost(s.enemies[0]));

  p = setup(['fang'], [[120, 134, 1]]);
  p.hp = 5; s.stats.kills = 9; attack(0.2);
  check('kieł ghula leczy przy 10. zabitym', p.hp === 6, p.hp);

  p = setup(['ember'], [[122, 134]]);
  p.strike(s.enemies[0], 0, 0, 0, false);
  const calm = s.enemies[0].afflicted;
  p.strike(s.enemies[0], 0, 0, 0, true); step(3);
  check('popiół podpala tylko ciężkim ciosem', !calm && near(lost(s.enemies[0]), 20), lost(s.enemies[0]));

  p = setup(['bile'], [[120, 134]]);
  p.strike(s.enemies[0], 0, 0, 0, false); step(3.5);
  check('żółć zatruwa', near(lost(s.enemies[0]), 12), lost(s.enemies[0]));

  p = setup(['spark'], [[120, 134], [170, 134], [400, 60]]);
  for (let i = 0; i < 5; i++) p.strike(s.enemies[0], 0, 0, 0, false);
  check('iskra razi pobliskiego, nie dalekiego', near(lost(s.enemies[1]), 14) && lost(s.enemies[2]) === 0, s.enemies.map(lost));

  p = setup(['thorns'], [[130, 134]]);
  input.mx = 1; input.dodgePressed = true; step(0.3);
  check('cierniowy płaszcz rani raz na unik', near(lost(s.enemies[0]), 10), lost(s.enemies[0]));

  p = setup(['split'], [], 'bow');
  attack(1.1);
  check('potrójna cięciwa: 3 strzały', s.projectiles.length === 3 && s.projectiles[1].damage < s.projectiles[0].damage, s.projectiles.length);

  p = setup(['guard'], []);
  const first = p.hurt(2, 0, 0), after1 = p.hp; step(1); p.hurt(2, 0, 0);
  check('czaszka blokuje tylko pierwszy cios', first && after1 === 10 && p.hp === 8, p.hp);
  s.enterRoom(s.room, null);
  check('czaszka odnawia się w nowej komnacie', p.shield);

  p = setup(['eye'], [[120, 134], [300, 134]]);
  p.strike(s.enemies[0], 10, 0, 0, false); p.strike(s.enemies[1], 10, 0, 0, false);
  check('oko: premia tylko poza zasięgiem wzroku', near(lost(s.enemies[0]), 10) && near(lost(s.enemies[1]), 13), s.enemies.map(lost));

  p = setup(['urn', 'bile'], [[120, 134, 1], [140, 134], [300, 134]]);
  const [, close, far] = s.enemies;
  p.strike(s.enemies[0], 5, 0, 0, false); step(0.3);
  check('dzban wybucha po zatrutym wrogu', near(lost(close), 16) && lost(far) === 0, [lost(close), lost(far)]);

  p = setup(['urn', 'bile'], [[120, 134, 1], [145, 134, 3], [170, 134, 3]]);
  s.enemies.forEach((e) => e.poison());
  p.strike(s.enemies[0], 5, 0, 0, false); step(1);
  check('wybuchy tworzą łańcuch', s.enemies.length === 0 && s.stats.kills === 3, s.stats.kills);

  p = setup(['vengeance'], [[120, 134]]);
  p.hurt(1, 0, 0); p.strike(s.enemies[0], 10, 0, 0, false);
  const angry = lost(s.enemies[0]); step(4.2); p.strike(s.enemies[0], 10, 0, 0, false);
  check('kamień zemsty działa i wygasa', near(angry, 16) && near(lost(s.enemies[0]), 26), [angry, lost(s.enemies[0])]);

  p = setup(['feather'], [[190, 134]]);
  input.mx = 1; input.dodgePressed = true; step(0.24); input.mx = 0; p.placeAt(170, 134); p.featherT = 1; attack(0.2);
  const one = lost(s.enemies[0]); s.enemies[0].x = p.x + 20; step(0.3); s.enemies[0].x = p.x + 20; s.enemies[0].y = 134; attack(0.2);
  check('pióro podwaja jeden atak', near(one, 20) && near(lost(s.enemies[0]), 30), [one, lost(s.enemies[0])]);
  p = setup(['feather'], []);
  input.mx = 1; input.dodgePressed = true; step(0.3);
  check('pióro ładuje się po uniku', p.featherT > 1);

  const swings = (relics, hp, prep) => { p = setup(relics, []); p.hp = hp; prep?.(p); let n = 0; const slash = s.fx.slash; s.fx.slash = () => n++; attack(6); s.fx.slash = slash; return n; };
  const base = swings([], 2), rage = swings(['breath'], 2), healthy = swings(['breath'], 10);
  check('ostatni oddech przyspiesza tylko przy niskim życiu', rage > base * 1.2 && healthy === base, [base, rage, healthy]);
  const swift = swings([], 10, (q) => { for (let i = 0; i < 3; i++) q.takeUpgrade('swift'); });
  check('lekkie ostrze przyspiesza', swift > base * 1.2, [base, swift]);

  p = setup([], [[120, 134]]);
  p.takeUpgrade('blade'); attack(0.2);
  check('ostrzejsza stal +15%', near(lost(s.enemies[0]), 11.5), lost(s.enemies[0]));
  p = setup([], []);
  p.hp = 9; p.takeUpgrade('vigor');
  check('krzepa: serce więcej', p.maxHp === 12 && p.hp === 11, [p.hp, p.maxHp]);
  const shotsIn = (prep) => { p = setup([], [], 'bow'); prep?.(p); let n = 0; const shoot = s.shoot; s.shoot = () => n++; for (let i = 0; i < 120; i++) { input.attackHeld = p.charge < 1; step(1 / 15); } s.shoot = shoot; return n; };
  const slow = shotsIn(), quick = shotsIn((q) => { q.takeUpgrade('grip'); q.takeUpgrade('grip'); });
  check('pewna ręka: szybszy łuk', quick > slow * 1.3, [slow, quick]);
  p = setup([], [], 'bow'); p.takeUpgrade('tip'); attack(1.1);
  check('stalowe groty +20%', near(s.projectiles[0].damage, 28.8), s.projectiles[0].damage);
  const run = (prep) => { p = setup([], []); prep?.(p); input.mx = 1; step(1); return p.x - 100; };
  const walk = run(), jog = run((q) => q.takeUpgrade('boots'));
  check('miękkie buty +8%', Math.abs(jog / walk - 1.08) < 0.02, [walk, jog]);
  const wait = (prep) => { p = setup([], []); prep?.(p); input.dodgePressed = true; step(0.02); return p.dodgeCooldown; };
  check('krótszy płaszcz', wait((q) => q.takeUpgrade('cape')) < wait() - 0.15);
  p = setup([], []); p.takeUpgrade('lantern'); step(0.05);
  check('jaśniejsza lampa', near(p.visionRadius, 88 * 1.18), p.visionRadius);

  // Pełna droga: zabicie, dusze, awans po oczyszczeniu komnaty, artefakt ze skarbu
  p = setup([], [[130, 134, 1]]);
  s.room.reward = 'artifact'; p.xp = 11;
  p.strike(s.enemies[0], 5, 0, 0, false);
  step(3);
  check('awans czeka na wybór i zatrzymuje świat', p.level === 2 && s.choice?.length === 3, [p.level, s.choice]);
  const t0 = s.stats.time; step(0.5);
  check('świat stoi podczas wyboru', s.stats.time === t0);
  return out;
});
await releaseArena(page);
await page.waitForTimeout(700);
if (shots) await page.screenshot({ path: `${shots}/levelup.png` });
await page.keyboard.press('2', { delay: 60 });
await page.waitForTimeout(500);
results.push(...await page.evaluate(() => {
  const s = window.podziemie.scene.getScene('game'), p = s.player;
  return [
    ['klawisz 2 wybiera kartę i nie zmienia broni', p.upgrades.size === 1 && !s.choice && p.weapon === 'sword', p.weapon],
    ['skarb: dwa artefakty do wyboru', s.pickups.filter((k) => k.spot.kind === 'artifact').length === 2, ''],
  ];
}));
if (shots) await page.screenshot({ path: `${shots}/treasure.png` });
results.push(...await page.evaluate(async () => {
  const s = window.podziemie.scene.getScene('game'), p = s.player, k = s.pickups.find((q) => q.spot.kind === 'artifact');
  p.placeAt(k.spot.x, k.spot.y + 5);
  await new Promise((r) => setTimeout(r, 300));
  return [['artefakt sam się nie podnosi', p.artifacts.size === 0, p.artifacts.size]];
}));
await page.keyboard.press('f', { delay: 60 });
await page.waitForTimeout(200);
results.push(...await page.evaluate(() => {
  const s = window.podziemie.scene.getScene('game'), p = s.player;
  return [['F bierze jeden, a drugi znika', p.artifacts.size === 1 && !s.pickups.some((q) => q.spot.kind === 'artifact') && !s.room.pickups.some((q) => q.kind === 'artifact'), p.artifacts.size]];
}));
await page.evaluate(() => { const p = window.podziemie.scene.getScene('game').player; ['fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath'].forEach((a) => p.takeArtifact(a)); });
if (shots) await page.screenshot({ path: `${shots}/relics.png` });
await page.keyboard.press('p');
await page.waitForTimeout(200);
if (shots) await page.screenshot({ path: `${shots}/pause2.png` });

await finish(browser, report('Artefakty i ulepszenia', results, errors));
