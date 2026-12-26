// Sprawdza działanie każdego artefaktu i ulepszenia z osobna. Opcjonalny argument: folder na zrzuty ekranu.
import { finish, openGame } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await page.mouse.click(960, 800);
await page.waitForFunction(() => window.podziemie.scene.getScene('game').stats?.time > 0.3);

const results = await page.evaluate(() => {
  const game = window.podziemie, s = game.scene.getScene('game');
  game.loop.stop();
  let now = performance.now();
  const input = { mx: 0, my: 0, aimX: 400, aimY: 125, attackPressed: false, attackHeld: false, dodgePressed: false };
  s.readInput = () => { const i = { ...input }; input.dodgePressed = false; return i; };
  const step = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { now += 1000 / 60; game.headlessStep(now, 1000 / 60); } };
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  let Enemy;

  /** Czysta sytuacja: komnata z drugim progiem walki, bohater po lewej, manekiny o dużym życiu. */
  const setup = (relics, dummies, weapon = 'sword') => {
    Object.assign(input, { mx: 0, my: 0, aimX: 400, aimY: 127, attackHeld: false, dodgePressed: false });
    game.scene.stop('game');
    game.scene.start('game', { seed: 5 });
    step(0.1);
    const p = s.player, room = s.dungeon.rooms.find((r) => r.kind === 'fight' && r.depth === 1);
    room.obstacles = []; room.waves = [['skeleton']]; room.treasure = false;
    s.enterRoom(room, null);
    step(1.3);
    Enemy = s.enemies[0].constructor;
    s.enemies.forEach((e) => e.destroy());
    s.enemies = [];
    p.placeAt(100, 134);
    p.give('bow');
    p.select(weapon);
    relics.forEach((r) => p.takeArtifact(r));
    for (const [x, y, hp = 1000] of dummies) {
      const e = new Enemy(s, 'skeleton', x, y);
      e.hp = hp;
      e.skeleton = () => {};
      s.enemies.push(e);
    }
    return p;
  };
  const attack = (sec) => { input.attackHeld = true; step(sec); input.attackHeld = false; step(0.05); };
  const lost = (e) => 1000 - e.hp;
  const near = (a, b) => Math.abs(a - b) < 0.6;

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
  s.room.treasure = true; p.xp = 9;
  p.strike(s.enemies[0], 5, 0, 0, false);
  step(3);
  check('awans czeka na wybór i zatrzymuje świat', p.level === 2 && s.choice?.length === 3, [p.level, s.choice]);
  const t0 = s.stats.time; step(0.5);
  check('świat stoi podczas wyboru', s.stats.time === t0);
  return out;
});
await page.evaluate(() => { const g = window.podziemie; g.loop.start(g.loop.callback); });
await page.waitForTimeout(700);
if (shots) await page.screenshot({ path: `${shots}/levelup.png` });
await page.keyboard.press('2', { delay: 60 });
await page.waitForTimeout(500);
results.push(...await page.evaluate(() => {
  const s = window.podziemie.scene.getScene('game'), p = s.player;
  return [
    ['klawisz 2 wybiera kartę i nie zmienia broni', p.upgrades.size === 1 && !s.choice && p.weapon === 'sword', p.weapon],
    ['skarb: dwa artefakty do wyboru', s.pickups.filter((k) => k.kind === 'artifact').length === 2, ''],
  ];
}));
if (shots) await page.screenshot({ path: `${shots}/treasure.png` });
results.push(...await page.evaluate(async () => {
  const s = window.podziemie.scene.getScene('game'), p = s.player, k = s.pickups.find((q) => q.kind === 'artifact');
  p.placeAt(k.x, k.y + 5);
  await new Promise((r) => setTimeout(r, 300));
  return [['wzięcie jednego usuwa drugi', p.artifacts.size === 1 && !s.pickups.some((q) => q.kind === 'artifact') && !s.room.pickups.some((q) => q.kind === 'artifact'), p.artifacts.size]];
}));
await page.evaluate(() => { const p = window.podziemie.scene.getScene('game').player; ['fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath'].forEach((a) => p.takeArtifact(a)); });
if (shots) await page.screenshot({ path: `${shots}/relics.png` });
await page.keyboard.press('p');
await page.waitForTimeout(200);
if (shots) await page.screenshot({ path: `${shots}/pause2.png` });

const bad = results.filter(([, ok]) => !ok);
for (const [name, , info] of bad) console.log('ŹLE:', name, JSON.stringify(info));
if (errors.length) console.log('błędy:', errors.slice(0, 3));
console.log(`Artefakty i ulepszenia: ${results.length - bad.length} / ${results.length}`);
await finish(browser, bad.length || errors.length ? 1 : 0);
