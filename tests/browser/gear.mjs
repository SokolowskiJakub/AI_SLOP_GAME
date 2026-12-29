// Checks every weapon and spell and how they are swapped. Optional argument: folder for screenshots.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await startRun(page);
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
  check('daggers: double damage to an exposed enemy', near(plain, 7) && near(lost(s.enemies[0]), 14), [plain, lost(s.enemies[0])]);

  p = setup({ weapon: 'spear', dummies: [...row, [130, 160]] });
  attack(0.25);
  check('spear pierces a line, not the sides', near(lost(s.enemies[0]), 13) && near(lost(s.enemies[1]), 13) && lost(s.enemies[2]) === 0 && lost(s.enemies[3]) === 0, s.enemies.map(lost));

  p = setup({ weapon: 'staff', dummies: [[230, 160]] });
  attack(0.1); step(1.2);
  check('staff bolts turn towards the target', near(lost(s.enemies[0]), 11), lost(s.enemies[0]));
  p = setup({ weapon: 'staff', dummies: [[150, 134, 1000, 'knight']] });
  s.enemies[0].dir = Math.PI;
  attack(2.2); step(0.8);
  const guarded = lost(s.enemies[0]), stillUp = s.enemies[0].state === 'move';
  attack(0.1); step(0.5);
  check('every fourth staff bolt breaks a guard', stillUp && guarded < 11 && s.enemies[0].state === 'stun', [guarded, stillUp, s.enemies[0].state]);

  p = setup({ weapon: 'daggers', dummies: [[116, 134, 1000, 'knight']] });
  s.enemies[0].dir = Math.PI;
  attack(0.35);
  const twoCuts = lost(s.enemies[0]);
  attack(0.3);
  check('the third dagger cut slips past a shield', near(twoCuts, 2.8) && near(lost(s.enemies[0]) - twoCuts, 10), [twoCuts, lost(s.enemies[0])]);

  // New weapons
  const close = ['bow', 'crossbow', 'staff'].filter((weapon) => { setup({ weapon, dummies: [[100, 134, 1000, 'skitter']] }); attack(weapon === 'bow' ? 1.1 : 0.05); step(0.3); return !lost(s.enemies[0]); });
  check('shots also hit an enemy standing on the hero', !close.length, close);
  p = setup({ weapon: 'crossbow', dummies: [[150, 134], [200, 134], [260, 134, 1000, 'knight']] });
  s.enemies[2].dir = Math.PI;
  attack(0.1); step(0.6);
  const bolt = s.enemies.map(lost);
  attack(0.3);
  const early2 = lost(s.enemies[0]);
  step(1.6); attack(0.1); step(0.4);
  check('the crossbow pierces everyone, breaks a guard and needs a reload', near(bolt[0], 50) && near(bolt[1], 50) && near(bolt[2], 30) && early2 === bolt[0] && near(lost(s.enemies[0]), 100), [bolt, early2, lost(s.enemies[0])]);
  // [distance, damage, state] of one enemy hit by a bolt
  const thrown = (x, kind, relics) => { p = setup({ weapon: 'crossbow', relics, dummies: [[x, 134, 1000, kind]] }); p.placeAt(x - 60, 134); attack(0.05); step(0.7); const [e] = s.enemies; return [Math.round(e.x - x), Math.round(lost(e)), e.state]; };
  const glove = ['gauntlet'], flown = thrown(200), wall = thrown(440), dragged = thrown(200, 'skeleton', glove), heavy = thrown(200, 'ghoul', glove), crash = thrown(410, 'skeleton', glove);
  check('a bolt throws back, and a wall does not hurt', flown[0] > 20 && flown[0] < 40 && wall[1] === 50 && wall[2] !== 'stun', [flown, wall]);
  check('Titan Gauntlet: a bolt drags whoever it hits, heavy ones not so far', dragged[0] > 110 && heavy[0] > 25 && heavy[0] < 60 && dragged[1] === 50, [dragged, heavy]);
  check('Titan Gauntlet: a wall on the way hurts and stuns', crash[1] === 65 && crash[2] === 'stun', crash);

  // The bow: light arrows and a rhythm
  p = setup({ weapon: 'bow', dummies: [[150, 134], [200, 134, 1000, 'knight']] });
  s.enemies[1].dir = Math.PI;
  attack(0.75); step(0.5);
  check('a full arrow pierces, but does not break a guard', near(lost(s.enemies[0]), 26) && near(lost(s.enemies[1]), 5.2) && s.enemies[1].state === 'move', [s.enemies.map(lost), s.enemies[1].state]);
  // Time of the next full draw after an arrow let go this long after the full one
  const nextDraw = (late) => {
    p = setup({ weapon: 'bow' });
    let t = 0;
    input.attackHeld = true;
    while (p.charge < 1) step(1 / 60);
    if (late) step(late);
    input.attackHeld = false; step(0.6);
    input.attackHeld = true;
    while (p.charge < 1) { step(1 / 60); t++; }
    input.attackHeld = false; step(0.05);
    return t / 60;
  };
  const beat = nextDraw(0.1), offbeat = nextDraw(0.35);
  check('an arrow let go right after the full draw makes the next draw twice as fast', Math.abs(beat - 0.325) < 0.04 && Math.abs(offbeat - 0.65) < 0.04, [beat, offbeat]);

  p = setup({ weapon: 'chakram', dummies: [[160, 134]] });
  attack(0.1); step(0.4);
  const outward = lost(s.enemies[0]), busy = p.attackReady;
  step(1);
  check('the chakram cuts on the way out and back', near(outward, 10) && near(lost(s.enemies[0]), 20) && busy === 0 && p.attackReady === 1, [outward, lost(s.enemies[0]), busy, p.attackReady]);
  p = setup({ weapon: 'chakram' });
  attack(0.1); step(0.35);
  p.placeAt(100, 134);
  check('a chakram in flight does not survive a change of room', p.attackReady === 1, p.attackReady);
  p = setup({ weapon: 'chakram' });
  p.placeAt(440, 134); input.aimX = 470;
  attack(0.1); step(0.25);
  const stuckAt = p.arm.discs[0]?.state;
  step(1.2);
  check('the chakram gets stuck in a wall for a moment', stuckAt === 'stuck' && p.attackReady === 1, [stuckAt, p.attackReady]);
  p = setup({ weapon: 'chakram', dummies: [[180, 134]] });
  s.shots.add({ x: 150, y: 127, vx: -1, vy: 0, fromPlayer: false, damage: 1, pierce: false, knockback: 0 });
  attack(0.1); step(0.5);
  check('the chakram cuts orbs', s.shots.list.length === 0, s.shots.list.length);

  p = setup({ weapon: 'tome', dummies: [[180, 134]] });
  input.aimX = 180; input.aimY = 131;
  attack(0.1);
  step(0.3);
  const unarmed = lost(s.enemies[0]);
  step(0.3);
  check('a rune arms first, then explodes under an enemy', unarmed === 0 && near(lost(s.enemies[0]), 17) && p.arm.count === 0, [unarmed, lost(s.enemies[0]), p.arm.count]);
  p = setup({ weapon: 'tome', dummies: [[100, 60]] });
  for (let i = 0; i < 5; i++) { input.aimX = 130 + i * 20; input.aimY = 180; input.attackHeld = true; step(0.1); input.attackHeld = false; step(0.95); }
  check('a fifth rune sets off the oldest', p.arm.count === 4, p.arm.count);
  input.aimX = 900; input.aimY = 131; attack(0.1);
  const far = p.arm.runes.at(-1);
  check('runes have a limited range', far.x > 200 && far.x < 225, far.x);
  p.placeAt(445, 134); step(1); input.aimX = 900; attack(0.1);
  check('a rune never lies inside a wall', p.arm.runes.every((r) => !s.grid.boxHits(r.x, r.y, 5, 3)), p.arm.runes.map((r) => r.x));

  p = setup({ weapon: 'orbs', dummies: [[124, 134], [230, 134]] });
  s.shots.add({ x: 100, y: 105, vx: 0, vy: 1, fromPlayer: false, damage: 1, pierce: false, knockback: 0 });
  step(2);
  const touched = lost(s.enemies[0]);
  check('circling orbs hurt by touch and stop shots', touched >= 18 && touched <= 36 && lost(s.enemies[1]) === 0 && !s.shots.list.length, [touched, s.shots.list.length]);
  p = setup({ weapon: 'orbs', dummies: [[104, 134]] });
  step(2);
  check('an enemy inside the circle is not safe', lost(s.enemies[0]) >= 16, lost(s.enemies[0]));
  p = setup({ weapon: 'orbs', dummies: [[185, 134]] });
  input.aimX = 185; attack(0.05);
  const left = p.attackReady;
  step(0.5);
  const sent = lost(s.enemies[0]);
  step(1);
  const back = p.attackReady;
  step(1);
  check('a sent orb hurts once and takes its time to come back', near(sent, 7) && near(lost(s.enemies[0]), 7) && back < 0.7 && left < 0.7 && p.attackReady === 1, [sent, lost(s.enemies[0]), left, p.attackReady]);
  for (const [weapon, count] of [['chakram', () => s.player.arm.discs.length], ['tome', () => s.player.arm.runes.length], ['orbs', () => s.player.arm.orbs.length]]) {
    p = setup({ weapon, relics: ['split'], dummies: [[300, 60]] });
    input.aimX = 170; attack(0.1);
    check(`Triple String works with ${weapon}`, count() === (weapon === 'orbs' ? 5 : 3), count());
  }
  p = setup({ weapon: 'axe' }); const sturdy = p.maxHp;
  p = setup({ weapon: 'daggers' });
  check('heroes differ in health and speed', sturdy === 12 && p.maxHp === 8 && p.mods.moveSpeed > 1, [sturdy, p.maxHp]);
  p = setup({ weapon: 'spear' }); const plated = p.armor;
  p = setup({ weapon: 'tome' });
  check('heroes start with their extras', plated === 4 && p.spells[0] === 'frost' && p.spellReady(0), [plated, p.spells]);
  const offered = (weapon) => { const q = setup({ weapon }), seen = new Set(); for (let i = 0; i < 60; i++) { q.pendingLevels = 1; s.offerUpgrades('level'); s.choice.forEach((id) => seen.add(id)); s.choice = null; } return seen; };
  const byHero = ['axe', 'bow', 'tome'].map(offered), own = [['blade', 'swift', 'length'], ['tip', 'grip', 'flight'], ['will', 'chant', 'circle']];
  check('every hero is offered only upgrades for their weapon', byHero.every((seen, i) => own.every((set, k) => set.every((id) => seen.has(id) === (i === k)))), byHero.map((x) => [...x]));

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
  // Every bolt picks its target at random, so now and then one of the three gets none
  check('the storm hits the whole room and passes', s.enemies.filter((e) => lost(e) > 0).length >= 2 && total > 300 && total < 460 && s.enemies.reduce((a, e) => a + lost(e), 0) === later, s.enemies.map(lost));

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
  check('two Focus upgrades do not simply add up', near(p.mods.freeCast, 0.36), p.mods.freeCast);
  p.takeUpgrade('wellspring');
  let free = 0, streak = 0, longest = 0;
  for (let i = 0; i < 400; i++) {
    p.spellCharge[0] = 1; cast(0, 1 / 60); free += p.spellCharge[0];
    longest = Math.max(longest, streak = p.spellCharge[0] ? streak + 1 : 0);
    s.shots.list.forEach((q) => { q.dead = true; });
  }
  check('with every upgrade about a third of the casts are free, never two in a row', free > 100 && free < 170 && longest === 1, [free, longest]);

  p = setup({ spells: ['storm'], dummies: [[130, 134]] }); cast(0, 0.05); const weak = lost(s.enemies[0]);
  p = setup({ spells: ['storm'], dummies: [[130, 134]] }); p.takeUpgrade('power'); cast(0, 0.05);
  check('Might +25%', near(lost(s.enemies[0]), weak * 1.25), [weak, lost(s.enemies[0])]);
  p = setup({ spells: ['storm'], dummies: [[130, 134]], weapon: 'staff' }); cast(0, 0.05);
  check('staff +40%', near(lost(s.enemies[0]), weak * 1.4), [weak, lost(s.enemies[0])]);

  // What strengthens spells also strengthens the weapons of magic heroes, but nobody else's
  const learned = (weapon, id) => { const q = setup({ weapon, spells: ['storm'] }); q.takeUpgrade(id); return +q.might.toFixed(2); };
  const lessons = ['staff', 'tome', 'orbs', 'sword', 'bow'].map((w) => [learned(w, 'power'), learned(w, 'archmage')]);
  check('Might and Archmage also strengthen the weapon of a magic hero', lessons.every(([might, mage], i) => (i < 3 ? might === 1.05 && mage === 1.28 : might === 1 && mage === 1)), lessons);

  // Picking up and swapping
  setup({ spells: ['frost', 'storm'] });
  s.waves = []; s.room.cleared = true;
  s.room.pickups = [{ kind: 'spell', id: 'ward', offer: true, x: 100, y: 134 }, { kind: 'spell', id: 'blink', offer: true, x: 200, y: 134 }];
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
  // Next to a spell on the floor Q would swap instead of casting
  p.placeAt(300, 138);
  return out;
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
await finish(browser, report('Weapons, heroes and spells', results, errors));
