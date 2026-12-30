// Checks bosses and floors: attacks, charging into a rock, helpers, the boon after the fight, stairs and the end of the run.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, setup } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  /** Bright, chalky pixels where the keys are drawn on the floor. */
  const chalk = () => {
    const c = document.createElement('canvas'), room = s.textures.get('room').getSourceImage();
    c.width = 72; c.height = 26;
    const ctx = c.getContext('2d');
    ctx.drawImage(room, 332, 284, 72, 26, 0, 0, 72, 26);
    const px = ctx.getImageData(0, 0, 72, 26).data;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] > 130 && px[i + 1] > 120) n++;
    return n;
  };
  const words = () => s.roomObjects.filter((o) => o.type === 'Text').length, atStart = chalk();
  check('the keys are drawn on the floor where a run begins', s.floor === 0 && s.room.kind === 'start' && atStart > 200 && !words(), atStart);
  /** Enters the arena of the given floor; the boss is awake and waits for orders. */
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
  check('a boss cannot be hurt during its entrance', b.hp === b.maxHp && b.state === 'move', [b.hp, b.state]);
  // Frost: half as long as for others, and it does not matter whether the entrance is over
  const held = () => { let t = 0; while (b.frozen && t < 10) { step(1 / 60); t += 1 / 60; } return t; };
  [p, b] = arena(0); s.freezeRoom(8); const awake = held();
  p = setup(); s.floor = 0; s.startFloor(); s.enterRoom(s.dungeon.rooms.find((r) => r.kind === 'final'), 'w'); b = s.boss; b.choose = () => {}; b.roam = () => {};
  step(0.3); s.freezeRoom(8); const early = b.frozen; step(1.4); const caught = b.frozen, entering = held();
  check('Winter Breath holds a boss for 4 s, also when cast during its entrance', Math.abs(awake - 4) < 0.1 && !early && caught && entering > 2.8 && entering < 3.6, [awake, early, caught, entering]);
  [p, b] = arena(0);
  check('the arena is closed behind a boss gate', s.room.doors && !s.room.cleared && s.dungeon.rooms.filter((r) => r.bossDoor).length === 1);
  b.x = 240; b.y = 134; p.placeAt(270, 134); b.begin('swing', 0.6); step(0.8);
  check('a close swing takes a heart', p.hp === 8, p.hp);
  [p, b] = arena(0);
  p.placeAt(150, 134); b.x = 240; b.y = 134; b.begin('swing', 0.6); step(0.8);
  check('the swing does not reach from afar', p.hp === 10, p.hp);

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
  check('the bell ring hurts a hero standing still', toll(false) === 9, p.hp);
  check('a dodge gets through the ring', toll(true) === 10, p.hp);

  [p, b] = arena(0);
  p.placeAt(60, 134); b.begin('fan', 0.3); step(0.35);
  check('the fan has five orbs', s.shots.list.length === 5, s.shots.list.length);
  b.hp = b.maxHp * 0.4; s.shots.list.forEach((q) => { q.dead = true; }); step(0.1); b.begin('fan', 0.1); step(0.15);
  check('seven orbs when raging', s.shots.list.length === 7, s.shots.list.length);

  // In a rage the bell rings twice. The second wave has to be announced like the first one, and nothing else may happen in between
  [p, b] = arena(0);
  b.hp = b.maxHp * 0.4; b.calls = []; p.placeAt(100, 134); delete b.choose;
  const waves = [], signs = [];
  let begun = '';
  const { ring } = s.hazards, real = b.begin;
  s.hazards.ring = (...a) => { waves.push(+s.stats.time.toFixed(2)); signs.push(begun); return ring.apply(s.hazards, a); };
  b.begin = function (attack, time) { begun = attack; return real.call(this, attack, time); };
  // The first of the attacks from afar is the bell
  const { random } = Math; Math.random = () => 0; b.attack = 'swing'; b.cooldown = 0; step(1 / 60); Math.random = random;
  for (let i = 0; i < 400 && waves.length < 2; i++) { p.hp = 10; step(1 / 60); }
  delete s.hazards.ring; delete b.begin;
  check('both waves of a raging bell are announced', waves.length === 2 && signs.join() === 'toll,toll' && Math.abs(waves[1] - waves[0] - 1.6) < 0.15, [waves, signs]);

  [p, b] = arena(0);
  delete b.choose; b.hp = b.maxHp * 0.6; b.cooldown = 0; step(1.2);
  check('a wounded boss calls for help', s.pending.length + s.enemies.length > 1, [s.pending.length, s.enemies.length]);
  step(1.5);
  const helpers = s.enemies.length;
  p.hurt = () => false;
  s.boss.hp = 1; s.boss.hurt(5, 0, 0, true); step(0.5);
  check('killing the boss removes helpers and opens the gate', helpers > 1 && !s.enemies.length && !s.boss && s.room.cleared, [helpers, s.enemies.length]);
  step(3);
  check('one of three boons waits after the fight', s.choiceKind === 'boss' && s.choice?.length === 3, [s.choiceKind, s.choice]);
  const boon = s.choice[0]; s.pick(0); step(0.2);
  check('the boon is added to upgrades, artifacts or transformations', p.upgrades.get(boon) === 1 || p.artifacts.has(boon) || p.forms.has(boon), boon);
  for (let i = 0; i < 6 && s.choice; i++) { s.pick(0); step(0.6); }
  // Back to the arena: the stairs are still there
  const last = s.room, door = Object.entries(last.doors)[0];
  s.enterRoom(s.dungeon.rooms[door[1]], null); step(0.1);
  if (!s.room.cleared) { s.enemies.forEach((e) => e.destroy()); s.enemies = []; s.pending.forEach((q) => q.rune.destroy()); s.pending = []; s.waves = []; step(0.2); }
  s.enterRoom(last, door[0]); step(0.1);
  check('the stairs also wait after coming back', !!s.stairs);
  const before = s.seenPlans.length; p.hp = 2; p.placeAt(240, 134); step(0.1);
  s.interact(); step(1.3);
  check('the stairs lead to a lower floor and do not heal', s.floor === 1 && s.room.kind === 'start' && p.hp === 2, [s.floor, p.hp]);
  check('lower floors do not explain the keys again', chalk() < 20 && !words(), chalk());
  check('rooms from higher floors do not come back', new Set(s.seenPlans).size === s.seenPlans.length && s.seenPlans.length > before, s.seenPlans.length);
  delete p.hurt;

  // Ghoul Mother
  [p, b] = arena(1);
  const rock = s.room.props.find((q) => q.kind === 'rock' && q.c > 15 && q.r < 8);
  b.x = rock.c * 16 - 60; b.y = rock.r * 16 + 11; p.placeAt(b.x + 40, 220); b.begin('charge', 0.3);
  b.dir = 0; b.track = () => {}; step(1);
  check('charging into a rock breaks it and stuns the boss', rock.gone && b.state === 'stun', [rock.gone, b.state]);
  const hp = b.hp; b.hurt(20, 0, 0, false);
  check('a stunned boss takes more damage', Math.abs(hp - b.hp - 30) < 0.1, hp - b.hp);
  [p, b] = arena(1);
  b.x = 380; p.placeAt(100, 134); b.begin('spit', 0.3); step(1.6);
  check('bile under the feet hurts and leaves a puddle', p.hp === 9 && s.hazards.active.length === 3, [p.hp, s.hazards.active.length]);
  step(5.5);
  check('puddles disappear', s.hazards.active.length === 0);

  // The Sleeper
  [p, b] = arena(2);
  b.x = 240; b.y = 134; p.placeAt(60, 200); b.begin('spiral', 0.3); step(1.5);
  check('the spiral fires many orbs', s.shots.list.length > 12, s.shots.list.length);
  [p, b] = arena(2);
  b.x = 300; p.placeAt(100, 134); b.begin('rift', 0.3); step(1.6);
  check('rifts hurt a hero standing still', p.hp < 10, p.hp);
  [p, b] = arena(2);
  b.begin('rift', 0.3); input.mx = 1; const start = p.hp; step(2.4); input.mx = 0;
  check('rifts miss a running hero', p.hp === start, p.hp);
  let thrown = 0;
  // The orbs are only counted here, so that nothing but the beam can hurt.
  const gaze = (x, y, act = () => {}, rage = false) => {
    [p, b] = arena(2);
    thrown = 0; b.orb = () => thrown++;
    if (rage) b.hp = b.maxHp * 0.4;
    b.x = 400; b.y = 60; p.placeAt(x, y + 3); b.begin('gaze', 1);
    for (let i = 0; i < 350; i++) { act(s.hazards.gaze); step(1 / 60); input.mx = input.my = 0; }
    return p.hp;
  };
  check('the Gaze burns a hero standing still', gaze(180, 170) === 9, p.hp);
  check('the eye shuts after the Gaze', !s.hazards.gaze && b.state !== 'strike', b.state);
  check('the Sleeper throws single orbs during the Gaze', thrown >= 4 && thrown <= 6, thrown);
  check('the raging Gaze has two beams, and the second one comes too', gaze(240, 60, () => {}, true) < 10, p.hp);
  const post = s.room.props.find((q) => q.kind === 'statue' && q.c === 9 && q.r === 6), sx = post.c * 16 + 8, sy = post.r * 16 + 8, far = Math.hypot(sx - 240, sy - 128);
  check('a statue gives cover from the Gaze', gaze(sx + ((sx - 240) / far) * 20, sy + ((sy - 128) / far) * 20) === 10, p.hp);
  let through = 0;
  check('a dodge gets through the beam', gaze(180, 170, (g) => {
    if (!g?.burning) return;
    const dx = p.x - g.x, dy = p.y - 3 - g.y, d = Math.hypot(dx, dy), gap = Math.sin((Math.atan2(dy, dx) - g.rays[0].angle) * g.sign) * d;
    if (gap > 0 && gap < 16 && !through) { through = 1; Object.assign(input, { mx: (dy / d) * g.sign, my: (-dx / d) * g.sign, dodgePressed: true }); }
  }) === 10 && through, [p.hp, through]);
  const seen = new Set();
  for (let i = 0; i < 25; i++) { s.pending = []; s.callHelpers(true); s.pending.forEach((q) => { seen.add(q.kind); q.rune.destroy(); }); }
  s.pending = [];
  check('the Sleeper calls different humans, and nothing else', seen.size === 5 && [...seen].every((k) => ['skeleton', 'cultist', 'knight', 'drowner', 'toller'].includes(k)), [...seen]);
  [p, b] = arena(1);
  s.callHelpers(true); const pack = s.pending.map((q) => q.kind); s.pending.forEach((q) => q.rune.destroy()); s.pending = [];
  check('the Ghoul Mother calls ghouls', pack.join() === 'ghoul,ghoul', pack);
  check('bones lie all over her arena', ['beastheap', 'ribcage', 'bonenest', 'giantskull'].every((k) => s.room.props.some((q) => q.kind === k)) && s.room.props.length > 34 && s.room.decals.length > 20, s.room.props.map((q) => q.kind));
  // Only a wave that hurts may look like one
  const rings = [];
  for (const floor of [0, 1, 2, 3]) {
    [p, b] = arena(floor); const { nova } = s.fx; s.fx.nova = (x, y, r) => rings.push([floor, r]); s.boss.hp = 1; s.boss.hurt(5, 0, 0, true); s.fx.nova = nova;
    if (!s.boss?.dead && s.boss) rings.push([floor, 'alive']);
  }
  check('no ring runs out of a dying boss', !rings.length, rings);
  [p, b] = arena(2);
  let left = 0; const drop = s.dropLoose; s.dropLoose = function (...a) { left++; return drop.apply(this, a); };
  s.boss.hp = 1; s.boss.hurt(5, 0, 0, true); step(3); s.dropLoose = drop;
  check('a boss leaves two things', left === 2, left);
  for (let i = 0; i < 8 && s.choice; i++) { s.pick(0); step(0.6); }
  s.growth = null; p.placeAt(240, 134); step(0.1); s.interact(); step(2);
  check('the stairs after the Sleeper lead to the Foundry', !s.finished && s.floor === 3 && s.room.kind === 'start', [s.finished, s.floor]);
  return out;
});
await finish(browser, report('Bosses and floors', results, errors));
