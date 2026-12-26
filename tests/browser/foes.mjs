// Checks enemies that need more than running up and hitting: the knight's shield and the spitter's bile, plus poses and eyes of all enemies.
import { installArena, report } from './arena.mjs';
import { finish, openGame } from './open.mjs';

const { browser, page, errors } = await openGame();
await page.mouse.click(960, 800);
await page.waitForFunction(() => window.__game.scene.getScene('game').stats?.time > 0.3);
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

  // Drawings: six poses each, eyes over the darkness that follow the figure
  const kinds = ['skeleton', 'cultist', 'ghoul', 'spitter', 'knight'];
  // Cultist Eye keeps the eyes visible at any distance
  setup({ relics: ['eye'], dummies: kinds.map((kind, i) => [180 + i * 30, 134, 1000, kind]) });
  step(0.1);
  const bad = [];
  for (const f of s.enemies) {
    const names = f.sprite.texture.getFrameNames();
    if (names.length !== 6) bad.push(`${f.kind} ${names.length} frames`);
    for (const [state, pose] of [['windup', 'f3'], ['strike', 'f4'], ['stun', 'f5'], ['move', 'f0']]) {
      f.anim = 0; f.enter(state, 9); f.moving = false; f.draw(0); f.drawOverlay(s.overlay);
      if (f.sprite.frame.name !== pose) bad.push(`${f.kind} ${state} ${f.sprite.frame.name}`);
      const seen = f.eyes.alpha > 0.9 && f.eyes.frame.name === pose && f.eyes.x === f.sprite.x && f.eyes.depth > 9000;
      if (seen !== (state !== 'stun')) bad.push(`${f.kind} ${state} eyes`);
    }
  }
  check('every enemy has its poses and glowing eyes', !bad.length, bad);
  Object.assign(input, { mx: 1, dodgePressed: true });
  step(0.05);
  check('the hero rolls while dodging', s.player.sprite.frame.name === 'f5' && s.player.sprite.angle !== 0, s.player.sprite.frame.name);
  input.mx = 0;
  step(0.4);
  check('and stands up after it', s.player.sprite.angle === 0 && s.player.sprite.originY === 1, s.player.sprite.angle);
  return out;
});
await finish(browser, report('Enemies', results, errors));
