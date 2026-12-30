// Checks enemies that need more than running up and hitting: shield, bile, leaps, eggs, webs, diving, bells and beams, plus poses and eyes of all enemies.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, setup, attack, lost, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);

  // The knight faces the hero from the right, so hits fly to the right (angle 0) and its shield points left
  const knight = (dir, weapon) => {
    setup({ dummies: [[124, 134, 1000, 'knight']], weapon });
    s.enemies[0].dir = dir;
    return s.enemies[0];
  };
  let k = knight(Math.PI);
  attack(0.2);
  check('the shield stops most of a frontal hit', near(lost(k), 2), lost(k));
  k = knight(0);
  attack(0.2);
  check('a hit from behind deals full damage', near(lost(k), 10), lost(k));
  k = knight(Math.PI, 'axe');
  attack(0.5);
  check('a heavy hit breaks the guard and stuns', k.state === 'stun' && near(lost(k), 15.6), [k.state, lost(k)]);
  const before = lost(k);
  k.hurt(10, 0, 0, false);
  check('a stunned knight does not block', near(lost(k) - before, 10), lost(k) - before);
  // The guard is back up, but the next heavy blow comes too soon to break it again
  const again = (wait) => { const had = lost(k); k.dir = Math.PI; k.state = 'move'; step(wait); k.dir = Math.PI; k.hurt(10, 0, 0, true); return [k.state, lost(k) - had]; };
  k.enter('move', 0);
  const [held, through] = again(0.3), [later] = again(3);
  check('a guard that was just broken holds the next blow, and a later one breaks it again', held === 'move' && near(through, 6) && later === 'stun', [held, through, later]);
  k = knight(Math.PI);
  k.freeze(2); k.hurt(10, 0, 0, false);
  check('a frozen knight does not block', near(lost(k), 20), lost(k));
  // Walking around: the shield turns slower than the hero runs past
  setup({ dummies: [[200, 134, 1000, 'knight']] });
  k = s.enemies[0]; delete k.act; k.dir = Math.PI; k.cooldown = 9;
  s.player.placeAt(225, 134); step(0.15);
  const late = Math.cos(k.dir);
  step(1.6);
  check('the shield turns towards the hero, but slowly', late < 0 && Math.cos(k.dir - k.angleToPlayer()) > 0.95, [late, k.dir]);

  // Spitter
  let p = setup({ dummies: [[200, 134, 1000, 'spitter']] });
  let e = s.enemies[0]; delete e.act; e.cooldown = 0;
  for (let i = 0; i < 240 && !s.hazards.active.length; i++) step(1 / 60);
  check('the spitter lobs bile at the hero', s.hazards.active.length === 1 && Math.hypot(s.hazards.active[0].x - p.x, s.hazards.active[0].y - p.y) < 20, s.hazards.active.length);
  e.act = () => {};
  check('the bile gives time to step away', p.hp === 10, p.hp);
  step(1);
  check('bile hurts a hero standing still', p.hp === 9, p.hp);

  const burst = (x) => {
    p = setup({ dummies: [[160, 134, 5, 'spitter'], [400, 200]] });
    s.enemies[0].hurt(10, 0, 0, false);
    p.placeAt(x, 134);
    step(0.5);
    const calm = p.hp;
    step(0.6);
    return [calm, p.hp];
  };
  const close = burst(150), far = burst(100);
  check('a dead spitter swells and bursts', close[0] === 10 && close[1] === 8, close);
  check('its burst does not reach far', far[1] === 10, far);
  check('nothing is left after the burst', s.hazards.active.length === 0, s.hazards.active.length);

  // The way the bile flies: from the mouth, in an arc, and nothing is left of it after landing
  setup({ dummies: [[200, 134, 1000, 'spitter']] });
  e = s.enemies[0]; delete e.act; e.cooldown = 0;
  for (let i = 0; i < 240 && !s.hazards.active.length; i++) step(1 / 60);
  e.act = () => {};
  const zone = s.hazards.active[0], start = zone.glob?.image.x;
  step(0.4);
  const top = zone.glob?.image.y, moved = Math.abs(zone.glob?.image.x - start);
  step(0.5);
  check('bile flies in an arc, then becomes a puddle', top < 125 && moved > 20 && !zone.glob && zone.puddle?.active, [top, moved, !!zone.glob]);

  /** One live enemy next to the hero, ready to attack; waits until it does. */
  const live = (kind, x, wait = 'strike', y = 134) => {
    p = setup({ dummies: [[x, y, 1000, kind], [400, 200]] });
    e = s.enemies[0]; delete e.act; e.cooldown = 0;
    for (let i = 0; i < 300 && e.state !== wait; i++) step(1 / 60);
    return e;
  };
  // Two of them at the mouth of a gap one tile wide, between two statues and a pit
  p = setup({ dummies: [[357, 210, 1000, 'host'], [358, 196, 1000, 'spitter']] });
  s.grid.set(21, 11, true); s.grid.set(21, 13, true); for (const r of [9, 10]) for (const c of [22, 23, 24]) s.grid.dig(c, r);
  s.enemies.forEach((q) => { delete q.act; q.cooldown = 99; }); p.placeAt(329, 155); s.flowT = 0; step(2.5);
  check('two enemies do not hold each other in a narrow gap', s.enemies.some((q) => q.x < 345), s.enemies.map((q) => [Math.round(q.x), Math.round(q.y)]));

  live('skitter', 145);
  step(0.4);
  check('a skitter leaps at the hero', p.hp === 9, p.hp);
  live('skitter', 145); p.placeAt(200, 38); e.x = 201; e.y = 38;
  step(0.8);
  check('a skitter also bites a hero who stands against a wall', p.hp === 9, p.hp);
  live('skitter', 145, 'windup');
  e.hurt(1, 0, 0, false);
  check('any hit stops its leap', e.state === 'recover', e.state);

  setup({ dummies: [[160, 134, 5, 'host'], [400, 200]] });
  s.enemies[0].hurt(10, 0, 0, false);
  step(0.3);
  const eggs = s.pending.length;
  step(1);
  check('two spiders crawl out of a dead host', eggs === 2 && s.enemies.filter((q) => q.kind === 'skitter').length === 2, [eggs, s.enemies.length]);

  live('weaver', 190, 'recover');
  e.act = () => {};
  step(0.9);
  const from = p.x;
  input.mx = -1; input.my = 0.2; step(0.25);
  const slow = from - p.x;
  check('a web hurts a little and slows the hero down', p.hp === 9 && s.hazards.webs.length === 1 && slow < 14 && slow > 2, [p.hp, s.hazards.webs.length, slow]);
  Object.assign(input, { mx: 1, my: 0, dodgePressed: true });
  step(0.3);
  const free = p.x;
  step(0.25);
  check('a dodge tears the web', s.hazards.webs.length === 0 && p.x - free > 18, [s.hazards.webs.length, p.x - free]);
  input.mx = input.my = 0;

  p = setup({ dummies: [[180, 134, 1000, 'drowner'], [400, 200]] });
  e = s.enemies[0];
  e.hurt(50, 0, 0, true);
  const under = lost(e);
  delete e.act; e.cooldown = 0;
  for (let i = 0; i < 300 && e.state !== 'windup'; i++) step(1 / 60);
  e.hurt(50, 0, 0, false);
  check('a drowner cannot be hit under the floor, only after it comes up', under === 0 && near(lost(e), 50) && Math.abs(e.x - p.x) < 30, [under, lost(e), e.x]);
  step(1);
  check('it grabs and then stays up for a while', p.hp === 8 && e.state === 'recover' && e.vulnerable, [p.hp, e.state]);
  p.placeAt(420, 60); p.hurt = () => false;
  for (let i = 0; i < 200 && e.state !== 'move'; i++) step(1 / 60);
  e.chase = () => {};
  step(4.6);
  check('it comes up for air far from the hero', e.vulnerable && e.state === 'recover', e.state);
  delete p.hurt;

  live('toller', 160, 'recover');
  e.act = () => {};
  step(0.7);
  check('the ring of a hand bell hurts', p.hp === 9, p.hp);
  live('toller', 160, 'recover');
  e.act = () => {};
  for (let i = 0; i < 60 && s.hazards.active[0].r < 48; i++) step(1 / 60);
  Object.assign(input, { mx: 1, dodgePressed: true });
  step(0.6);
  input.mx = 0;
  check('a dodge goes through the ring', p.hp === 10, p.hp);

  live('prism', 220, 'recover');
  check('a crystal hits a hero standing still', p.hp === 9, p.hp);
  live('prism', 220, 'windup');
  while (e.t > 0.3) step(1 / 60);
  input.my = 1; step(0.4); input.my = 0;
  check('its beam misses a hero who steps aside in the last moment', p.hp === 10 && e.state === 'recover', [p.hp, e.state]);

  // Heavy blows, five a second for fifteen seconds: whoever is hit staggers again and again, but strikes back in between.
  // Every blow also freezes the world for a moment, so a stagger looks longer than it is. Those who shoot rest longer between attacks.
  const beaten = {};
  for (const kind of ['skeleton', 'cultist', 'spitter', 'skitter', 'host', 'weaver', 'toller', 'prism', 'mimic']) {
    p = setup({ dummies: [[kind === 'skeleton' || kind === 'host' ? 118 : 150, 134, 1e6, kind]] });
    p.hurt = () => false;
    e = s.enemies[0]; delete e.act; e.cooldown = 0;
    let struck = 0, reeled = 0, was = e.state, off = false, longest = 0, held = 0;
    for (let i = 0; i < 900; i++) {
      if (i % 12 === 0) e.hurt(1, 0, 0, true);
      step(1 / 60);
      if (was === 'windup' && e.state !== 'windup' && !e.staggered) struck++;
      if (e.staggered && !off) reeled++;
      off = e.staggered; was = e.state;
      held = off ? held + 1 / 60 : 0; longest = Math.max(longest, held);
    }
    delete p.hurt;
    beaten[kind] = [struck, reeled, +longest.toFixed(2)];
  }
  check('nobody can be kept off balance for ever', Object.entries(beaten).every(([kind, [struck, reeled, longest]]) => struck >= (['skeleton', 'skitter', 'host', 'mimic'].includes(kind) ? 4 : 1) && reeled >= 5 && longest < 0.9), beaten);
  p = setup({ dummies: [[118, 134]] });
  e = s.enemies[0];
  e.hurt(1, 0, 0, true); step(0.1);
  const left = e.t;
  e.hurt(1, 0, 0, false); e.hurt(1, 0, 0, true);
  check('a blow during a stagger neither shortens it nor makes it longer', e.staggered && Math.abs(e.t - left) < 0.02, [left, e.t]);

  // The screen: how far the picture jumps, in pixels of a 1920 px view, while something goes on for the given time
  const jumps = (sec, first) => {
    const camera = s.cameras.main, at = () => { camera.preRender(); return [...camera.matrixCombined.matrix].slice(4, 6); }, still = (camera.shakeEffect.reset(), at()), seen = [];
    first();
    for (let i = 0; i < sec * 60; i++) { step(1 / 60); const [x, y] = at(); seen.push(Math.max(Math.abs(x - still[0]), Math.abs(y - still[1]))); }
    return seen;
  };
  const peak = (list) => Math.max(...list);
  p = setup({ dummies: [[118, 134]] }); step(1);
  const blow = jumps(0.3, () => s.enemies[0].hurt(20, 0, 0, true));
  check('a heavy hit does not shake the screen', peak(blow) === 0, peak(blow));
  const pain = jumps(0.6, () => p.hurt(1, 200, 134, 'skeleton'));
  check('a lost heart shakes it a little, fades out and stops', peak(pain) >= 4 && peak(pain) <= 9 && peak(pain.slice(18)) === 0, [peak(pain), peak(pain.slice(18))]);
  step(2);
  s.shake('slam');
  const weaker = jumps(0.3, () => s.shake('thud')), stronger = jumps(0.3, () => s.shake('blast'));
  check('a weaker shake waits its turn, a stronger one does not', peak(weaker) === 0 && peak(stronger) > 3, [peak(weaker), peak(stronger)]);

  // --- Enemies with ways of their own: src/game/foes ---
  const until = (test, limit = 600) => { let i = 0; while (!test() && i++ < limit) step(1 / 60); return i < limit; };
  /** One of them alone in an empty room with a hero who has health to spare. */
  const meet = (kind, x = 190, y = 134, more = [], opts = {}) => {
    p = setup({ dummies: [[x, y, 1000, kind], ...more], ...opts });
    p.hp = p.maxHp = 20;
    e = s.enemies[0]; delete e.act; e.cooldown = 0;
    return e;
  };

  meet('flyingbook'); until(() => s.shots.list.length);
  check('a flying book throws a fan of five pages', s.shots.list.length === 5 && s.shots.list.every((q) => q.look === 'page'), s.shots.list.length);
  step(1.2);
  check('the page in the middle hits a hero who stands still', p.hp === 19, p.hp);
  meet('flyingbook'); until(() => s.shots.list.length); p.placeAt(100, 121); step(1.2);
  check('there is room between the pages', p.hp === 20, p.hp);
  meet('flyingbook', 300); s.grid.set(12, 7, true); s.grid.set(12, 8, true); s.grid.set(12, 6, true); s.grid.set(12, 9, true); e.cooldown = 9;
  let above = false; for (let i = 0; i < 400; i++) { step(1 / 60); above ||= s.grid.solidAt(e.x, e.y - 3) && e.sprite.depth > e.y; }
  check('it flies over the furniture', above && e.x < 230, [above, e.x]);
  e.x = 20; e.y = 40; e.step(-99, -99); const corner = [e.x, e.y]; e.step(999, 999);
  check('but never out of the room', corner[0] >= 16 && corner[1] >= 32 && e.x <= 464 && e.y <= 224, [corner, e.x, e.y]);

  meet('librarian', 190, 134, [], { spells: ['frost'] }); until(() => s.hazards.hushes.length); e.act = () => {};
  const mute = s.hazards.hushes[0];
  check('the librarian lays a circle under the hero, and it does not hurt at once', mute && Math.hypot(mute.x - p.x, mute.y - p.y) < 8 && p.hp === 20, p.hp);
  step(1.1); check('it hurts whoever is inside when it closes', p.hp === 19, p.hp);
  p.placeAt(mute.x, mute.y); step(0.1);
  const charges = p.spellCharge[0]; window.arena.cast(0, 0.3);
  check('no spell can be cast in the silence', p.spellCharge[0] === charges && !s.enemies[0].frozen && s.hazards.deaf, [p.spellCharge[0], charges]);
  p.placeAt(mute.x - 60, mute.y); step(0.2); window.arena.cast(0, 0.3);
  check('outside it works again', p.spellCharge[0] < charges && s.enemies[0].frozen && !s.hazards.deaf, p.spellCharge[0]);
  step(5); check('the silence ends', s.hazards.hushes.length === 0 && p.hp === 19, [s.hazards.hushes.length, p.hp]);

  meet('mourner', 160); step(1.5);
  check('a stone mourner does not move while the hero looks at her', e.x === 160 && p.hp === 20, [e.x, p.hp]);
  input.aimX = 0; step(0.3); const crept = e.x;
  check('she comes when the hero looks away', crept < 145, crept);
  until(() => e.state === 'windup'); input.aimX = 400; step(0.2);
  check('a look stops her blow', e.state === 'move' && p.hp === 20, [e.state, p.hp]);
  input.aimX = 0; step(1.6); check('and behind the back she strikes', p.hp === 18, p.hp);
  meet('mourner', 160); e.hurt(5, 0, 0, false); step(0.4);
  check('a blow wakes her for a moment', e.x < 145, e.x);
  const woke = e.x; step(1.5); const then = e.x; step(0.5);
  check('and then she is stone again', e.x === then || p.hp < 20, [woke, then, e.x]);

  meet('lamplighter', 170, 134, [[150, 134]]); s.enemies.forEach((q) => { q.cooldown = 99; }); step(1.2);
  const mate = s.enemies[1];
  mate.hurt(20, 0, 0, false); e.hurt(20, 0, 0, false);
  check('whoever stands in the light of a lamplighter takes half of a blow, but not he himself', near(lost(mate), 10) && near(lost(e), 20), [lost(mate), lost(e)]);
  step(1 / 60); mate.hurt(20, 0, 0, false);
  check('a blow puts his light out for a moment', near(lost(mate), 30), lost(mate));
  p.hurt = () => false;
  check('he plants the lantern and the light grows', until(() => e.busy === 'plant' && e.reach > 80, 900), [e.busy, e.reach]);
  check('it does not count as an attack', !e.attacking);
  delete p.hurt; mate.hp = 1; mate.hurt(9, 0, 0, false); until(() => e.busy === 'fear', 400);
  check('alone he is afraid', e.busy === 'fear' && !e.covers(e), e.busy);
  check('and then he fights', until(() => e.state === 'windup'), e.state);
  e.hp = 1; e.hurt(9, 0, 0, false); const oil = [...s.hazards.flames];
  p.placeAt(oil[0].x, oil[0].y); const whole = p.hp; step(0.9);
  check('his broken lantern sets the floor on fire', oil.length >= 4 && p.hp === whole - 1 && s.toll.has('lamplighter'), [oil.length, p.hp]);

  meet('boneroller'); until(() => s.hazards.balls.length); e.act = () => {};
  step(0.8); check('a ball of bones runs the hero over and breaks', p.hp === 18 && !s.hazards.balls.length, [p.hp, s.hazards.balls.length]);
  meet('boneroller', 190, 134, [[300, 134], [420, 134]]); until(() => s.hazards.balls.length); e.act = () => {};
  let ball = s.hazards.balls[0]; p.placeAt(100, 200); s.enemies[1].x = 130; step(0.6);
  check('it hurts other enemies too', near(lost(s.enemies[1]), 24), lost(s.enemies[1]));
  until(() => Math.cos(ball.dir) > 0, 200); const back = Math.cos(ball.dir) > 0; until(() => e.state === 'stun', 200);
  check('it comes back from the wall and stuns the beetle', back && e.state === 'stun' && near(lost(e), 24), [back, e.state, lost(e)]);
  meet('boneroller', 190, 134, [[260, 134]]); until(() => s.hazards.balls.length); e.act = () => {};
  [ball] = s.hazards.balls; ball.x = 118; ball.y = 134; ball.owner = null; e.x = 160;
  attack(0.15); step(0.5);
  check('a swing bats the ball away, and it does no more harm to the hero', ball.batted && p.hp === 20 && near(lost(e), 30), [ball.batted, p.hp, lost(e)]);
  meet('boneroller'); p.hurt = () => false; let most = 0, seconds = 0;
  until(() => s.hazards.balls.length); [ball] = s.hazards.balls;
  until(() => { most = Math.max(most, s.hazards.balls.length); return !s.hazards.balls.length; }, 1200);
  until(() => { seconds += 1 / 60; return s.hazards.balls.length; }, 900); delete p.hurt;
  check('the beetle gathers a new ball only after the last one has broken', most === 1 && seconds > 2.4 && s.hazards.balls[0] !== ball, [most, seconds]);

  meet('tombmoth', 150); until(() => e.sits); step(0.4);
  const dim = p.visionRadius; e.hurt(50, 0, 0, true);
  check('a tomb moth sits down on the lantern, darkens it and cannot be hit there', e.sits && dim < 40 && lost(e) === 0 && p.hp === 20, [e.sits, dim, lost(e), p.hp]);
  step(4.6); check('after a while it bites', p.hp === 19 && e.sits, [p.hp, e.sits]);
  step(1); Object.assign(input, { mx: 1, dodgePressed: true }); step(0.1); input.mx = 0;
  check('a dodge throws it to the ground', !e.sits && e.state === 'stun', e.state);
  step(0.5); check('and the light comes back', p.visionRadius > dim * 1.9, p.visionRadius);
  e.hurt(50, 0, 0, false); check('there it can be hit', near(lost(e), 50), lost(e));

  meet('jellyfish', 150, 100, [[150, 170, 1000, 'jellyfish']]); delete s.enemies[1].act; s.enemies[1].cooldown = 0;
  p.hurt = () => false; const wired = until(() => s.enemies.every((q) => q.state === 'strike'), 1200); delete p.hurt;
  const [one, two] = s.enemies, gap = one.offLine(two);
  step(0.2); check('two jellyfish take the hero between them and let a current run', wired && gap < 20 && p.hp === 19, [wired, gap, p.hp]);
  one.hurt(5, 0, 0, true); step(0.1);
  check('a heavy blow to one of them breaks it', two.state === 'recover', two.state);
  two.hp = 1; two.hurt(9, 0, 0, false); p.hurt = () => false;
  check('a single one only stings', until(() => one.state === 'strike', 1200) && !one.wired && Math.hypot(one.x - p.x, one.y - p.y) < 34, [one.state, one.wired]);
  delete p.hurt;

  meet('anchorman', 200); until(() => e.anchor); step(0.5);
  check('an anchor hits the hero and pulls them in', p.hp === 19 && p.x > 103 && e.anchor?.now === 'held', [p.hp, p.x, e.anchor?.now]);
  until(() => e.smashing); step(0.75);
  check('whoever does not get away takes the blow', p.hp === 17, p.hp);
  meet('anchorman', 200); until(() => e.anchor?.now === 'held'); step(0.1);
  Object.assign(input, { mx: -1, dodgePressed: true }); step(0.3); input.mx = 0;
  check('a dodge tears the hero away', e.state === 'recover' && p.x < 100 && !e.smashing, [e.state, p.x]);
  meet('anchorman', 200); until(() => e.anchor); p.placeAt(100, 200); step(0.5);
  check('an anchor that misses holds him for a while', e.anchor?.now === 'stuck' && p.hp === 20, e.anchor?.now);
  const spot = e.x; step(0.6); check('he cannot walk before it is back', e.x === spot, [spot, e.x]);

  // --- The Foundry ---
  meet('bellowsman', 170); until(() => e.state === 'windup'); check('the bellows-man breathes in before he blows', p.x === 100 && e.sprite.frame.name === 'f0' || e.pose === 3, e.pose);
  until(() => e.state === 'strike'); step(0.7);
  check('his breath pushes the hero away without harm', p.x < 72 && p.hp === 20, [p.x, p.hp]);
  until(() => e.state === 'recover'); const full = lost(e); e.hurt(10, 0, 0, false);
  check('out of breath he takes more', near(lost(e) - full, 14), lost(e) - full);
  meet('bellowsman', 126); until(() => e.state === 'strike'); step(0.1); check('close to the pipes it burns', p.hp === 19, p.hp);
  meet('bellowsman', 170, 134, [[140, 134, 1000, 'casting']]); s.enemies[1].hot = false; until(() => e.state === 'strike'); step(0.2);
  check('hot air makes a cold casting glow again', s.enemies[1].hot);

  meet('casting', 125); Object.assign(e, { hot: true, left: 99 }); const soft = lost(e); e.hurt(10, 0, 0, false); const warm = lost(e) - soft;
  e.glow(false); e.hurt(10, 0, 0, false); const hard = lost(e) - soft - warm; e.hurt(10, 0, 0, true);
  check('a casting is soft while it glows and hard when it is cold', near(warm, 12.5) && near(hard, 3.5) && near(lost(e) - soft - warm - hard, 7), [warm, hard, lost(e)]);
  meet('casting', 125); Object.assign(e, { hot: true, left: 99 }); until(() => e.state === 'strike'); step(0.05);
  check('a glowing one strikes quickly and sets the floor on fire', p.hp === 19 && s.hazards.flames.length === 1, [p.hp, s.hazards.flames.length]);
  meet('casting', 125); Object.assign(e, { hot: false, left: 99 }); until(() => e.state === 'strike'); step(0.05);
  check('a cold one strikes hard', p.hp === 18 && !s.hazards.flames.length, p.hp);
  meet('casting', 300); Object.assign(e, { hot: true, left: 0.1 }); step(0.2); const half = [e.hot, e.sprite.frame.name]; step(0.5);
  check('it changes in front of the eyes of the hero', half[0] && half[1] === 'f1' && !e.hot && e.sprite.texture.key === 'casting-cold' && e.eyes.texture.key === 'casting-cold-eyes', [half, e.sprite.texture.key]);
  e.ignite(); const lit = e.hot; e.freeze(0.2); check('fire makes it glow and ice puts it out', lit && !e.hot && !e.burnT, [lit, e.hot]);

  meet('fallingbell', 160); e.cooldown = 0.6; step(0.1); e.hurt(50, 0, 0, true); s.freezeRoom(0);
  meet('fallingbell', 160); e.cooldown = 0.6; step(0.1); e.hurt(50, 0, 0, true);
  check('a bell up there cannot be hit', !e.vulnerable && !e.solid && lost(e) === 0 && e.sprite.alpha < 0.05 && e.shadow.visible, [lost(e), e.sprite.alpha]);
  until(() => e.state === 'recover'); step(0.1);
  check('it falls on the hero and holds them', p.hp === 19 && e.grip !== null && e.vulnerable, [p.hp, e.grip]);
  input.mx = 1; step(0.4); const caught = Math.abs(p.x - e.x); attack(0.3); step(0.4); input.mx = 0;
  check('a blow rings it and sets the hero free', caught < 2 && e.state === 'stun' && Math.abs(p.x - e.x) > 10, [caught, e.state, p.x - e.x]);
  until(() => e.state === 'move' && e.up === 1); check('then it goes up again', !e.vulnerable);
  meet('fallingbell', 130, 134, [[150, 160]]); until(() => e.state === 'windup'); step(0.45); p.placeAt(100, 200); until(() => e.state === 'recover'); step(0.05);
  check('it misses a hero who runs away from its shadow', p.hp === 20 && e.grip === null, p.hp);
  e.hurt(5, 0, 0, false); step(0.05); check('its sound stuns the others', s.enemies[1].state === 'stun', s.enemies[1].state);
  meet('fallingbell', 300); step(0.1); e.freeze(1); check('ice brings it down', e.vulnerable && !e.up);

  meet('grinder', 150); until(() => e.state === 'strike'); step(0.3); check('sparks of a grinder hurt', p.hp === 19, p.hp);
  p.placeAt(e.x + 30, e.y); p.hp = 20; step(0.25); check('whoever gets behind him is safe for a while', p.hp === 20, p.hp);
  until(() => e.state === 'recover'); const jam = lost(e); e.hurt(10, 0, 0, false);
  check('then his stone jams, and he takes more', e.pose === 5 && near(lost(e) - jam, 13), [e.pose, lost(e) - jam]);
  p.placeAt(400, 200); e.hp = 1; e.hurt(9, 0, 0, false); check('his stone rolls away on its own', s.hazards.balls.length === 1 && s.hazards.balls[0].image.texture.key === 'grindstone');

  meet('smith', 200, 134, [[185, 134]]); const pal = s.enemies[1]; p.placeAt(60, 60); check('the smith works on the others', until(() => pal.forged, 900), pal.forged);
  step(0.05); const sign = pal.badge?.visible; p.placeAt(pal.x, pal.y); p.hurt(1, pal.x, pal.y, 'skeleton'); step(0.3);
  check('the next blow of whoever he has worked on is harder, and only that one', sign && p.hp === 18 && !pal.forged && !pal.badge.visible, [sign, p.hp, pal.forged]);
  pal.hp = 1; pal.hurt(9, 0, 0, false); check('alone he hides behind the anvil, then fights', until(() => e.busy === 'fear', 300) && until(() => e.state === 'windup', 600), e.state);

  meet('meltpot', 180); until(() => s.hazards.active.length); e.act = () => {}; const drops = s.hazards.active.length; step(1.3);
  check('a crucible spits three drops around the hero', drops === 3 && p.hp === 19 && s.hazards.active.every((z) => z.puddle?.texture.key === 'metal-puddle'), [drops, p.hp]);
  meet('meltpot', 300); e.hp = 1; e.hurt(9, 0, 0, false); check('killed, it spills the rest', s.hazards.active.length === 1);

  meet('apprentice', 150); until(() => e.state === 'strike'); step(0.35); check('a slag apprentice leaps', p.hp === 19, p.hp);
  p.hurt = () => false; until(() => !e.hot, 900); delete p.hurt; const crisp = lost(e); e.hurt(10, 0, 0, false);
  check('it cools down, and then it is brittle', !e.hot && near(lost(e) - crisp, 16) && e.sprite.texture.key === 'apprentice-cold', lost(e) - crisp);
  meet('armless', 140); until(() => e.state === 'strike'); step(0.3); check('a casting without arms strikes with its head', p.hp === 19, p.hp);
  meet('headless', 160); e.cooldown = 99; step(0.5); p.placeAt(160, 60); const heard = e.steps[0].x; step(0.3);
  check('one without a head goes where the hero was', heard === 100 && e.steps[0].x === 100, [heard, e.steps[0]]);
  meet('headless', 116); until(() => e.grip !== null); input.mx = -1; step(0.5); input.mx = 0;
  check('it holds whoever it catches', p.hp === 19 && Math.hypot(p.x - e.x, p.y - e.y) < 18, [p.hp, p.x - e.x]);
  Object.assign(input, { mx: -1, dodgePressed: true }); step(0.25); input.mx = 0; check('until they dodge', e.grip === null && e.x - p.x > 25, e.x - p.x);

  // Everybody falls with the boss, also those whom nothing can reach at that moment
  meet('drowner', 200); s.enemies[0].crumble();
  check('whoever hides under the floor falls with the boss too', s.enemies[0].dead);

  // Signs of attacks, caught as the rectangles they are drawn with
  {
    const drawn = (e) => { const all = [], gfx = new Proxy({}, { get: (_, name) => (...a) => { if (name === 'fillRect') all.push(a); return gfx; } }); e.drawOverlay(gfx); return all; };
    const signOf = (kind, x, share, props = []) => {
      setup({ dummies: [[x, 134, 1000, kind]] }); s.room.props = props; s.player.placeAt(400, 134);
      const [e] = s.enemies; e.barT = 0; e.dir = 0; e.enter('windup', 1); e.t = share; return [e, drawn(e)];
    };
    let [w, marks] = signOf('knight', 200, 0.3);
    const far = Math.max(...marks.map(([x, y, wide]) => Math.hypot(x + wide - w.x, y - w.cy - 2)));
    check('the sign of a swing reaches exactly as far as the swing', Math.abs(far - 34) < 2, far);
    check('and is drawn in whole pixels of the floor', marks.length > 40 && marks.every((r) => r.every(Number.isInteger)), marks.find((r) => !r.every(Number.isInteger)));
    [w, marks] = signOf('ghoul', 200, 0.1);
    const open = Math.max(...marks.map(([x, , wide]) => x + wide));
    [w, marks] = signOf('ghoul', 420, 0.1);
    const shut = Math.max(...marks.map(([x, , wide]) => x + wide));
    check('the sign of a charge is as long as the charge, but ends at a wall', Math.abs(open - 341) < 4 && shut <= 468, [open, shut]);
    [w] = signOf('flyingbook', 200, 0.3);
    const loose = w.pages.filter((q) => q.visible).length;
    w.enter('move', 0); w.draw(0);
    check('pages work loose from a book before it throws them, and are gone afterwards', loose === 5 && w.pages.every((q) => !q.visible), loose);
    [w] = signOf('anchorman', 200, 0.3);
    const chain = (d) => { w.anchor = { x: w.x + d, y: w.y - 11, far: d, now: 'out' }; w.draw(0); return w.links.filter((l) => l.visible).length; };
    const [short, long] = [chain(40), chain(120)];
    w.vanish(true);
    check('the chain of the anchor has a link for every piece of the way', short >= 2 && long > short + 8 && w.links.every((l) => !l.visible), [short, long]);
  }

  // Drawings: six poses each and a walk for those on two legs, eyes over the darkness that follow the figure
  const kinds = ['skeleton', 'cultist', 'ghoul', 'spitter', 'knight', 'skitter', 'host', 'weaver', 'drowner', 'toller', 'prism', 'flyingbook', 'librarian', 'mourner', 'lamplighter', 'boneroller', 'tombmoth', 'jellyfish', 'anchorman', 'bellowsman', 'casting', 'grinder', 'smith', 'meltpot', 'apprentice', 'armless', 'headless'];
  // Cultist Eye keeps the eyes visible at any distance
  setup({ relics: ['eye'], dummies: kinds.map((kind, i) => [150 + (i % 7) * 40, 80 + Math.floor(i / 7) * 60, 1000, kind]) });
  step(0.1);
  const bad = [];
  for (const f of s.enemies) {
    const names = f.sprite.texture.getFrameNames();
    const legs = ['skeleton', 'cultist', 'spitter', 'knight', 'host', 'toller', 'lamplighter', 'anchorman', 'bellowsman', 'casting', 'smith'].includes(f.kind);
    if (names.length !== (legs ? 14 : 6)) bad.push(`${f.kind} ${names.length} frames`);
    for (const [state, pose] of [['windup', 'f3'], ['strike', 'f4'], ['stun', 'f5'], ['move', 'f0']]) {
      f.anim = 0; f.enter(state, 9); f.moving = false; f.draw(0); f.drawOverlay(s.overlay);
      // A drowner moves with only its head above the water, and a moth has wings folded in a leap
      if (f.sprite.frame.name !== (f.kind === 'drowner' && state === 'move' ? 'f1' : f.kind === 'tombmoth' && state === 'strike' ? 'f3' : pose)) bad.push(`${f.kind} ${state} ${f.sprite.frame.name}`);
      const seen = f.eyes.alpha > 0.9 && f.eyes.frame.name === f.sprite.frame.name && f.eyes.x === f.sprite.x && f.eyes.depth > 9000;
      if (seen !== (state !== 'stun')) bad.push(`${f.kind} ${state} eyes`);
    }
  }
  check('every enemy has its poses and glowing eyes', !bad.length, bad);
  Object.assign(input, { mx: 1, dodgePressed: true });
  step(0.05);
  check('the hero rolls while dodging', s.player.sprite.frame.name === 'f3' && s.player.sprite.angle !== 0, s.player.sprite.frame.name);
  input.mx = 0;
  step(0.4);
  check('and stands up after it', Math.abs(s.player.sprite.angle) < 1 && s.player.sprite.originY === 1, s.player.sprite.angle);
  return out;
});
await finish(browser, report('Enemies', results, errors));
