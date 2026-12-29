// Checks every weapon transformation: what it gives, what it costs and how two of them work together. Optional argument: folder for screenshots.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await startRun(page);

await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, attack, lost, near, FORMS } = window.arena;
  const setup = (forms, dummies = [], weapon = 'sword', relics = []) => { const p = window.arena.setup({ dummies, weapon, relics }); p.mods.dropChance -= 9; forms.forEach((f) => p.transform(f)); return p; };
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const losses = () => s.enemies.map((e) => Math.round(lost(e) * 10) / 10);
  /** Time from one attack to the next one. */
  const wait = (forms, weapon) => { const p = setup(forms, [], weapon); attack(0.05); return p.cooldownFull; };
  const slower = (forms, weapon) => wait([], weapon) / wait(forms, weapon);
  const dodge = (sec = 0.3) => { input.mx = 1; input.dodgePressed = true; step(sec); input.mx = 0; };

  // --- Melee
  let p = setup(['whirl'], [[120, 134], [80, 134]]); attack(0.2); const start = losses(); attack(1.2);
  check('Whirl: only the last hit of a combo reaches behind the hero', start[1] === 0 && losses()[1] === 27, [start, losses()]);
  check('Whirl: attacks are slower', near(slower(['whirl']) * 100, 90), slower(['whirl']));
  p = setup(['whirl'], [[70, 134], [100, 100]], 'spear'); attack(1.3);
  check('Whirl works with thrusts too', losses().every((d) => d === 28.5), losses());

  p = setup([], [[142, 134]]); attack(0.1); const near1 = lost(s.enemies[0]); p = setup(['giantEdge'], [[142, 134]]); attack(0.1);
  check("Giant's Edge reaches further", near1 === 0 && near(lost(s.enemies[0]), 12), [near1, lost(s.enemies[0])]);
  check("Giant's Edge is slower", near(slower(['giantEdge']) * 100, 90), slower(['giantEdge']));
  p = setup(['giantEdge'], [[130, 143]], 'spear'); attack(0.2); const wide = lost(s.enemies[0]); p = setup([], [[130, 149]], 'spear'); p.placeAt(100, 134); attack(0.2);
  check("Giant's Edge widens a thrust", near(wide, 15.6), [wide, lost(s.enemies[0])]);

  p = setup(['shockwave'], [[120, 134], [330, 134], [220, 60]]); attack(1.1); step(1.2);
  check('Shockwave: a weaker hit, and a wave that crosses the room', near(lost(s.enemies[0]), 20 + 18 * 0.7 + 18 * 0.6) && near(lost(s.enemies[1]), 18 * 0.6) && losses()[2] === 0, losses());
  p = setup(['shockwave'], [[330, 134]], 'daggers'); attack(0.8); step(1.2);
  check('Shockwave works with daggers', near(lost(s.enemies[0]), 6), losses());

  p = setup(['bloodSteel'], [[120, 134]]); attack(0.1); p.hurt(1, 0, 0);
  check('Blood Steel: stronger hits, and every wound is twice as deep', near(lost(s.enemies[0]), 18) && p.hp === 8, [losses(), p.hp]);
  step(1.2); p.hurt(2, 0, 0); check('Blood Steel: a whole heart becomes two', p.hp === 4, p.hp);

  // --- Shots
  const arrow = (forms, dummies, weapon, sec = 1.2) => { setup(forms, dummies, weapon); attack(weapon === 'bow' ? 1.1 : 0.05); step(sec); return losses(); };
  const missed = arrow([], [[260, 170]], 'crossbow'), found = arrow(['soulHunters'], [[260, 170]], 'crossbow');
  check('Soul Hunters: a bolt turns to an enemy it would miss', missed[0] === 0 && found[0] > 0, [missed, found]);
  const both = arrow(['soulHunters'], [[200, 134], [290, 175]], 'crossbow');
  check('Soul Hunters: after piercing one enemy it looks for the next, once each', both.every((d) => near(d, 50)), both);
  check('Soul Hunters: shooting is slower', near(slower(['soulHunters'], 'crossbow') * 100, 90), slower(['soulHunters'], 'crossbow'));

  let far = arrow(['ricochet'], [[200, 134], [230, 90]], 'staff', 1.5);
  check('Ricochet: a bolt flies from one enemy to the next, a bit weaker', near(far[0] / 7.7, Math.round(far[0] / 7.7)) && far[1] > 0, far);
  // Somebody has to be alive, or the doors open and the bolt may leave
  p = setup(['ricochet'], [[240, 60]], 'crossbow'); attack(0.05); let turns = 0, was = s.projectiles[0].vx; const shot = s.projectiles[0];
  for (let i = 0; i < 400 && !shot.dead; i++) { step(1 / 60); if (Math.sign(shot.vx) !== Math.sign(was)) { turns++; was = shot.vx; } }
  check('Ricochet: a bolt bounces off walls twice and stays inside', turns === 2 && shot.dead && shot.x > 0 && shot.x < 480, [turns, shot.x]);

  const boom = arrow(['blastTips'], [[250, 134], [262, 150], [330, 134]], 'crossbow');
  check('Blast Tips: the shot hurts everyone around and no longer pierces', near(boom[0], 50) && near(boom[1], 50) && boom[2] === 0, boom);
  p = setup(['blastTips'], [[118, 134]], 'crossbow'); attack(0.05); step(0.1);
  check('Blast Tips: a close blast hurts the hero', p.hp === 9, p.hp);

  p = setup(['fan'], [[150, 134], [320, 134]], 'bow'); attack(1.1); const five = s.projectiles.length; step(1.2);
  check('Fan: five shots, but only nearby', five === 5 && losses()[0] >= 17 && losses()[1] === 0, [five, losses()]);
  p = setup(['fan'], [], 'staff', ['split']); attack(0.05);
  check('Fan works together with Triple String', s.projectiles.length === 7, s.projectiles.length);

  // --- Every weapon
  p = setup(['vampirism'], [[120, 134]]); p.hp = 5; for (let i = 0; i < 19; i++) p.strike(s.enemies[0], 0, 0, 0, false); const thirst = p.hp; p.strike(s.enemies[0], 0, 0, 0, false);
  check('Vampirism heals with every 20th hit of the sword', thirst === 5 && p.hp === 6, [thirst, p.hp]);
  const hearts = (forms) => { let n = 0; const q = setup(forms); q.mods.dropChance = 9; for (let i = 0; i < 40; i++) { q.hp = 2; s.room.pickups = []; s.clearRoom(); n += s.room.pickups.filter((k) => /heart/i.test(k.kind)).length; } return n; };
  const kept = hearts([]), none = hearts(['vampirism']);
  check('Vampirism: no hearts after fights', kept > 3 && none === 0, [kept, none]);

  p = setup(['afterimage'], [[120, 134]]); attack(0.05); const once = lost(s.enemies[0]); step(0.45);
  check('Echo: a ghost repeats a swing for half the damage', once === 10 && near(lost(s.enemies[0]), 15), [once, losses()]);
  check('Echo: attacks are slower', near(slower(['afterimage']) * 100, 90), slower(['afterimage']));
  const twin = arrow(['afterimage'], [[250, 134]], 'crossbow');
  check('Echo: a ghost shoots', near(twin[0], 75), twin);
  p = setup(['afterimage'], [[170, 134]], 'chakram'); attack(0.05); step(2.2);
  check('Echo: a ghost throws a chakram, and the next throw does not wait for it', near(lost(s.enemies[0]), 30) && !p.arm.discs.length && p.attackReady === 1, [losses(), p.arm.discs.length]);
  p = setup(['afterimage'], [], 'tome'); input.aimX = 200; attack(0.05); step(0.6);
  check('Echo: a ghost lays a smaller rune', p.arm.runes.length === 2 && p.arm.runes[1].extra, p.arm.runes.length);

  p = setup(['glassScythe'], [[120, 134]]); attack(0.1);
  check('Glass Scythe: twice the damage, and no heart is lost', near(lost(s.enemies[0]), 20) && p.maxHp === 10, [losses(), p.maxHp]);
  p.armor = 6; const chips = [], worn = []; for (let i = 0; i < 6; i++) { p.roomCleared(); p.invulnerable = 0; p.hurt(1, 0, 0, i ? 'skeleton' : 'bomb'); chips.push(Math.round(p.might * 100)); worn.push(p.turned('glassScythe')); }
  check('Glass Scythe: every hit chips off 20% for good, also an own one and one taken by armor', chips.join() === '180,160,140,120,100,100', chips);
  check('Glass Scythe: with the last piece the transformation is gone', worn.join() === 'true,true,true,true,false,false' && p.cracks === 5, [worn, p.cracks]);

  p = setup(['chainLightning'], [[200, 134]], 'crossbow', ['gauntlet']); attack(0.05); step(1.2); const [still] = losses();
  check('Chain Lightning: not even a bolt with Titan Gauntlet drags anyone', near(still, 50) && s.enemies[0].x === 200, [still, s.enemies[0].x]);
  p = setup(['chainLightning'], [[120, 134], [160, 134], [400, 60]]); const at = s.enemies[0].x; attack(0.1);
  check('Chain Lightning jumps to a neighbour and pushes nobody', near(lost(s.enemies[0]), 10) && near(lost(s.enemies[1]), 4) && lost(s.enemies[2]) === 0 && s.enemies[0].x === at, [losses(), at, s.enemies[0].x]);

  p = setup(['cuttingDodge'], [[130, 134]]); dodge(); step(1.4); const again = p.dodgeReady;
  check('Cutting Dodge deals the damage of the strongest hit, and waits longer', near(lost(s.enemies[0]), 18) && again < 1, [losses(), again]);

  p = setup(['voidStep'], [[118, 134]]); s.room.props = [{ kind: 'pillar', c: 7, r: 8 }]; s.props.build(s.room.props); step(0.2); p.placeAt(100, 141); dodge(0.02); const jump = p.x - 100;
  check('Void Step: an instant jump over a pillar, shorter than a dodge', jump > 30 && jump < 45 && !p.hurt(1, 0, 0), jump);
  p = setup(['voidStep']); p.placeAt(455, 134); dodge(0.05);
  check('Void Step never ends in a wall', !s.grid.boxHits(p.x, p.y - 3, 4, 3) && p.x < 466, p.x);
  p = setup(['voidStep']); p.placeAt(120, 44); input.mx = 1; input.my = -1; input.dodgePressed = true; step(0.02); input.mx = input.my = 0;
  check('Void Step slides along the wall when aimed into it at an angle', p.x > 138 && !s.grid.boxHits(p.x, p.y - 3, 4, 3), [p.x, p.y]);

  p = setup(['fireTrail'], [[132, 134]]); dodge(0.3); const flames = s.hazards.flames.length, safe = p.hp; step(0.1); const burning = s.enemies[0].afflicted; p.placeAt(125, 134); step(0.8);
  check('Fire Trail burns enemies and the hero', flames >= 4 && safe === 10 && burning && p.hp === 9, [flames, safe, burning, p.hp]);
  step(2.5); check('Fire Trail goes out', !s.hazards.flames.length, s.hazards.flames.length);

  p = setup(['hungryMagic'], [[120, 134]]); p.learn('storm', 0, 0); for (let i = 0; i < 15; i++) p.strike(s.enemies[0], 0, 0, 0, false); const empty = p.spellCharge[0]; p.strike(s.enemies[0], 0, 0, 0, false); attack(0.1);
  check('Hungry Magic charges spells with hits of a weaker weapon', empty === 0 && p.spellCharge[0] === 1 && near(lost(s.enemies[0]), 9), [empty, p.spellCharge[0], losses()]);

  p = setup(['rampage'], [[120, 134, 1], [400, 60]]); const calm = p.pace; attack(0.1); const angry = p.pace; s.enterRoom(s.room, null);
  check('Rampage: slower at first, faster with every kill, until the next room', near(calm * 100, 80) && near(angry * 100, 95) && near(p.pace * 100, 80), [calm, angry, p.pace]);

  // --- Together
  p = setup(['glassScythe', 'bloodSteel'], [[120, 134]]); attack(0.1); p.hurt(1, 0, 0);
  check('two transformations work together, with both drawbacks', near(lost(s.enemies[0]), 36) && p.hp === 8 && near(p.might * 100, 324), [losses(), p.hp, p.might]);
  p = setup(['ricochet', 'blastTips'], [[200, 134], [212, 145], [260, 100]], 'bow'); attack(1.1); step(1.5);
  check('an exploding shot explodes again after a bounce', losses()[0] > 25.5 || losses()[2] > 0, losses());
  p = setup(['voidStep', 'fireTrail'], [[118, 134]]); dodge(0.05);
  check('Void Step with Fire Trail burns the whole way', s.hazards.flames.length >= 3 && s.enemies[0].x === 118, s.hazards.flames.length);
  p = setup(['voidStep', 'cuttingDodge'], [[118, 134]]); dodge(0.05);
  check('Void Step with Cutting Dodge cuts everyone it jumps over', near(lost(s.enemies[0]), 18), losses());

  // --- Cards
  const cards = (weapon, prepare = () => {}) => { const q = setup([], [], weapon), all = new Set(); let ok = true; prepare(q);
    for (let i = 0; i < 120; i++) { s.deck.shuffle(); s.offerUpgrades('boss'); const forms = s.choice.filter((id) => FORMS.includes(id)); ok &&= forms.length === 1 && s.choice.length === 3; forms.forEach((f) => all.add(f)); s.choice = null; } return [ok, all]; };
  const [oneEach, blade] = cards('sword'), [, string] = cards('bow'), [, stars] = cards('orbs'), [, wand] = cards('staff', (q) => q.learn('storm', 0));
  check('one of three cards after a boss is a transformation', oneEach);
  check('the sword gets only transformations that suit it', blade.has('whirl') && !blade.has('fan') && !blade.has('soulHunters') && !blade.has('hungryMagic'), [...blade]);
  check('the bow gets arrows, and the staff no hunters', string.has('soulHunters') && string.has('fan') && !string.has('whirl') && wand.has('ricochet') && !wand.has('soulHunters') && wand.has('hungryMagic'), [[...string], [...wand]]);
  check('orbs have nothing to echo', !stars.has('afterimage') && stars.size === 8, [...stars]);
  p = setup(['whirl']); let repeated = false; for (let i = 0; i < 60; i++) { s.deck.shuffle(); s.offerUpgrades('boss'); repeated ||= s.choice.includes('whirl'); s.choice = null; }
  s.choice = ['crown', 'wrath', 'rampage']; s.pick(2);
  check('a transformation is taken once and stays', !repeated && p.turned('rampage') && p.turned('whirl') && p.forms.size === 2, [...p.forms]);

  p = setup(['whirl', 'cuttingDodge'], [[125, 134]], 'sword', ['spark', 'imp']); p.learn('storm', 0); p.learn('ward', 1);
  s.choice = ['crown', 'hungryMagic', 'wrath']; s.choiceKind = 'boss';
  return out;
});
await releaseArena(page);
if (shots) {
  await page.waitForTimeout(1500); await page.screenshot({ path: `${shots}/cards.png` });
  await page.keyboard.press('3'); await page.waitForTimeout(900); await page.screenshot({ path: `${shots}/hud.png` });
  await page.keyboard.press('p'); await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/pause.png` });
}
await finish(browser, report('Weapon transformations', results, errors));
