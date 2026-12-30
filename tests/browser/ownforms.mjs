// Checks the transformations that belong to one weapon each: what they do, what they cost, and how they get on with the other ones.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, game, input, step, attack, lost, near } = window.arena;
  const setup = (weapon, forms, dummies = [], relics = []) => { const p = window.arena.setup({ dummies, weapon, relics }); p.mods.luck = -9; forms.forEach((f) => p.transform(f)); return p; };
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const losses = () => s.enemies.map((e) => Math.round(lost(e) * 10) / 10);
  const dodge = (sec = 0.3, mx = 1, my = 0) => { Object.assign(input, { mx, my, dodgePressed: true }); step(sec); input.mx = input.my = 0; };
  const orb = (more = {}) => { s.shots.add({ x: 126, y: 127, vx: -120, vy: 0, fromPlayer: false, damage: 1, pierce: false, knockback: 0, by: 'cultist', ...more }); return s.shots.list[s.shots.list.length - 1]; };
  const FAR = [400, 60];
  let p;

  // --- Sword: Riposte
  p = setup('sword', ['riposte'], [[150, 180], [200, 80, 1000, 'cultist']]); let shot = orb(); attack(0.1); step(0.9);
  check('Riposte: a shot that was cut flies back at the one who fired it', shot.fromPlayer && losses().join() === '0,30', losses());
  p = setup('sword', [], [[200, 80, 1000, 'cultist']]); shot = orb(); attack(0.1); step(0.9);
  check('without it the shot is only destroyed', shot.dead && losses()[0] === 0, losses());
  p = setup('sword', ['riposte'], [FAR]); p.kx = 0; input.attackHeld = true; step(0.05); input.attackHeld = false;
  const held = p.hurt(2, 130, 127, 'skeleton'), safe = p.hp; p.invulnerable = 0; p.guardT = 0.2; const back = p.hurt(2, 70, 127, 'skeleton');
  check('Riposte: a cut wards off a blow from the front, but not from behind', held && safe === 10 && back && p.hp === 8, [held, safe, p.hp]);
  p = setup('sword', ['riposte'], [FAR]); input.attackHeld = true; step(0.05); input.attackHeld = false; p.hurt(2, 130, 127, 'spikes'); const pricked = p.hp;
  p = setup('sword', ['riposte'], [FAR]); input.attackHeld = true; step(0.05); input.attackHeld = false; p.hurt(2, 130, 127, 'metal'); const burned = p.hp;
  p = setup('sword', ['riposte'], [FAR]); attack(0.05); step(0.3); p.hurt(2, 130, 127, 'skeleton');
  check('Riposte: no blade stops spikes or molten metal, and a late one stops nothing', pricked === 8 && burned === 8 && p.hp === 8, [pricked, burned, p.hp]);

  // --- Axe: Thrown Axe
  p = setup('axe', ['thrownAxe'], [[125, 134], FAR]); attack(0.05); step(0.4); const swung = losses()[0];
  p = setup('axe', ['thrownAxe'], [[125, 134], FAR]); input.attackHeld = true; for (let i = 0; i < 90; i++) { s.enemies[0].moveTo(125, 134); step(1 / 60); } input.attackHeld = false; const again = losses()[0];
  check('Thrown Axe: next to an enemy it still swings, also with the attack held', swung === 26 && again === 52 && !p.arm.away, [swung, again]);
  p = setup('axe', ['thrownAxe'], [[230, 134], [260, 134]]); attack(0.4); const flying = p.arm.away; step(0.6);
  check('Thrown Axe: held and let go it flies, hits twice as hard and stays there', flying && losses().join() === '52,0' && p.arm.lying && Math.abs(p.arm.lying.x - 230) < 20, [losses(), p.arm.lying]);
  attack(1); check('without the axe there is nothing to throw', losses().join() === '52,0', losses());
  s.enemies[0].moveTo(118, 134); step(0.1); const x0 = s.enemies[0].x, before = lost(s.enemies[0]); attack(0.05); step(0.3);
  check('Thrown Axe: empty-handed the hero kicks, weakly but far', near(lost(s.enemies[0]) - before, 8) && s.enemies[0].x - x0 > 25, [lost(s.enemies[0]) - before, s.enemies[0].x - x0]);
  p.attackCooldown = 1; p.x = p.arm.lying.x; p.y = p.arm.lying.y; step(0.05);
  check('Thrown Axe: walking over it takes it back, ready at once', !p.arm.away && p.attackReady === 1, [p.arm.away, p.attackReady]);
  p = setup('axe', ['thrownAxe'], [FAR]); input.attackHeld = true; step(0.4); dodge(0.02); const cancelled = p.raiseT < 0.05; input.attackHeld = false; step(0.3);
  check('Thrown Axe: a dodge lowers a raised axe', cancelled && !p.arm.away, [cancelled, p.arm.away]);
  p = setup('axe', ['thrownAxe'], [FAR]); attack(0.2); step(0.3); check('Thrown Axe: let go too soon it only swings', !p.arm.away && p.cooldownFull > 1, p.cooldownFull);
  attack(0); step(1); attack(0.4); step(0.8); const gone = p.arm.away; s.enterRoom(s.room, null); step(0.1);
  check('Thrown Axe: it never stays behind in another room', gone && !p.arm.away, gone);
  p = setup('axe', ['thrownAxe', 'whirl', 'shockwave'], [[200, 134], [200, 160], [330, 134]]); attack(0.4); step(1.6);
  check('Thrown Axe with Whirl and Shockwave: it hurts everyone where it lands, and a wave goes on', losses()[0] >= 52 && near(losses()[1], 39) && near(losses()[2], 15.6), losses());
  p = setup('axe', ['thrownAxe', 'afterimage'], [[230, 134]]); attack(0.4); step(1.4);
  check('Thrown Axe with Echo: the ghost throws too, and only one axe is left on the floor', near(losses()[0], 78) && p.arm.flights.length === 1, [losses(), p.arm.flights.length]);
  p = setup('axe', ['thrownAxe']); s.room.pits = [[12, 7], [12, 8], [12, 9], [11, 7], [11, 8], [11, 9], [13, 7], [13, 8], [13, 9]]; for (const [c, r] of s.room.pits) s.grid.dig(c, r); p.arm.throw(p, 1); p.arm.flights[0].left = 100; step(0.6);
  check('Thrown Axe: it never lies where nobody can walk', p.arm.lying && s.canStand(p.arm.lying.x, p.arm.lying.y), p.arm.lying);

  // --- Daggers: Pistol
  p = setup('daggers', ['pistol'], [[250, 134]]); attack(0.35); step(0.2); const two = losses()[0]; attack(0.1); step(0.6);
  check('Pistol: fires after the third cut only, and its ball poisons', two === 0 && losses()[0] >= 8 && s.enemies[0].poisonT > 0, [two, losses()]);
  p = setup('daggers', ['pistol', 'afterimage'], [[250, 134], [280, 134]]); s.enemies.forEach((e) => { e.poison = () => {}; }); attack(0.75); step(0.9);
  check('Pistol with Echo: the ghost fires at half the strength, and a ball stops at the first enemy', near(losses()[0], 12) && losses()[1] === 0, losses());

  // --- Spear: Pole Vault
  p = setup('spear', ['vault'], [[170, 134], [160, 160], FAR]); dodge(0.12); const high = p.sprite.y < p.y - 8, wait = p.dodgeFull; step(0.3);
  check('Pole Vault: the dodge is a leap that ends with a blow at everyone around', high && losses().join() === '19,19,0', [high, losses()]);
  check('Pole Vault: the next one takes longer', near((wait - 0.22) * 100, 168), wait);
  const pits = (forms, cols, x = 100) => { p = setup('spear', forms, [FAR]); s.room.pits = []; for (const c of cols) for (let r = 1; r < 15; r++) { s.room.pits.push([c, r]); s.grid.dig(c, r); } p.placeAt(x, 134); dodge(0.5); return p.x; };
  const stopped = pits([], [8, 9]), over = pits(['vault'], [8, 9]), wide = pits(['vault'], [8, 9, 10, 11, 12, 13]);
  check('Pole Vault: it crosses a pit with something behind it, and never ends in one', stopped < 130 && over > 158 && wide < 130 && s.canStand(p.x, p.y), [stopped, over, wide]);
  const longer = pits(['vault'], [8, 9, 10], 112); check('Pole Vault: over a wider pit the leap is a little longer', longer > 179 && s.canStand(p.x, p.y), longer);
  p = setup('spear', ['vault', 'voidStep'], [[145, 134]]); dodge(0.05); step(0.2); check('Pole Vault with Void Step: the blow follows the jump at once', losses()[0] === 19, losses());
  p = setup('spear', ['vault', 'giantEdge'], [[170 + 38, 134]]); dodge(0.5); check("Pole Vault with Giant's Edge reaches further", near(losses()[0], 22.8), losses());

  // --- Bow: Quiver
  p = setup('bow', ['quiver'], [FAR]); const dry = []; for (let i = 0; i < 7; i++) { attack(0.1); step(0.6); dry.push(p.arm.left); }
  check('Quiver: five arrows and no more', dry.join() === '4,3,2,1,0,0,0' && p.arm.arrows.length === 5 && p.attackReady === 0 && !p.charging, [dry, p.arm.arrows.length]);
  dodge(0.1, 0, 1); step(1.2); check('Quiver: a dodge calls all of them back', p.arm.left === 5 && !p.arm.arrows.length, [p.arm.left, p.arm.arrows.length]);
  p = setup('bow', ['quiver'], [[250, 134]]); attack(1.1); step(1.2); const first = losses()[0]; dodge(0.05, -1); step(0.8);
  check('Quiver: on the way back an arrow deals half of its damage', near(first, 26) && near(losses()[0], 39), [first, losses()]);
  p = setup('bow', ['quiver', 'fan'], [FAR], ['split']); attack(1.1); const shots = s.shots.list.length; step(1); check('Quiver with Fan and Triple String: one arrow of the quiver for all of them', shots === 7 && p.arm.left === 4 && p.arm.arrows.length === 1, [shots, p.arm.left, p.arm.arrows.length]);
  p = setup('bow', ['quiver'], [FAR]); attack(0.1); step(0.6); s.enemies.forEach((e) => e.destroy()); s.enemies = []; s.room.cleared = true; step(3);
  check('Quiver: after a fight they come back on their own', p.arm.left === 5, p.arm.left);
  p = setup('bow', ['quiver'], [FAR]); attack(0.1); step(0.6); s.enterRoom(s.room, null); step(0.1); check('Quiver: it is full again in the next room', p.arm.left === 5 && !p.arm.arrows.length, p.arm.left);

  // --- Crossbow: Small Cannon
  const fire = (forms, dummies, relics, sec = 1.4) => { p = setup('crossbow', ['cannon', ...forms], dummies, relics); attack(0.05); step(sec); return losses(); };
  let blast = fire([], [[220, 134], [235, 160], [220, 200]]); check('Small Cannon: a bomb for everyone around, as strong as one from the belt', blast.join() === '45,45,0' && p.hp === 10, [blast, p.hp]);
  fire([], [[125, 134]]); const burnt = p.hp; blast = fire([], [[125, 134]], ['belt']); const belted = [p.hp, blast[0]];
  check("Small Cannon: a close blast hurts the hero; the Sapper's Belt works on it as well", burnt === 8 && belted[0] === 10 && near(belted[1], 67.5), [burnt, belted]);
  blast = fire(['blastTips'], [[220, 134], [220, 192]]); check('Small Cannon with Blast Tips: a bigger blast instead of another one', blast.join() === '45,45', blast);
  p = setup('crossbow', ['cannon', 'fan'], [FAR]); attack(0.05); const balls = s.shots.list.map((q) => [Math.round(q.damage), q.shell]); check('Small Cannon with Fan: five small ones', balls.length === 5 && balls.every(([d, r]) => d === 18 && near(r * 100, 70)), balls);
  p = setup('crossbow', ['cannon', 'ricochet'], [FAR, [240, 60]]); input.aimX = 140; input.aimY = 40; attack(0.05); const ball = s.shots.list[0]; step(0.9);
  check('Small Cannon with Ricochet: a ball bounces off walls and still explodes on an enemy', ball.bounces < 2 || ball.dead, [ball.bounces, ball.dead]);
  p = setup('crossbow', ['cannon'], []); s.room.props = [{ kind: 'strongbox', c: 12, r: 8 }]; s.props.build(s.room.props); s.room.cleared = true; attack(0.05); step(1);
  check('Small Cannon: it does not open iron chests', s.room.props.some((q) => q.kind === 'strongbox'), s.room.props);

  // --- Chakram: Yin and Yang
  p = setup('chakram', ['yinYang'], [[150, 134]]); attack(0.05); const one = [p.arm.holds(0), p.arm.holds(1), p.attackReady]; attack(0.3); const none = [p.arm.away, p.arm.discs.length]; step(1.6);
  check('Yin and Yang: two discs, one right after the other', one[0] === false && one[1] === true && none.join() === 'true,2' && near(losses()[0], 28) && !p.arm.discs.length, [one, none, losses()]);
  const boosted = (danced, forms = []) => { p = setup('chakram', ['yinYang', ...forms], [[140, 100]]); attack(0.05); for (let i = 0; i < 90 && !(p.arm.discs[0].state === 'back' && Math.hypot(p.arm.discs[0].x - p.x, p.arm.discs[0].y - p.cy) < 34); i++) step(1 / 60); if (danced) dodge(0.3, -1); else step(0.3); const { boosted: b } = p.arm; return [...b]; };
  const plain = boosted(false), danced = boosted(true), blinked = boosted(true, ['voidStep']);
  check('Yin and Yang: only a disc caught during a dodge becomes stronger', !plain[0] && danced[0] && !danced[1] && blinked[0], [plain, danced, blinked]);
  s.enemies[0].moveTo(p.x + 50, p.y); const was = lost(s.enemies[0]); attack(0.05); step(0.3); check('Yin and Yang: its next flight is half as strong again', near(lost(s.enemies[0]) - was, 10.5), lost(s.enemies[0]) - was);
  check('Yin and Yang: ... and only the next one', !p.arm.boosted[0], p.arm.boosted);

  // --- Staff: Ray
  p = setup('staff', ['ray'], [[180, 134], [230, 134], [300, 134]]); attack(3); const sum = losses();
  check('Ray: burns everyone on its way and not further', near(sum[0] / 60, 1) && sum[0] === sum[1] && sum[2] === 0, sum);
  p = setup('staff', ['ray'], [[180, 134]], ['gauntlet']); attack(2); const burns = Math.round(lost(s.enemies[0]) / 7.5); check('Ray: only every second burn counts as a hit', burns >= 5 && p.fistCount === Math.floor(burns / 2), [p.fistCount, burns]);
  p = setup('staff', ['ray'], [[100, 60]]); input.attackHeld = true; step(0.2); input.aimX = 100; input.aimY = 40; step(0.4); const slowly = lost(s.enemies[0]); step(0.8); input.attackHeld = false;
  check('Ray: it turns slowly', slowly === 0 && lost(s.enemies[0]) > 0, [slowly, lost(s.enemies[0])]);
  p = setup('staff', ['ray'], []); input.mx = -1; step(0.5); const walk = p.vx; input.attackHeld = true; step(0.5); const slowed = p.vx; input.attackHeld = false; input.mx = 0; step(0.1);
  check('Ray: the hero walks slower, and it goes out when let go', near((slowed / walk) * 100, 75) && !p.arm.burning, [walk, slowed]);
  p = setup('staff', ['ray', 'ricochet'], []); input.aimX = 100; input.aimY = 0; p.placeAt(240, 60); input.aimX = 240; attack(0.2); step(0); p.arm.hold(); step(1 / 60); const bends = p.arm.lines[0].points.length;
  check('Ray with Ricochet: it bounces off the walls', bends >= 3, bends);
  p = setup('staff', ['ray', 'fan'], [[160, 134]]); attack(0.6); const fan = p.arm.pieces.length; check('Ray with Fan: five of them', near(lost(s.enemies[0]) % 3, 0) && fan >= 5, [lost(s.enemies[0]), fan]);
  p = setup('staff', ['ray', 'blastTips'], [[245, 134], [255, 150]]); attack(2); check('Ray with Blast Tips: its end explodes now and then', losses()[1] > 10, losses());
  p = setup('staff', ['ray', 'afterimage'], [[180, 134]]); attack(1.5); step(0.6); const echoed = lost(s.enemies[0]); p = setup('staff', ['ray'], [[180, 134]]); p.burden.pace = 0.9; attack(1.5); step(0.6);
  check('Ray with Echo: ghosts add a half', near(echoed / lost(s.enemies[0]), 1.5), [echoed, lost(s.enemies[0])]);
  p = setup('staff', ['ray'], [[200, 134]]); s.room.props = [{ kind: 'pillar', c: 9, r: 7 }, { kind: 'pillar', c: 9, r: 8 }]; s.props.build(s.room.props); step(0.2); attack(1); check('Ray: a pillar stops it', lost(s.enemies[0]) === 0, losses());

  // --- Tome: Three Inks
  p = setup('tome', ['inks'], [FAR]); for (const x of [180, 230, 280, 330]) { input.aimX = Math.min(x, 215); input.aimY = 60 + x / 4; attack(0.05); step(1); }
  const kinds = p.arm.runes.map((r) => r.ink); check('Three Inks: fire, ice, pull, and fire again', kinds.join() === '0,1,2,0', kinds);
  const ink = (n, dummies, relics = []) => { p = setup('tome', ['inks'], dummies, relics); p.arm.written = n; input.aimX = 200; input.aimY = 127; attack(0.05); step(0.5); s.enemies[0].moveTo(203, 134); step(0.1); return s.enemies; };
  let foes = ink(0, [FAR]); check('Three Inks: the first one burns', foes[0].burnT > 0 && near(lost(foes[0]), 17), [foes[0].burnT, losses()]);
  foes = ink(1, [FAR]); const iced = foes[0].frozenT; step(1); check('Three Inks: the second one freezes for a moment', iced > 0.55 && iced <= 0.7 && !foes[0].frozen, iced);
  foes = ink(2, [FAR, [240, 134], [200, 170]]); step(0.6); check('Three Inks: the third one drags everyone to the middle and hits them all', losses().every((d) => near(d, 17)) && foes.every((e) => Math.hypot(e.x - 200, e.y - 134) < 14), [losses(), foes.map((e) => [Math.round(e.x), Math.round(e.y)])]);
  // The skeleton plays a boss, but has no bar to show
  const { bossBar } = game.scene.getScene('hud'); bossBar.update = () => {};
  p = setup('tome', ['inks'], [[200, 134]]); s.boss = s.enemies[0]; p.arm.written = 1; input.aimX = 200; input.aimY = 127; attack(0.05); step(0.6); const chilled = [s.enemies[0].frozenT, s.enemies[0].haste]; step(2.2); const warm = s.enemies[0].haste; s.boss = null; delete bossBar.update;
  check('Three Inks: a boss is only slower for a while', chilled[0] <= 0 && near(chilled[1] * 100, 60) && warm === 1, [chilled, warm]);

  // --- Orbs: Constellation
  p = setup('orbs', ['constellation'], [FAR]); step(0.1); const many = p.arm.orbs.length; p.takeArtifact('split'); step(0.1); check('Constellation: five stars, seven with Triple String', many === 5 && p.arm.orbs.length === 7, [many, p.arm.orbs.length]);
  const send = (at) => { for (const [x, y] of at) { input.aimX = x; input.aimY = y; attack(0.05); step(0.55); } };
  p = setup('orbs', ['constellation'], [[160, 134], FAR]); send([[150, 90], [190, 130], [150, 170]]);
  check('Constellation: stars stay where they were sent, and the light between them burns', p.arm.hanging.length === 3 && s.enemies[0].burnT > 0 && s.enemies[1].burnT <= 0, [p.arm.hanging.length, s.enemies.map((e) => e.burnT)]);
  const glow = lost(s.enemies[0]), touched = s.enemies[1].burnT; step(0.5); check('Constellation: the light itself hurts, more than the fire alone', lost(s.enemies[0]) - glow > 8 && touched <= 0, [glow, lost(s.enemies[0])]);
  send([[140, 100], [140, 160]]); const spread = p.arm.spread; step(0.5); const stayed = p.arm.hanging.length; input.attackPressed = true; step(0.02); input.attackPressed = false; step(1);
  check('Constellation: with all of them sent, one more attack calls them back', spread && stayed === 5 && p.arm.orbs.every((o) => o.state === 'home'), [spread, stayed, p.arm.orbs.map((o) => o.state)]);
  p = setup('orbs', ['constellation'], [FAR]); send([[150, 90]]); step(5); const patient = p.arm.hanging.length; step(1.6); check('Constellation: they come back on their own in the end', patient === 1 && !p.arm.hanging.length, [patient, p.arm.hanging.length]);
  p = setup('orbs', ['constellation'], [[p.x + 25, 134]]); step(0.3); const touch = lost(s.enemies[0]); check('Constellation: a star is weaker than an orb', touch > 0 && near((touch / 5.25) % 1, 0), touch);
  p = setup('orbs', ['constellation'], [FAR]); send([[150, 90], [190, 130]]); s.enterRoom(s.room, null); step(0.2); check('Constellation: nothing hangs behind in the last room', p.arm.orbs.every((o) => o.state === 'home'), p.arm.orbs.map((o) => o.state));

  // --- Offers
  const OWN = { sword: 'riposte', axe: 'thrownAxe', daggers: 'pistol', spear: 'vault', bow: 'quiver', crossbow: 'cannon', chakram: 'yinYang', staff: 'ray', tome: 'inks', orbs: 'constellation' }, all = Object.values(OWN);
  const wrong = [], share = [];
  for (const [weapon, own] of Object.entries(OWN)) {
    setup(weapon, []); let n = 0; const luck = s.luck('test');
    for (let i = 0; i < 600; i++) { s.deck.shuffle(); const [f] = s.dealForm(luck); if (f === own) n++; else if (all.includes(f)) wrong.push([weapon, f]); }
    share.push(n / 600);
  }
  check('every hero is offered only their own one, about once in seven times', !wrong.length && share.every((q) => q > 0.09 && q < 0.21), [wrong, share]);
  p = setup('sword', []); const luck = s.luck('test'); s.deck.shuffle(['riposte']); let twice = false; for (let i = 0; i < 60; i++) { twice ||= s.dealForm(luck).includes('riposte'); s.deck.shuffle(['riposte']); }
  check('whoever has left it once never meets it again', !twice);

  // --- A saved run
  const broken = [];
  for (const [weapon, own] of Object.entries(OWN)) {
    p = setup(weapon, [own]); const saved = JSON.parse(JSON.stringify(p.save())), kind = p.arm?.constructor.name, might = p.might;
    p = setup(weapon, []); p.load(saved); step(0.2);
    if (!p.turned(own) || p.arm?.constructor.name !== kind || !near(p.might * 100, might * 100)) broken.push([weapon, kind, p.arm?.constructor.name, p.might, might]);
  }
  check('all of them survive a saved run', !broken.length, broken);
  return out;
});
await finish(browser, report('Own transformations', results, errors));
