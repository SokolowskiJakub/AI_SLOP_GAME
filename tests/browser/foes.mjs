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
  k = s.enemies[0]; delete k.knight; k.dir = Math.PI; k.cooldown = 9;
  s.player.placeAt(225, 134); step(0.15);
  const late = Math.cos(k.dir);
  step(1.6);
  check('the shield turns towards the hero, but slowly', late < 0 && Math.cos(k.dir - k.angleToPlayer()) > 0.95, [late, k.dir]);

  // Spitter
  let p = setup({ dummies: [[200, 134, 1000, 'spitter']] });
  let e = s.enemies[0]; delete e.spitter; e.cooldown = 0;
  for (let i = 0; i < 240 && !s.hazards.active.length; i++) step(1 / 60);
  check('the spitter lobs bile at the hero', s.hazards.active.length === 1 && Math.hypot(s.hazards.active[0].x - p.x, s.hazards.active[0].y - p.y) < 20, s.hazards.active.length);
  e.spitter = () => {};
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
  e = s.enemies[0]; delete e.spitter; e.cooldown = 0;
  for (let i = 0; i < 240 && !s.hazards.active.length; i++) step(1 / 60);
  e.spitter = () => {};
  const zone = s.hazards.active[0], start = zone.glob?.image.x;
  step(0.4);
  const top = zone.glob?.image.y, moved = Math.abs(zone.glob?.image.x - start);
  step(0.5);
  check('bile flies in an arc, then becomes a puddle', top < 125 && moved > 20 && !zone.glob && zone.puddle?.active, [top, moved, !!zone.glob]);

  /** One live enemy next to the hero, ready to attack; waits until it does. */
  const live = (kind, x, wait = 'strike', y = 134) => {
    p = setup({ dummies: [[x, y, 1000, kind], [400, 200]] });
    e = s.enemies[0]; delete e[kind]; e.cooldown = 0;
    for (let i = 0; i < 300 && e.state !== wait; i++) step(1 / 60);
    return e;
  };
  // Two of them at the mouth of a gap one tile wide, between two statues and a pit
  p = setup({ dummies: [[357, 210, 1000, 'host'], [358, 196, 1000, 'spitter']] });
  s.grid.set(21, 11, true); s.grid.set(21, 13, true); for (const r of [9, 10]) for (const c of [22, 23, 24]) s.grid.dig(c, r);
  s.enemies.forEach((q) => { delete q[q.kind]; q.cooldown = 99; }); p.placeAt(329, 155); s.flowT = 0; step(2.5);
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
  e.weaver = () => {};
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
  delete e.drowner; e.cooldown = 0;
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
  e.toller = () => {};
  step(0.7);
  check('the ring of a hand bell hurts', p.hp === 9, p.hp);
  live('toller', 160, 'recover');
  e.toller = () => {};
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
    e = s.enemies[0]; delete e[kind]; e.cooldown = 0;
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

  // Drawings: six poses each and a walk for those on two legs, eyes over the darkness that follow the figure
  const kinds = ['skeleton', 'cultist', 'ghoul', 'spitter', 'knight', 'skitter', 'host', 'weaver', 'drowner', 'toller', 'prism'];
  // Cultist Eye keeps the eyes visible at any distance
  setup({ relics: ['eye'], dummies: kinds.map((kind, i) => [150 + (i % 6) * 40, 100 + Math.floor(i / 6) * 60, 1000, kind]) });
  step(0.1);
  const bad = [];
  for (const f of s.enemies) {
    const names = f.sprite.texture.getFrameNames();
    const legs = ['skeleton', 'cultist', 'spitter', 'knight', 'host', 'toller'].includes(f.kind);
    if (names.length !== (legs ? 14 : 6)) bad.push(`${f.kind} ${names.length} frames`);
    for (const [state, pose] of [['windup', 'f3'], ['strike', 'f4'], ['stun', 'f5'], ['move', 'f0']]) {
      f.anim = 0; f.enter(state, 9); f.moving = false; f.draw(0); f.drawOverlay(s.overlay);
      // A drowner moves with only its head above the water
      if (f.sprite.frame.name !== (f.kind === 'drowner' && state === 'move' ? 'f1' : pose)) bad.push(`${f.kind} ${state} ${f.sprite.frame.name}`);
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
