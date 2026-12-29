// Artifacts that do something more in the hands of one hero; every check compares that hero with another who carries the same thing.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, step, setup, attack, cast, lost, near, input } = window.arena, results = [];
  const check = (name, ok, info = '') => results.push([name, !!ok, info]);
  const dodge = (mx = 1) => { input.mx = mx; input.dodgePressed = true; step(0.3); input.mx = 0; };
  let p, e;

  // --- The Wanderer and the Raven Feather
  const afterDodge = (relics, weapon = 'sword') => { p = setup({ weapon, relics, dummies: [[205, 134]] }); dodge(); p.placeAt(180, 134); input.aimX = 300; attack(0.1); step(0.1); const [q] = s.enemies; return [Math.round(lost(q)), Math.round(q.x - 205)]; };
  const plain = afterDodge([]), feathered = afterDodge(['feather']);
  check('sword: after a dodge the Raven Feather starts with the last, heavy cut', plain[0] === 10 && feathered[0] === 36 && feathered[1] > plain[1], [plain, feathered]);
  step(0.8); p.featherT = 0; p.placeAt(s.enemies[0].x - 24, 134); attack(0.1); step(0.1);
  check('and then the series begins anew', near(lost(s.enemies[0]), 46), lost(s.enemies[0]));

  // --- The Executioner and the Hood
  const finishes = (weapon, share) => { setup({ weapon, relics: ['hood'], dummies: [[400, 60]] }); [e] = s.enemies; e.maxHp = 1000; e.hp = 1000 * share; step(0.1); return e.dead; };
  check('axe: the Hood finishes off whoever is below a quarter', finishes('axe', 0.24) && !finishes('axe', 0.26) && !finishes('sword', 0.24) && finishes('sword', 0.14));
  p = setup({ weapon: 'axe', relics: ['hood'], dummies: [[125, 134, 40], [440, 60]] }); s.enemies[0].maxHp = 200; input.aimX = 300; attack(0.25); step(0.1); const quick = p.attackCooldown;
  p = setup({ weapon: 'axe', relics: ['hood'], dummies: [[125, 134], [440, 60]] }); input.aimX = 300; attack(0.25); step(0.1); const usual = p.attackCooldown;
  check('and the axe is ready sooner', quick > 0 && quick < usual * 0.5, [quick, usual]);

  // --- The Shade and the Thorn Cloak
  const through = (weapon) => { p = setup({ weapon, relics: ['thorns'], dummies: [[130, 134]] }); dodge(); [e] = s.enemies; const open = e.exposed; p.placeAt(e.x - 18, 134); input.aimX = 400; const before = lost(e); attack(0.05); step(0.05); return [open, lost(e) - before]; };
  const shade = through('daggers'), other = through('sword');
  check('daggers: whoever has been dodged through is open to them', shade[0] && near(shade[1], 14) && !other[0], [shade, other]);
  step(0.1); p = setup({ weapon: 'daggers', relics: ['thorns'], dummies: [[130, 134]] }); dodge(); step(1.6);
  check('for a moment only', !s.enemies[0].exposed);

  // --- The Warden and the Iron Boots
  const reaches = (relics, walk) => { p = setup({ weapon: 'spear', relics, dummies: [[164, 134]] }); input.aimX = 400; input.my = walk; step(0.02); attack(0.2); input.my = 0; step(0.1); return lost(s.enemies[0]) > 0; };
  check('spear: in the Iron Boots a firm stand reaches further', !reaches([], 0) && reaches(['ironBoots'], 0) && !reaches(['ironBoots'], 0.01), [reaches([], 0), reaches(['ironBoots'], 0)]);
  const thrown = (weapon) => { p = setup({ weapon, relics: ['ironBoots'], dummies: [[440, 60]] }); step(0.1); p.invulnerable = 0; p.hurt(1, 90, 134, 'skeleton'); step(0.4); return p.x - 100; };
  const firm = thrown('spear'), pushed = thrown('sword');
  check('and nobody pushes the Warden', near(firm, 0) && pushed > 8, [firm, pushed]);

  // --- The Hunter and the Triple String
  const arrows = (wait) => { p = setup({ weapon: 'bow', relics: ['split'], dummies: [[440, 60]] }); input.attackHeld = true; while (p.charge < 1) step(1 / 60); if (wait) step(wait); input.attackHeld = false; step(1 / 30); return s.shots.list.map((q) => Math.round(q.damage * 10) / 10); };
  const flash = arrows(0.1), late = arrows(0.4);
  check('bow: let go at the flash, all three arrows are strong', flash.length === 3 && flash.every((d) => d === flash[0]) && late[1] < late[0], [flash, late]);

  // --- The Dancer and the Cracked Hourglass
  const flight = (relics) => { p = setup({ weapon: 'chakram', relics }); if (relics.length) p.slowT = 9; input.aimX = 400; attack(0.05); let t = 0; while (p.attackReady === 0 && t < 5) { step(1 / 60); t += 1 / 60; } return t; };
  const slow = flight([]), fast = flight(['hourglass']);
  check('chakram: twice as fast while time is slow', Math.abs(fast - slow / 2) < 0.12, [slow, fast]);

  // --- The Medium and the Ring of Echoes
  const twice = (weapon, id, wait = 1.6, dummies = [[190, 134]]) => { p = setup({ weapon, relics: ['echo'], spells: [id, 'fireball'], dummies }); p.might; input.aimX = 400; cast(0, wait); return s.enemies.map(lost); };
  const [ghost] = twice('staff', 'fireball'), [alone] = twice('tome', 'fireball');
  check('staff: a ghost repeats the first spell of a fight at half the strength', ghost > alone * 1.2 && alone > 0, [ghost, alone]);
  s.enemies[0].hp = 1000; s.enemies[0].burnT = 0; p = setup({ weapon: 'staff', relics: ['echo'], spells: ['blink', 'fireball'], dummies: [[100, 160]] }); input.aimX = 300; cast(0, 1.2); [e] = s.enemies; const once = lost(e);
  p.fillSpells(); p.placeAt(100, 134); Object.assign(e, { x: 100, y: 160 }); step(0.05); cast(0, 1.2);
  check('only the first one', lost(e) > once && lost(e) < once * 1.8, [once, lost(e)]);
  p = setup({ weapon: 'staff', relics: ['echo'], spells: ['ward'], dummies: [[440, 60]] }); cast(0, 1.2); const ward = p.wardT; p = setup({ weapon: 'tome', relics: ['echo'], spells: ['ward'], dummies: [[440, 60]] }); cast(0, 1.2);
  check('a shield lasts longer instead', ward > p.wardT + 1, [ward, p.wardT]);
  const all = [];
  for (const id of ['frost', 'storm', 'spirits', 'firewall', 'bell', 'stoneEye', 'soulChain', 'undo', 'hallucination', 'swap', 'double']) { twice('staff', id, 1.5, [[190, 134], [230, 100], [150, 170]]); all.push([id, s.trinkets.echoed, s.conjured.walls.length, s.conjured.eyes.length]); }
  check('the ghost knows every spell but the way back', all.every(([id, done]) => done === (id !== 'undo')), all);
  check('it adds a wall and an eye of its own', all.find(([id]) => id === 'firewall')[2] === 2 && all.find(([id]) => id === 'stoneEye')[3] === 2, all);

  // --- The Scribe and the Map
  const marks = (weapon) => { p = setup({ weapon, relics: ['map'] }); step(0.2); const h = window.arena.game.scene.getScene('hud'); return h.map.root.list.filter((o) => o.texture?.key.startsWith('map-') && !['map-unknown', 'map-lock'].includes(o.texture.key)).map((o) => o.texture.key); };
  const read = marks('tome'), seen = marks('sword');
  check('tome: the Map shows what the special rooms are, but not the hidden one', read.length > seen.length && read.includes('map-shop') && read.includes('map-final') && !read.includes('map-secret'), [read, seen]);

  // --- The Stargazer and the Helpful Imp
  const orbit = (weapon) => { p = setup({ weapon, relics: ['imp'], dummies: [[440, 60]] }); step(0.5); const far = []; for (let i = 0; i < 30; i++) { step(0.05); far.push(Math.hypot(p.imp.x - p.x, p.imp.y - p.cy)); } return [Math.min(...far), Math.max(...far)]; };
  const round = orbit('orbs'), behind = orbit('sword');
  check('orbs: the imp circles with them', round[0] > 18 && behind[1] < 20, [round, behind]);
  const stops = (weapon) => { p = setup({ weapon, relics: ['imp'], dummies: [[440, 60]] }); step(0.5); s.shots.list.length = 0; s.shots.add({ x: p.imp.x, y: p.imp.y, vx: 1, vy: 0, fromPlayer: false, by: 'cultist', damage: 1, pierce: false, knockback: 0, life: 9 }); step(0.03); return !s.shots.list.some((q) => !q.fromPlayer && !q.dead); };
  check('and stops shots', stops('orbs') && !stops('sword'));
  return results;
});
await finish(browser, report('Artifacts and their heroes', results, errors));
