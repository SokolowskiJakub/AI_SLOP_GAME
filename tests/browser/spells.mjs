// The spells that leave something in the room or play tricks: fire, bell, eye, chain, the way back, rat, swap and double. The older ones are in gear.mjs.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, step, setup, cast, lost, near, input } = window.arena, results = [];
  const check = (name, ok, info = '') => results.push([name, !!ok, info]);
  const orb = (x, y, vx, vy = 0) => s.shots.add({ x, y, vx, vy, fromPlayer: false, by: 'cultist', damage: 1, pierce: false, knockback: 0, life: 9 });
  const theirs = () => s.shots.list.filter((q) => !q.fromPlayer && !q.dead).length;
  let p, e;
  /** A boss at its entrance: nothing can hurt it yet. */
  const meet = (kind, x = 220) => {
    const Boss = window.arena.Boss ??= (() => { const den = s.dungeon.rooms.find((r) => r.kind === 'final'), here = s.room; s.enterRoom(den, Object.keys(den.doors)[0]); step(0.2); const found = s.boss?.constructor; s.enterRoom(here, null); return found; })();
    const boss = new Boss(s, kind, x, 134);
    s.boss = boss; s.enemies.push(boss); s.room.cleared = false;
    return boss;
  };

  // --- Wall of Fire
  p = setup({ spells: ['firewall'], dummies: [[138, 134], [138, 170], [300, 134]] });
  orb(260, 128, -100); cast(0, 0.1);
  check('the Wall of Fire stands across the way', s.conjured.walls.length === 1 && s.conjured.walls[0].flames.length >= 8, s.conjured.walls[0]?.flames.length);
  step(1.6);
  check('it burns whoever stands in it, along its whole length, and nobody else', lost(s.enemies[0]) > 30 && lost(s.enemies[1]) > 30 && lost(s.enemies[2]) === 0, s.enemies.map(lost));
  check('and stops the shots of enemies', theirs() === 0 && p.hp === p.maxHp, [theirs(), p.hp]);
  check('the hero does not burn', (p.placeAt(138, 134), step(0.6), p.hp === p.maxHp), p.hp);
  step(4.5);
  check('after a while it goes out', s.conjured.walls.length === 0);
  p = setup({ spells: ['firewall'], dummies: [[138, 134]] }); p.placeAt(460, 134); input.aimX = 479; cast(0, 0.1);
  check('no flames inside the wall of the room', s.conjured.walls[0].flames.every((f) => f.x < 464), s.conjured.walls[0].flames.map((f) => Math.round(f.x)));

  // --- Bell
  p = setup({ spells: ['bell'], dummies: [[300, 60], [440, 210]] });
  orb(200, 128, -60); orb(300, 200, 0, -50); cast(0, 0.1);
  check('the Great Bell stuns everybody and wipes the shots', s.enemies.every((q) => q.state === 'stun') && theirs() === 0 && lost(s.enemies[1]) > 10, [s.enemies.map((q) => q.state), theirs()]);
  step(2.7); const still = s.enemies[0].state; e = s.enemies[0]; delete e.act; step(0.6);
  check('for three seconds', still === 'stun' && e.state !== 'stun', [still, e.state]);
  p = setup({ spells: ['bell'], dummies: [[440, 210]] }); e = meet('ringer'); cast(0, 0.1);
  const early = e.state; while (e.state === 'intro') step(1 / 60);
  check('a bell rung during the entrance of a boss waits for it', early === 'intro' && e.state === 'stun', [early, e.state]);
  step(1); const dizzy = e.state; step(0.7);
  check('and holds it for a shorter time', dizzy === 'stun' && e.state !== 'stun', [dizzy, e.state]);

  // --- Stone Eye
  p = setup({ spells: ['stoneEye'], dummies: [[230, 134], [440, 60]] });
  cast(0, 0.1); const eye = s.conjured.eyes[0]; p.placeAt(100, 210); step(4);
  check('the Stone Eye stands next to the hero and shoots on its own', eye && Math.hypot(eye.x - 100, eye.y - 134) < 24 && lost(s.enemies[0]) > 45 && lost(s.enemies[1]) === 0, [eye?.x, s.enemies.map(lost)]);
  step(7); // a little longer: every hit stops the game for a moment
  check('for ten seconds', s.conjured.eyes.length === 0);

  // --- Soul Chain
  p = setup({ spells: ['soulChain'], dummies: [[160, 134], [200, 90], [200, 180], [420, 60]] });
  cast(0, 0.2); e = s.enemies; e[0].hurt(100, 0, 0, false);
  check('the Soul Chain binds the three nearest', s.conjured.chain.bound.length === 3 && !s.conjured.chain.bound.includes(e[3]), s.conjured.chain.bound.map((q) => q.x));
  check('and the others feel half of a hit', near(lost(e[0]), 100) && near(lost(e[1]), 50) && near(lost(e[2]), 50) && lost(e[3]) === 0, e.map(lost));
  e[1].hp = 20; e[0].hurt(100, 0, 0, false); step(0.2);
  check('whoever dies on it leaves room for the next one', e[1].dead && s.conjured.chain.bound.includes(e[3]), s.conjured.chain.bound.length);
  step(8);
  check('it falls off after a while', s.conjured.chain === null);
  p = setup({ spells: ['soulChain'], dummies: [] }); e = meet('matron'); cast(0, 0.3);
  const free = s.conjured.chain?.bound.length; while (e.state === 'intro') step(1 / 60); step(0.05);
  const before = e.hp; e.hurt(100, 0, 0, false);
  check('a boss is caught when its entrance ends, and loose links make every hit harder', free === 0 && s.conjured.chain.bound[0] === e && near(before - e.hp, 140), [free, before - e.hp]);

  // --- Ctrl+Z
  p = setup({ spells: ['undo'], dummies: [[440, 210]] });
  step(4.2); p.placeAt(300, 180); p.invulnerable = 0; p.hurt(3, 0, 0, 'skeleton'); const hurt = p.hp; step(1); cast(0, 0.1);
  check('Ctrl+Z takes the hero back to the place and the health', hurt === p.maxHp - 3 && p.hp === p.maxHp && near(p.x, 100) && near(p.y, 134), [hurt, p.hp, p.x, p.y]);
  p = setup({ spells: ['undo'], dummies: [[440, 210]] }); p.hp = 2; step(4.5); p.heal(4); cast(0, 0.1);
  check('and never makes it worse', p.hp === 6, p.hp);

  // --- Hallucination
  p = setup({ spells: ['hallucination'], dummies: [[200, 134], [260, 134, 300, 'knight'], [320, 100]] });
  const knight = s.enemies[1]; cast(0, 0.1); const rat = s.enemies.find((q) => q.constructor !== s.enemies[0].constructor);
  check('the Hallucination turns the most dangerous enemy into a rat', rat?.kind === 'knight' && !s.enemies.includes(knight) && !knight.sprite.visible && rat.hp === 300, [s.enemies.map((q) => q.kind), rat?.hp]);
  p.placeAt(rat.x - 14, rat.y); p.invulnerable = 0; rat.hurt(20, 0, 0, false); step(2);
  check('a rat has no shield, takes more and harms nobody', near(rat.hp, 260) && p.hp === p.maxHp, [rat.hp, p.hp]);
  step(6.2);
  check('then it comes to its senses, with its wounds', s.enemies.includes(knight) && !s.enemies.includes(rat) && knight.sprite.visible && near(knight.hp, 260), [knight.hp]);
  p = setup({ spells: ['hallucination'], dummies: [[260, 134, 30, 'knight']] }); const { kills } = s.stats; cast(0, 0.1); s.enemies[0].hurt(999, 0, 0, false); step(0.3);
  check('a dead rat is a dead knight, and the fight is over', s.stats.kills === kills + 1 && !s.enemies.length && s.room.cleared, [s.stats.kills, s.enemies.length, s.room.cleared]);
  p = setup({ spells: ['hallucination'], dummies: [] }); e = meet('ringer'); while (e.state === 'intro') step(1 / 60); cast(0, 0.1);
  check('a boss only gets dizzy', s.enemies[0] === e && e.state === 'stun', e.state);

  // --- Swap
  p = setup({ spells: ['swap'], dummies: [[260, 180], [150, 60]] }); input.aimX = 260; input.aimY = 173; e = s.enemies[0]; cast(0, 0.05);
  check('the Swap exchanges the hero with the enemy they look at', Math.hypot(p.x - 260, p.y - 180) < 3 && Math.hypot(e.x - 100, e.y - 134) < 3 && e.state === 'stun' && lost(e) > 15, [p.x, p.y, e.x, e.y, e.state]);
  check('and nobody else', near(s.enemies[1].x, 150), s.enemies[1].x);

  p = setup({ spells: ['swap'], dummies: [[460, 220]] }); cast(0, 0.3);
  check('with nobody in reach it keeps its charge', near(p.x, 100) && p.spellReady(0), [p.x, p.spellReady(0)]);

  // --- Double
  p = setup({ spells: ['double'], dummies: [[150, 134]] }); e = s.enemies[0]; delete e.act; cast(0, 0.1); p.placeAt(300, 200); const hp = p.hp; step(3);
  check('enemies go for the Double', s.conjured.double && Math.hypot(e.x - 100, e.y - 134) < 34 && p.hp === hp, [e.x, e.y, p.hp]);
  step(2.1);
  check('which explodes at the end', !s.conjured.double && lost(e) > 50, lost(e));

  // --- Together
  p = setup({ spells: ['firewall', 'stoneEye'], dummies: [[138, 134], [300, 134]] }); cast(0, 0.1); cast(1, 0.1); p.placeAt(100, 200);
  s.enemies.forEach((q) => { q.dead = true; q.destroy(); }); step(0.2);
  check('nothing outlives the fight', s.room.cleared && !s.conjured.walls.length && !s.conjured.eyes.length, [s.conjured.walls.length, s.conjured.eyes.length]);
  return results;
});
await finish(browser, report('Spells', results, errors));
