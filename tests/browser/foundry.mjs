// Checks the fourth floor: channels with molten metal, vents with steam, and the Bellfounder with his ladle, mould and troughs.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, setup, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const until = (test, limit = 12) => { let t = 0; while (!test() && t < limit) { step(1 / 60); t += 1 / 60; } return t; };

  // Two columns of a channel from the top wall to the bottom one
  const lane = Array.from({ length: 24 }, (_, i) => [14 + (i % 2), 2 + Math.floor(i / 2)]);
  const foundry = (things, options) => {
    const p = setup(options);
    s.floor = 3;
    Object.assign(s.room, things);
    s.foundry.build();
    return p;
  };
  // Pictures of the banks: all of them, those in sight, and those that glow
  const banks = () => { const all = s.children.list.filter((o) => /^metal-(side|corner|notch)$/.test(o.texture?.key)), seen = all.filter((o) => o.visible); return [all.length, seen.length, seen.filter((o) => +o.frame.name.slice(1) % 8 < 4).length]; };
  let p = foundry({ channels: lane }, { dummies: [[400, 60]] });
  p.placeAt(60, 200);
  const dry = banks(); until(() => s.foundry.flowing); step(1);
  const bright = banks(); until(() => !s.foundry.flowing); step(0.1);
  const crust = banks(); step(2.5);
  // Twelve tiles on either side of the lane; it runs on under both walls
  check('metal in a channel has a bank on both sides, bright and then dark', dry.join() === '24,0,0' && bright.join() === '24,24,24' && crust.join() === '24,24,0' && banks().join() === '24,0,0', [dry, bright, crust, banks()]);
  // Before the metal comes the bed gets hot: how much of its upper and of its lower half glows
  p = foundry({ channels: lane }, { dummies: [[400, 60]] });
  const pictures = () => s.textures.getTextureKeys().filter((k) => k.startsWith('heat-')), bed = () => {
    const { image, tex } = s.foundry.streams[0].heat, { width, height } = tex.canvas, { data } = tex.context.getImageData(0, 0, width, height), lit = [0, 0];
    for (let i = 0; i < width * height; i++) lit[i < (width * height) / 2 ? 0 : 1] += data[i * 4] * (data[i * 4 + 3] > 0) / (width * height * 128);
    return [image.visible, ...lit.map((n) => Math.round(n * 100))];
  };
  const calm = bed()[0], begins = until(() => bed()[0]); step(0.15); const early = bed(); step(0.4); const half = bed(); step(0.35); const last = bed(), waits = !s.foundry.flowing; until(() => s.foundry.flowing); step(0.05);
  check('a channel gets hot before the metal comes, first below the lion', !calm && begins && waits && early[0] && early[2] > 1 && half[1] > half[2] * 1.15 && last[2] > early[2] * 2 && !bed()[0], [early, half, last, bed()[0]]);
  s.foundry.clear();
  check('nothing of it stays in the memory', pictures().length === 0, pictures());
  p = foundry({ channels: lane }, { dummies: [[400, 60]] }); p.placeAt(60, 200);
  // The pile under the mouth of a lion and the stream that falls on it
  const pile = () => ['metal-pool-2', 'metal-stream'].map((key) => { const o = s.children.list.find((i) => i.texture?.key === key); return o?.visible ? o.frame.name[1] : '-'; });
  const none = pile()[0]; until(() => s.foundry.flowing); step(0.5); const poured = pile(); step(2.6); const sets = pile();
  check('under the mouth of a lion metal piles up, then sets and is gone', none === '-' && poured[0] === '0' && poured[1] !== '-' && sets.join() === '1,-', [none, poured, sets]);
  p = foundry({ channels: lane }, { dummies: [[240, 100]] });
  p.placeAt(240, 160);
  const cold = until(() => s.foundry.flowing), before = [p.hp, s.enemies[0].hp];
  step(1);
  check('metal waits in the wall, then it burns the hero and enemies alike', cold > 1 && before.join() === '10,1000' && p.hp === 9 && s.enemies[0].hp < 1000, [cold, before, p.hp, s.enemies[0].hp]);
  check('the metal throws the hero out of the channel', p.x < 226 || p.x > 254 || !s.foundry.scalds(p.x, p.y - 2), p.x);
  const lasts = until(() => !s.foundry.flowing);
  p.placeAt(240, 160); p.hp = 10; step(0.4);
  check('metal that has set does not burn', lasts > 1 && p.hp === 10, [lasts, p.hp]);
  until(() => s.foundry.flowing);
  check('it comes back again and again', s.foundry.flowing);
  p = foundry({ channels: lane }, { dummies: [[400, 60]] });
  p.takeArtifact('ironBoots'); p.placeAt(240, 160); until(() => s.foundry.flowing); step(1);
  check('iron boots walk over molten metal', s.foundry.scalds(p.x, p.y - 2) && p.hp === p.maxHp, [p.hp, p.x, p.y, s.foundry.flowing]);
  p = foundry({ channels: lane }, { dummies: [[240, 100, 1000, 'casting']] });
  until(() => s.foundry.flowing); step(1);
  check('castings do not mind the metal they are made of', s.enemies[0].hp === 1000 && s.enemies[0].hot, [s.enemies[0].hp, s.enemies[0].hot]);
  p = foundry({ channels: lane }, { dummies: [[240, 100, 1000, 'armless'], [240, 160, 1000, 'headless']] });
  p.placeAt(60, 60); until(() => s.foundry.flowing); step(1);
  check('neither do the failed ones', s.enemies.every((e) => e.hp === 1000), s.enemies.map((e) => e.hp));
  p = foundry({ channels: lane }, { dummies: [[400, 60]] });
  s.room.cleared = true; const quiet = until(() => s.foundry.flowing, 9);
  check('the channels rest after the fight', quiet >= 9, quiet);

  p = foundry({ vents: [[14, 7]] }, { dummies: [[210, 120]] });
  p.placeAt(250, 124);
  const from = [p.x, s.enemies[0].x], still = until(() => s.foundry.vents[0].phase === 'weak') > 0 && near(p.x, from[0]);
  until(() => s.foundry.vents[0].phase === 'shut');
  check('steam pushes everybody away and burns nobody', still && p.x > from[0] + 12 && s.enemies[0].x < from[1] - 4 && p.hp === p.maxHp, [still, from, p.x, s.enemies[0].x, p.hp]);

  /** Enters the hall of the Bellfounder; he is awake and waits for orders. */
  const hall = (options) => {
    p = setup(options);
    s.floor = 3;
    s.startFloor();
    s.enterRoom(s.dungeon.rooms.find((r) => r.kind === 'final'), 'w');
    p.placeAt(60, 134);
    const b = s.boss;
    b.choose = () => {}; b.roam = () => {};
    b.hurt(500, 0, 0, true);
    step(1.7);
    return b;
  };
  let b = hall();
  check('the Bellfounder waits in his own hall, with two full troughs', b.kind === 'founder' && b.hp === b.maxHp && s.room.props.filter((q) => q.kind === 'trough').length === 2, [b.kind, b.hp]);
  b.hurt(100, 0, 0, true);
  check('his shell takes a part of every blow', near(b.maxHp - b.hp, 70), b.maxHp - b.hp);

  // Sparks: whoever starts walking a quarter of a second after the warning is out of them in time
  const sparked = (walks) => {
    p = foundry({}, { dummies: [] }); const e = s.newEnemy('grinder', 200, 134); s.enemies.push(e); p.placeAt(255, 134);
    until(() => e.state === 'windup'); until(() => e.state === 'strike' || e.t < 0.55); input.my = walks ? 1 : 0; until(() => e.state === 'strike'); step(0.5); input.my = 0;
    return p.hp;
  };
  const stays = sparked(false), leaves = sparked(true);
  check('sparks burn whoever stands in them, and can be walked out of', stays === 9 && leaves === 10, [stays, leaves]);

  // The bell that falls
  p = foundry({}, { dummies: [] });
  const bell = s.newEnemy('fallingbell', 200, 134); s.enemies.push(bell); p.hurt = () => false;
  p.placeAt(200, 134); until(() => bell.state === 'recover'); const lying = bell.vulnerable, health = bell.hp;
  bell.hurt(5, 0, 0, false); step(0.5); const stunned = bell.state; bell.hurt(5, 0, 0, false); step(0.5); bell.hurt(5, 0, 0, false);
  check('a bell that has rung lies stunned and takes every blow', lying && stunned === 'stun' && near(health - bell.hp, 15), [lying, stunned, health - bell.hp]);
  delete p.hurt;

  // The ladle
  b = hall(); b.moveTo(120, 134); p.placeAt(330, 134); b.begin('pour', 0.3); step(0.4);
  const clear = !s.foundry.flowing; until(() => s.foundry.flowing); step(0.6);
  check('a ladle pours metal where the hero stood', clear && p.hp === 9, [clear, p.hp]);
  b = hall(); b.moveTo(120, 134); p.placeAt(330, 134); b.begin('pour', 0.3); step(0.8); input.mx = 1; step(0.4); input.mx = 0; until(() => s.foundry.flowing); step(1.5);
  check('whoever walks aside in time is safe', p.hp === 10, [p.hp, p.x]);
  b = hall(); b.moveTo(120, 134); b.hp = b.maxHp * 0.4; p.placeAt(330, 134); b.begin('pour', 0.3); step(0.4); p.placeAt(60, 200);
  until(() => s.foundry.flowing); until(() => !s.foundry.flowing); step(2.4);
  check('in a rage slag gets up from the second strip', /^founder(,apprentice){1,2}$/.test(s.enemies.map((e) => e.kind).join()), s.enemies.map((e) => e.kind));

  b = hall(); b.moveTo(120, 134); p.placeAt(330, 134); b.begin('pour', 0.3); step(0.6); b.hp = 1; b.hurt(5, 0, 0, true);
  for (let t = 0; t < 4; t += 0.1) { p.placeAt(330, 134); step(0.1); }
  check('what his ladles still hold stays in them when he falls', p.hp === 10 && !s.foundry.streams.length, [p.hp, s.foundry.streams.length]);
  b = hall(); b.moveTo(120, 134); p.placeAt(330, 134); b.begin('pour', 0.3); step(0.4); p.placeAt(60, 200); until(() => s.foundry.flowing); step(0.2);
  b.hp = 1; b.hurt(5, 0, 0, true); step(0.05); const set = !s.foundry.flowing; p.placeAt(330, 60); step(0.3); const safe = p.hp; step(4);
  check('nothing is left of its banks', banks()[0] === 0, banks());
  check('and metal that flows sets at once', set && safe === 10 && !s.foundry.streams.length, [set, safe, s.foundry.streams.length]);

  // The mould
  const cast = (act, away) => {
    b = hall(); b.moveTo(120, 134); p.placeAt(330, 134); b.begin('mould', 0.3); step(0.7);
    if (away) { input.mx = 1; step(0.5); input.mx = 0; }
    until(() => s.hazards.moulds.some((m) => m.caught) || !s.hazards.moulds.length, 3);
    const caught = s.hazards.moulds.some((m) => m.caught), at = [p.x, p.y];
    if (caught && act) act();
    until(() => !s.hazards.moulds.length, 4);
    return [caught, p.hp, at];
  };
  let [caught, hp] = cast(null, true);
  check('the mould closes on nobody who has left', !caught && hp === 10, [caught, hp]);
  [caught, hp] = cast();
  check('whoever stays inside is cast: a whole heart', caught && hp === 8, [caught, hp]);
  [caught, hp] = cast(() => { for (let i = 0; i < 5; i++) { input.attackPressed = true; step(1 / 60); input.attackPressed = false; step(0.1); } });
  check('five strokes from inside break the mould', caught && hp === 10, [caught, hp]);
  [caught, hp] = cast(() => { for (let i = 0; i < 5; i++) { input.dodgePressed = true; step(0.2); } });
  check('so does shaking it with dodges', caught && hp === 10, [caught, hp]);
  b = hall(); b.hp = b.maxHp * 0.4; b.moveTo(120, 134); p.placeAt(330, 134); b.begin('mould', 0.3); b.chain = 1; until(() => s.hazards.holds, 3);
  let most = 0; for (let t = 0; t < 2.4; t += 0.1) { step(0.1); most = Math.max(most, s.hazards.moulds.length); }
  check('in a rage no second mould closes on whoever still sits in the first', most === 1, most);
  for (const weapon of ['axe', 'daggers', 'spear', 'bow', 'crossbow', 'chakram', 'staff', 'tome', 'orbs']) {
    b = hall({ weapon }); b.moveTo(120, 134); p.placeAt(330, 134); b.begin('mould', 0.3);
    until(() => s.hazards.moulds.some((m) => m.caught), 4);
    input.attackHeld = input.attackPressed = true; let t = 0; while (s.hazards.moulds.length && t < 4) { step(1 / 60); input.attackPressed = false; t += 1 / 60; } input.attackHeld = false;
    check(`${weapon}: holding attack is enough to get out`, p.hp === p.maxHp, [p.hp, p.maxHp, t]);
  }

  // The leap and the troughs
  b = hall(); b.moveTo(240, 100); p.placeAt(240, 180); b.begin('leap', 0.5); step(0.5);
  p.placeAt(240, 180); step(0.72);
  check('the hammer lands on whoever stays: a whole heart', p.hp === 8 && Math.abs(b.y - 180) < 3, [p.hp, b.y]);
  b = hall(); b.moveTo(240, 100); p.placeAt(240, 180); b.begin('leap', 0.5); step(0.55); p.placeAt(60, 60); step(0.64);
  check('a leap can be escaped after it begins', p.hp === 10 && b.state === 'recover', [p.hp, b.state]);
  b = hall(); b.moveTo(240, 100); p.takeArtifact('banana'); s.trinkets.peels = []; p.placeAt(240, 200); p.dodge?.(); step(0.02);
  const peel = { x: 240, y: 150, image: s.add.image(240, 150, 'banana') }; s.trinkets.peels = [peel]; b.begin('leap', 0.5); step(0.5); step(0.4);
  check('nobody slips on a peel in the air', b.state !== 'stun' && s.trinkets.peels.length === 1, [b.state, s.trinkets.peels.length]);

  // The wave after the leap: he lands at (240, 134), the hero stands somewhere and then moves
  const shaken = ({ at, then, rage, leap }) => {
    b = hall(); b.moveTo(240, 80); if (rage) b.hp = b.maxHp * 0.4; b.chain = 0; p.placeAt(240, 134); b.begin('leap', 0.5); step(0.5);
    p.placeAt(...at); until(() => s.hazards.quakes.length, 2); s.hazards.zones.forEach((z) => { z.x = z.y = -99; });
    const count = s.hazards.quakes.length, told = p.hp;
    if (then) p.placeAt(...then);
    if (leap) { until(() => { const [q] = s.hazards.quakes; return Math.hypot(p.x - q.x, p.y - 3 - q.y) - q.front < 14; }, 3); input.mx = -1; input.dodgePressed = true; step(1 / 60); input.mx = 0; }
    step(3.4);
    return { lost: 10 - p.hp, count, told: 10 - told, left: s.hazards.quakes.length };
  };
  const front = shaken({ at: [330, 134] });
  check('a wave runs through the floor to where the hero stood: half a heart, once', front.count === 1 && front.told === 0 && front.lost === 1 && !front.left, front);
  const far = shaken({ at: [330, 134], then: [440, 150] });
  check('it gets wider and reaches the wall', far.lost === 1, far);
  const beside = shaken({ at: [330, 134], then: [300, 200] }), behind = shaken({ at: [330, 134], then: [180, 134] });
  check('nobody is hurt beside it or behind him', beside.lost === 0 && behind.lost === 0, [beside, behind]);
  const through = shaken({ at: [330, 134], leap: true });
  check('a dodge goes through its front', through.lost === 0, through);
  const three = shaken({ at: [330, 134], rage: true }), gap = shaken({ at: [330, 134], then: [330, 172], rage: true }), wing = shaken({ at: [330, 134], then: [310, 200], rage: true });
  check('in a rage there are three narrow ones with room between them', three.count === 3 && three.lost === 1 && gap.lost === 0 && wing.lost === 1, [three, gap, wing]);
  const tub = s.room.props.find((q) => q.kind === 'trough');
  const cover = shaken({ at: [(tub.c + 2) * 16, 200], then: [(tub.c + 2) * 16, tub.r * 16 + 24] }), open = s.hazards.quakes.length;
  hall(); s.hazards.quake('founder', (tub.c + 2) * 16, tub.r * 16 - 40, Math.PI / 2, { delay: 0.1, speed: 150, halfArc: 0.45, damage: 1 }); p.placeAt((tub.c + 2) * 16, tub.r * 16 + 26); step(2.5);
  check('a trough stops the wave', p.hp === 10 && !open && cover.count === 1, [p.hp, cover]);
  check('the picture of the floor stays whole after slabs have been cut out of it', (setup(), s.children.list.find((o) => o.texture?.key === 'room').frame.name === '__BASE'), '');
  const dip = () => { b = hall(); b.moveTo(240, 134); p.placeAt((tub.c + 3.4) * 16 + 4, tub.r * 16 + 10); b.begin('leap', 0.5); step(0.5); p.placeAt(240, 60); step(0.75); };
  /** Where the clouds stand, seen from the middle of the water in the nearest trough. */
  const feet = () => { const all = s.children.list.filter((o) => o.texture?.key === 'steam' && o.originY === 1); return all.map((o) => b.troughs.map((t) => [Math.abs(o.x - t.x), Math.abs(o.y - (t.image.y - 19.5))]).sort((m, n) => m[0] - n[0])[0]); };
  const wet = (list) => list.length > 0 && list.every(([dx, dy]) => dx < 22 && dy < 4);
  hall(); step(3); const mist = feet();
  dip(); step(0.4); const jets = feet(); dip();
  check('mist and steam rise from the water, not from the wood', wet(mist) && wet(jets) && jets.length > mist.length, [mist, jets]);
  check('lured to a trough he lands in the water and kneels, and no wave runs', b.state === 'stun' && p.hp === 10 && b.kneels > 0 && !s.hazards.quakes.length, [b.state, p.hp, b.kneels]);
  let was = b.hp; b.hurt(100, 0, 0, true);
  check('the quenched shell lets more through', near(was - b.hp, 150), was - b.hp);
  step(2.4); was = b.hp; b.hurt(100, 0, 0, true);
  check('and stays cracked after he gets up', b.state !== 'stun' && b.cracked > 4 && near(was - b.hp, 150) && b.pose === 14, [b.state, b.cracked, was - b.hp, b.pose]);
  step(5.2); was = b.hp; b.hurt(100, 0, 0, true);
  check('until the metal closes over it', near(was - b.hp, 70) && b.pose !== 14, [was - b.hp, b.pose]);
  dip(); step(2.6); b.moveTo(240, 134); p.placeAt((tub.c + 3.4) * 16 + 4, tub.r * 16 + 10); b.begin('leap', 0.5); step(1.25);
  check('an empty trough does not cool him', b.kneels <= 0, b.kneels);

  // Helpers and the end
  b = hall();
  const seen = new Set();
  for (let i = 0; i < 25; i++) { s.pending = []; s.callHelpers(true); s.pending.forEach((q) => { seen.add(q.kind); q.rune.destroy(); }); }
  s.pending = [];
  check('he calls failed castings and slag', [...seen].sort().join() === 'apprentice,armless,headless', [...seen]);
  b.hp = 1; b.hurt(5, 0, 0, true); step(3);
  check('he leaves an empty bell behind, aside from the stairs', s.room.cleared && !s.boss, [s.room.cleared]);
  for (let i = 0; i < 8 && s.choice; i++) { s.pick(0); step(0.6); }
  p.placeAt(240, 134); step(0.1); s.interact(); step(0.2);
  check('the stairs after the Bellfounder win the run', s.finished === 'won', s.finished);
  return out;
});
await finish(browser, report('The Foundry', results, errors));
