// Sprawdza bossów i piętra: ataki, szarżę w kamień, pomocników, moc po walce, schody i koniec wyprawy.
import { installArena, report } from './arena.mjs';
import { finish, openGame } from './open.mjs';

const { browser, page, errors } = await openGame();
await page.mouse.click(960, 800);
await page.waitForFunction(() => window.podziemie.scene.getScene('game').stats?.time > 0.3);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, setup } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  /** Wchodzi na arenę podanego piętra; boss już się obudził i czeka na polecenia. */
  const arena = (floor, options) => {
    const p = setup(options);
    s.floor = floor;
    s.startFloor();
    s.enterRoom(s.dungeon.rooms.find((r) => r.kind === 'final'), 'w');
    p.placeAt(60, 134);
    const b = s.boss;
    b.choose = () => {}; b.roam = () => {};
    b.hurt(500, 0, 0, true);
    step(1.7);
    return [p, b];
  };

  let [p, b] = arena(0);
  check('w czasie wejścia bossa nie da się zranić', b.hp === b.maxHp && b.state === 'move', [b.hp, b.state]);
  check('na arenę prowadzą zamknięte drzwi bossa', s.room.doors && !s.room.cleared && s.dungeon.rooms.filter((r) => r.bossDoor).length === 1);
  b.x = 240; b.y = 134; p.placeAt(270, 134); b.begin('swing', 0.6); step(0.8);
  check('zamach z bliska zabiera serce', p.hp === 8, p.hp);
  [p, b] = arena(0);
  p.placeAt(150, 134); b.x = 240; b.y = 134; b.begin('swing', 0.6); step(0.8);
  check('z daleka zamach nie sięga', p.hp === 10, p.hp);

  const toll = (dodge) => {
    [p, b] = arena(0);
    b.x = 240; b.y = 134; p.placeAt(100, 134); b.begin('toll', 0.3);
    for (let i = 0; i < 120; i++) {
      const ring = s.hazards.active[0];
      if (dodge && ring && 140 - ring.r < 16) Object.assign(input, { mx: 1, dodgePressed: true });
      step(1 / 60); input.mx = 0;
    }
    return p.hp;
  };
  check('krąg dzwonu rani stojącego', toll(false) === 9, p.hp);
  check('unik przenosi przez krąg', toll(true) === 10, p.hp);

  [p, b] = arena(0);
  p.placeAt(60, 134); b.begin('fan', 0.3); step(0.35);
  check('wachlarz to pięć kul, w szale siedem', s.projectiles.length === 5, s.projectiles.length);
  b.hp = b.maxHp * 0.4; s.projectiles.forEach((q) => { q.dead = true; }); step(0.1); b.begin('fan', 0.1); step(0.15);
  check('szał: siedem kul', s.projectiles.length === 7, s.projectiles.length);

  [p, b] = arena(0);
  delete b.choose; b.hp = b.maxHp * 0.6; b.cooldown = 0; step(1.2);
  check('ranny boss woła pomoc', s.pending.length + s.enemies.length > 1, [s.pending.length, s.enemies.length]);
  step(1.5);
  const helpers = s.enemies.length;
  p.hurt = () => false;
  s.boss.hp = 1; s.boss.hurt(5, 0, 0, true); step(0.5);
  check('śmierć bossa zabiera pomocników i otwiera bramę', helpers > 1 && !s.enemies.length && !s.boss && s.room.cleared, [helpers, s.enemies.length]);
  step(3);
  check('po walce czeka wybór jednej z trzech mocy', s.choiceKind === 'boss' && s.choice?.length === 3, [s.choiceKind, s.choice]);
  const boon = s.choice[0]; s.pick(0); step(0.2);
  check('moc trafia do ulepszeń', p.upgrades.get(boon) === 1, boon);
  for (let i = 0; i < 6 && s.choice; i++) { s.pick(0); step(0.6); }
  // Powrót na arenę: schody nadal tam są
  const last = s.room, door = Object.entries(last.doors)[0];
  s.enterRoom(s.dungeon.rooms[door[1]], null); step(0.1);
  if (!s.room.cleared) { s.enemies.forEach((e) => e.destroy()); s.enemies = []; s.pending.forEach((q) => q.rune.destroy()); s.pending = []; s.waves = []; step(0.2); }
  s.enterRoom(last, door[0]); step(0.1);
  check('schody czekają także po powrocie', !!s.stairs);
  const before = s.seenPlans.length; p.hp = 2; p.placeAt(240, 134); step(0.1);
  s.interact(); step(1.3);
  check('schody prowadzą na niższe piętro i leczą', s.floor === 1 && s.room.kind === 'start' && p.hp === 6, [s.floor, p.hp]);
  check('komnaty z wyższych pięter nie wracają', new Set(s.seenPlans).size === s.seenPlans.length && s.seenPlans.length > before, s.seenPlans.length);
  delete p.hurt;

  // Matka ghuli
  [p, b] = arena(1);
  const rock = s.room.props.find((q) => q.kind === 'rock' && q.c > 15 && q.r < 8);
  b.x = rock.c * 16 - 60; b.y = rock.r * 16 + 11; p.placeAt(b.x + 40, 220); b.begin('charge', 0.3);
  b.dir = 0; b.track = () => {}; step(1);
  check('szarża w kamień kruszy go i ogłusza', rock.gone && b.state === 'stun', [rock.gone, b.state]);
  const hp = b.hp; b.hurt(20, 0, 0, false);
  check('ogłuszona dostaje więcej obrażeń', Math.abs(hp - b.hp - 30) < 0.1, hp - b.hp);
  [p, b] = arena(1);
  b.x = 380; p.placeAt(100, 134); b.begin('spit', 0.3); step(1.6);
  check('żółć pod nogami rani i zostawia kałużę', p.hp === 9 && s.hazards.active.length === 3, [p.hp, s.hazards.active.length]);
  step(5.5);
  check('kałuże znikają', s.hazards.active.length === 0);

  // Śpiący
  [p, b] = arena(2);
  b.x = 240; b.y = 134; p.placeAt(60, 200); b.begin('spiral', 0.3); step(1.5);
  check('spirala wypuszcza dużo kul', s.projectiles.length > 12, s.projectiles.length);
  [p, b] = arena(2);
  b.x = 300; p.placeAt(100, 134); b.begin('rift', 0.3); step(1.6);
  check('pęknięcia ranią stojącego', p.hp < 10, p.hp);
  [p, b] = arena(2);
  b.begin('rift', 0.3); input.mx = 1; const start = p.hp; step(2.4); input.mx = 0;
  check('kto biegnie, temu pęknięcia nic nie robią', p.hp === start, p.hp);
  s.boss.hp = 1; s.boss.hurt(5, 0, 0, true); step(3);
  for (let i = 0; i < 8 && s.choice; i++) { s.pick(0); step(0.6); }
  p.placeAt(240, 134); step(0.1); s.interact(); step(0.2);
  check('po Śpiącym schody kończą wyprawę wygraną', s.finished === 'won', s.finished);
  return out;
});
await finish(browser, report('Bossowie i piętra', results, errors));
