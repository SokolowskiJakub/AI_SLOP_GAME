// Checks the Witch and the Cleric: the gate that grows in the arena, both rooms, prices, all forty things and all fourteen curses.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { game, s, input, step, guest, attack, lost, near } = window.arena;
  // A room without dummies counts as cleared and would drop random loot in the middle of a check.
  const setup = (relics = [], dummies = [], { weapon, spells, curses = [] } = {}) => {
    const p = window.arena.setup({ dummies, weapon, spells });
    p.mods.luck = -9;
    curses.forEach((c) => p.takeCurse(c));
    relics.forEach((r) => p.takeArtifact(r));
    return p;
  };
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const strike = (e, damage = 10, heavy = false) => s.player.strike(e, damage, 0, 0, heavy);
  const WALK = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }, WAY = { n: [240, 40], s: [240, 222], w: [22, 134], e: [458, 134] }, DOOR = { n: [240, 19], s: [240, 231], w: [8, 128], e: [472, 128] };
  const leave = (dir) => { s.player.placeAt(...WAY[dir]); [input.mx, input.my] = WALK[dir]; step(0.8); input.mx = input.my = 0; step(0.3); };
  let p;

  // --- Who comes, and when
  p = setup();
  const come = (floor, unhurt, lean) => {
    const found = { witch: 0, cleric: 0 };
    for (let seed = 1; seed <= 600; seed++) { Object.assign(s, { floor, lean, growth: null, flawless: unhurt }); s.room.seed = seed * 7919; s.expectGuest(); if (s.growth) found[s.growth.kinds[0]]++; }
    s.growth = null;
    return found;
  };
  const usual = come(1, false, 0), clean = come(1, true, 0), bloody = come(1, false, 0.25), kind = come(1, false, -0.25), devout = come(1, false, -2), all = (f) => (f.witch + f.cleric) / 600;
  check('nobody comes after the first and the last boss', all(come(0, true, 0)) === 0 && all(come(3, true, 0)) === 0 && all(come(2, true, 0)) > 0.6);
  check('half of the bosses let somebody in, three quarters when they took no heart', Math.abs(all(usual) - 0.5) < 0.07 && Math.abs(all(clean) - 0.75) < 0.07, [usual, clean]);
  check('blood draws the Witch, mercy the Cleric, and both can always come', Math.abs(usual.witch - usual.cleric) < 60 && bloody.witch > bloody.cleric * 2 && kind.cleric > kind.witch * 2 && bloody.cleric > 20 && kind.witch > 20 && devout.witch > 8 && devout.cleric > devout.witch * 5, [usual, bloody, kind, devout]);

  const sided = ['witch', 'cleric'].map((who) => { s.friend = who; const found = [-0.25, 0, 0.25].map((lean) => come(1, false, lean)); s.friend = null; return found.every((f) => f[who === 'witch' ? 'cleric' : 'witch'] === 0 && Math.abs(f[who] / 600 - 0.5) < 0.07); });
  check('whoever has a friend among them never sees the other one, and no gate is lost', sided.every(Boolean), sided);

  p = setup(); const shows = (floor) => { s.floor = floor; return Math.round(s.guestChance * 100); }, floors = [0, 1, 2, 3].map(shows);
  s.floor = 1; const den0 = s.dungeon.rooms.find((r) => r.kind === 'final'); s.enterRoom(den0, null); const hopeful = s.guestChance; step(3); p.invulnerable = 0; p.hurt(1, 0, 0, 'ringer'); const spoiled = s.guestChance;
  check('the screen shows the chance of a gate, and it falls with the first heart lost to the boss', floors.join() === '0,50,50,0' && hopeful === 0.75 && spoiled === 0.5, [floors, hopeful, spoiled]);

  // --- The gate
  /** How far the red cloth of an arena reaches to both sides from the middle of a gate, and whether it lies in the passage too. */
  const carpet = (dir) => {
    const { canvas, context } = s.roomTex, k = canvas.width / 480, long = dir === 'n' || dir === 's', reach = 24;
    const red = (away, across, shade = 2) => {
      const x = long ? 240 + across : dir === 'w' ? away : 480 - away, y = long ? (dir === 'n' ? away : 240 - away) : 128 + across;
      const [r, g, b] = context.getImageData(Math.floor((x + 0.25) * k), Math.floor((y + 0.25) * k), 1, 1).data;
      return r > g * shade && r > b * shade * 0.75 && r > 30;
    };
    const cloth = Array.from({ length: reach * 2 }, (_, i) => i - reach).filter((across) => Array.from({ length: 12 }, (_, i) => red(long ? 46 + i : 100 + i, across)).filter(Boolean).length > 3);
    return [-cloth[0], cloth[cloth.length - 1] + 1, [0, 1, 2].some((i) => red((dir === 'n' ? 29 : 13) - i, i, 1.3))];
  };
  for (const dir of ['n', 'e', 'w', 's']) {
    const who = dir === 'e' || dir === 's' ? 'cleric' : 'witch', { den, room, dir: grown } = guest(who, { inside: false, dir });
    check(`the gate grows on the free side and lets the hero in and out (${dir})`, grown === dir && room.kind === who && !s.grid.solidAt(...DOOR[dir]) && (() => {
      leave(dir);
      const inside = s.room === room && room.cleared && s.host?.kind === who;
      leave(Object.keys(room.doors)[0]);
      return inside && s.room === den && !s.grid.solidAt(...DOOR[dir]);
    })(), [grown, s.room.kind]);
    const laid = Object.keys(den.doors).map((d) => [d, carpet(d)]);
    check(`every carpet lies in the middle of its gate and goes into it (${dir})`, laid.length === 2 && laid.every(([d, [from, to, inside]]) => Math.abs(from - to) <= 1 && inside), laid);
  }
  let { den } = guest('witch', { inside: false });
  delete den.doors.n; delete den.guests; s.dungeon.rooms.pop(); s.enterRoom(den, null);
  s.boonReady = true; s.levelDelay = 0; s.growth = { kinds: ['witch'], t: -0.7 };
  step(2); const waited = !den.guests && !!s.choice; s.pick(0); step(0.4); const early = !!den.guests; step(1); const half = den.guests && s.grid.solidAt(...DOOR.n); step(1.5);
  check('it waits until the power of the boss is chosen, and opens only when it is whole', waited && !early && half && !s.grid.solidAt(...DOOR.n), [waited, early, half]);

  // --- The Witch
  let q = guest('witch'); p = s.player;
  const goods = () => s.pickups.filter((k) => k.spot.kind === 'artifact'), stand = (k) => { s.player.placeAt(k.spot.x, k.spot.y + 6); step(0.05); };
  check('she has three different things, each with a price', new Set(goods().map((k) => k.spot.id)).size === 3 && goods().every(({ spot: { cost, offer } }) => !offer && (cost.curse ? !cost.hearts : cost.hearts > 0)), goods().map((k) => k.spot.cost));
  check('there are no enemies, no torches and no fog around her', q.room.cleared && !s.torches.length && s.mist === 0, [s.torches.length, s.mist]);
  let [a, b, c] = goods();
  Object.assign(a.spot, { id: 'giantbone', cost: { hearts: 1 } }); stand(a);
  const shown = [a, b, c].map((k) => Number(k.label.visible)), sign = s.prompt.text; p.hp = p.maxHp; s.interact(); step(0.1);
  check('a heart pays for a thing, for ever, and the rest can still be bought', p.has('giantbone') && p.maxHp === 8 && p.hp === 8 && goods().length === 2 && sign.includes('heart'), [sign, p.maxHp, goods().length]);
  check('only the nearest thing is described', shown.join() === '1,0,0', shown);
  stand(b); const later3 = s.prompt.text;
  check('before the first bargain she says what it costs with the Cleric, and then no more', sign.includes('the Cleric will never') && !later3.includes('Cleric') && s.friend === 'witch', [sign, later3, s.friend]);
  Object.assign(b.spot, { id: 'broom', cost: { curse: 'rust' } }); stand(b); s.interact(); step(0.1);
  check('a curse pays too', p.has('broom') && p.cursed('rust') && p.maxHp === 8, [...p.curses]);
  Object.assign(c.spot, { id: 'signature', cost: { hearts: 2 } }); p.maxHp = 4; p.hp = 4; stand(c); s.interact(); step(0.1);
  const kept = !p.has('signature') && p.maxHp === 4; p.maxHp = 6; s.interact(); step(0.1);
  check('she never takes the last heart', kept && p.has('signature') && p.maxHp === 2, [kept, p.maxHp]);
  const prices = new Set(); let twice = false;
  for (let seed = 1; seed <= 90; seed++) {
    q = guest('witch', { inside: false }); q.room.seed = seed * 331; s.enterRoom(q.room, Object.keys(q.room.doors)[0]);
    const own = goods().map((k) => k.spot.cost.curse).filter(Boolean);
    twice ||= new Set(own).size !== own.length;
    own.forEach((id) => prices.add(id));
    if (seed === 90) { const before = goods().map((k) => k.spot.id).join(); s.enterRoom(q.den, 'n'); s.enterRoom(q.room, 's'); check('her goods wait for the hero to come back', before === goods().map((k) => k.spot.id).join(), before); }
  }
  check('any curse may be the price, and never the same one twice', prices.size === 14 && !twice, [...prices]);

  // --- The Cleric
  q = guest('cleric'); p = s.player;
  const gifts = goods(), free = gifts.length === 3 && gifts.every((k) => k.spot.offer && !k.spot.cost);
  stand(gifts[1]); const wish = gifts[1].spot.id, vow = s.prompt.text, stranger = s.friend; s.interact(); step(0.1); const alone = goods().length; step(3);
  check('he gives away one thing and asks for nothing', free && p.has(wish) && p.maxHp >= 10 && alone === 0, [wish, alone]);
  check('looking around binds nobody, taking does', vow.includes('the Witch will never') && stranger === null && s.friend === 'cleric', [vow, stranger, s.friend]);
  const him = () => s.props.imageOf('cleric'); const out1 = him().spot.dark; s.enterRoom(q.den, 'n'); s.enterRoom(q.room, 's'); step(0.2);
  check('then his candle goes out, and stays out', out1 && him().spot.dark && s.pickups.length === 0, [out1]);

  // --- What they say
  const said = () => (s.host ?? s.shop).chatter.speech, words = () => (said().speaking ? said().words.text : ''), talkers = {};
  for (const [name, enter] of [['witch', () => guest('witch')], ['cleric', () => guest('cleric')], ['shop', () => { setup(); const room = s.dungeon.rooms.find((r) => r.kind === 'shop'); room.locked = false; s.enterRoom(room, null); s.player.placeAt(100, 200); step(0.5); return { room, den: s.dungeon.rooms[0] }; }]]) {
    const { room, den: outside } = enter(), hello = words(), heard = new Set();
    for (let i = 0; i < 60; i++) { step(1); if (words() && words() !== hello) heard.add(words()); }
    s.enterRoom(outside, null); s.enterRoom(room, null); step(0.1); const again = words(); s.enterRoom(outside, null); s.player.hp = 1; s.enterRoom(room, null); step(0.1); const weak = words(); s.player.hp = 9;
    talkers[name] = [hello, [...heard], again, weak];
  }
  check('all three greet the hero, then have something to say from time to time', Object.values(talkers).every(([hello, heard]) => hello && heard.length >= 3 && heard.length <= 7), talkers);
  check('and notice who comes back and who can hardly stand', Object.values(talkers).every(([hello, , again, weak]) => new Set([hello, again, weak]).size === 3 && again && weak), talkers);
  s.player.coins = 99; const cushion = s.pickups.find((k) => k.spot.kind !== 'artifact'); cushion.spot.kind = 'key'; stand(cushion); s.interact(); const thanks = words(); step(0.1); s.player.coins = 0; stand(s.pickups[0]); s.interact();
  check('the shopkeeper has a word on a purchase and on an empty purse', thanks && words() && words() !== thanks, [thanks, words()]);
  q = guest('witch'); [a] = goods(); a.spot.cost = { hearts: 1 }; stand(a); const before = words(); s.interact(); const praise = words(); q = guest('cleric'); [a] = goods(); stand(a); s.interact(); const farewell = words();
  check('so have the Witch and the Cleric when a thing is taken', praise && praise !== before && farewell, [before, praise, farewell]);

  // --- The map
  q = guest('witch', { inside: false }); const map = game.scene.getScene('hud').map; step(0.1);
  const signs = () => map.root.list.filter((i) => i.texture?.key === 'map-witch').length;
  // The largest floors are seven rooms wide or five high, and the frame keeps its distance from all of them
  const frameOf = game.scene.getScene('hud').mapFrame, gaps = [], sizes = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    Object.assign(s, { seed, floor: 2, seenPlans: [] }); s.deck.shuffle(); s.startFloor(); s.dungeon.rooms.forEach((r) => { r.visited = true; }); step(0.05);
    const inner = map.root.getBounds(), frame = frameOf.getBounds(), wide = (axis) => Math.max(...s.dungeon.rooms.map((r) => r[axis])) - Math.min(...s.dungeon.rooms.map((r) => r[axis])) + 1;
    sizes.add(`w${wide('gx')}`).add(`h${wide('gy')}`);
    gaps.push(Math.min(inner.left - frame.left, inner.top - frame.top, frame.right - inner.right, frame.bottom - inner.bottom));
  }
  check('the small map never touches its frame, even on the largest floors', sizes.has('w7') && sizes.has('h5') && Math.min(...gaps) >= 14, [Math.min(...gaps), [...sizes].sort()]);
  q = guest('witch', { inside: false }); step(0.1);
  check('the map shows who lives behind the gate', signs() === 1, map.root.list.map((i) => i.texture?.key).filter(Boolean));

  // --- Goods of the Witch
  p = setup(['frog'], [[200, 134, 50], [190, 120, 300]]); step(3.6);
  const eaten = s.enemies.length; step(7); const pause = s.enemies.length; step(2);
  check('Frog Prince swallows the weakest one, every 8 s', eaten === 1 && pause === 1 && s.enemies.length === 0, [eaten, pause, s.enemies.length]);

  p = setup(['doll'], [[120, 134], [300, 60], [300, 200, 1000, 'ghoul']]); strike(s.enemies[0]);
  check('Voodoo Doll hurts everybody of the same kind', near(lost(s.enemies[0]), 10) && near(lost(s.enemies[1]), 3) && lost(s.enemies[2]) === 0, s.enemies.map(lost));

  const orb = (x, y, vx = -100) => { s.shots.add({ x, y, vx, vy: 0, fromPlayer: false, by: 'spitter', damage: 1, pierce: false, knockback: 0 }); return s.shots.list.at(-1); };
  const grazed = (relics) => { p = setup(relics); step(0.1); orb(150, p.cy + 7); step(1); return p.maxHp - p.hp; };
  const big = grazed([]), wide = p.sprite.scaleX, small = grazed(['drinkme']);
  check('Drink Me makes the hero smaller and harder to hit', big === 1 && small === 0 && near(p.sprite.scaleX / wide, 0.75), [big, small, wide, p.sprite.scaleX]);

  p = setup(['needle'], [[140, 134, 1], [140, 120, 1], [140, 150, 1], [150, 134, 1], [150, 120, 1], [150, 150, 1], [260, 134]]);
  s.enemies.slice(0, 6).forEach((e) => strike(e)); const raised = s.pacts.thralls.length; step(6);
  check('every 6th corpse gets up and fights for the hero', raised === 1 && lost(s.enemies[0]) >= 9, [raised, s.enemies.map(lost)]);
  s.enemies[0].hurt(9999, 0, 0, false); step(0.4);
  check('and falls down when the fight is over', s.room.cleared && !s.pacts.thralls.length, [s.room.cleared, s.pacts.thralls.length]);

  p = setup(['ink'], [[200, 134]], { spells: ['fireball'] }); p.spellCharge[0] = 0; arena.cast(0, 0.1); const paid = p.maxHp - p.hp; step(1); p.hp = 1; arena.cast(0, 0.1);
  check('Blood Ink casts for half a heart, never the last one', paid === 1 && p.hp === 1 && lost(s.enemies[0]) > 0, [paid, p.hp, lost(s.enemies[0])]);

  p = setup(['hour'], [[120, 134]]); step(0.1); strike(s.enemies[0]); const early2 = lost(s.enemies[0]); step(6.2); strike(s.enemies[0]);
  check('Witching Hour doubles hits for 6 s', near(early2, 20) && near(lost(s.enemies[0]), 30), [early2, lost(s.enemies[0])]);

  p = setup(['venom'], [[120, 134], [200, 134]]); p.hurt(1, 120, 134, 'skeleton');
  check('Venomous Blood takes half of the health of whoever hit', near(lost(s.enemies[0]), 500) && lost(s.enemies[1]) === 0, s.enemies.map(lost));

  p = setup(['sixth'], [[200, 134]], { spells: ['fireball'] }); const { rooms } = { rooms: p.spellCharge[0] }; for (let i = 0; i < 9; i++) p.roomCleared();
  const full = p.spellCharge[0]; arena.cast(0, 0.1); const after = p.spellCharge[0]; step(1); arena.cast(0, 0.1);
  check('Sixth Finger holds a second use', full === rooms * 2 && after === rooms && p.spellCharge[0] === 0, [rooms, full, after, p.spellCharge[0]]);

  p = setup(['moon'], [[120, 134]]); p.hp = p.maxHp - 6; strike(s.enemies[0]);
  check('Blood Moon: 12% for every missing heart', near(lost(s.enemies[0]), 13.6), lost(s.enemies[0]));

  p = setup(['stone'], [[120, 134], [140, 134]]); p.coins = 10; strike(s.enemies[0]); p.coins = 90; strike(s.enemies[1]);
  check("Philosopher's Stone: 1% for every coin, 40% at most", near(lost(s.enemies[0]), 11) && near(lost(s.enemies[1]), 14), s.enemies.map(lost));

  p = setup(['abyss'], [[200, 134], [250, 134], [400, 134]]); for (let i = 0; i < 12; i++) strike(s.enemies[0], 1); step(1.8);
  check('Bottled Abyss pulls in whoever is close', s.enemies[1].x < 225 && Math.abs(s.enemies[2].x - 400) < 1, s.enemies.map((e) => e.x));

  const pits = (relics) => { p = setup(relics); s.room.pits = [[9, 7], [9, 8], [9, 9], [10, 7], [10, 8], [10, 9]]; s.grid.reset?.(); for (const [x, y] of s.room.pits) s.grid.dig(x, y); input.mx = 1; let over = false; for (let i = 0; i < 120; i++) { step(1 / 60); over ||= p.broom.visible; } input.mx = 0; return [p.x, over]; };
  const foot = pits([]), flight = pits(['broom']);
  check('the Broom carries the hero over a pit', foot[0] < 145 && !foot[1] && flight[0] > 180 && flight[1], [foot, flight]);

  p = setup(['giantbone'], [[120, 134], [150, 134]]); s.boss = s.enemies[1]; strike(s.enemies[0]); strike(s.enemies[1]); const boss = s.enemies.map(lost); s.boss = null;
  check("Giant's Bone works on bosses only", near(boss[0], 10) && near(boss[1], 14), boss);

  p = setup(['kiss'], [[200, 134], [240, 134]]); for (let i = 0; i < 12; i++) strike(s.enemies[0], 1); const charmed = s.enemies.length; step(4); const helped = lost(s.enemies[0]); step(2.4);
  check('Kiss of the Witch: an enemy changes sides for 6 s', charmed === 1 && helped >= 9 && s.enemies.length === 2 && !s.pacts.thralls.length, [charmed, helped, s.enemies.length]);
  s.pacts.count.kiss = 11; strike(s.enemies[0], 1); s.enemies[0].hurt(9999, 0, 0, false); step(0.4);
  check('and comes to its senses when nobody else is left', !s.room.cleared && s.enemies.length === 1, [s.room.cleared, s.enemies.length]);

  p = setup(['straw'], [[200, 134]]); p.hurt(1, 120, 134, 'skeleton'); step(0.05); const doll = s.pacts.prey !== p && s.pacts.prey.x === 100; p.placeAt(300, 60); const fooled = s.enemies[0].prey.x; step(4.1);
  check('the Straw Man draws enemies for 4 s', doll && fooled === 100 && s.pacts.prey === p, [doll, fooled]);

  p = setup(['nail'], [[120, 134]]); const random = Math.random; Math.random = () => 0.11; strike(s.enemies[0]); Math.random = () => 0.13; strike(s.enemies[0]); Math.random = random;
  check('Coffin Nail: some hits are three times as strong', near(lost(s.enemies[0]), 40), lost(s.enemies[0]));

  p = setup(['signature']); p.pendingLevels = 1; s.offerUpgrades('level'); const cards = [...s.choice]; s.pick(0); const second = s.choice && [...s.choice]; s.pick(0);
  check('Second Signature: two cards at a new level', cards.length === 3 && second?.join() === cards.slice(1).join() && !s.choice && [...p.upgrades.values()].reduce((x, y) => x + y, 0) === 2, [cards, second]);
  s.boonReady = true; s.offerUpgrades('boss'); s.pick(0);
  check('but one after a boss', !s.choice);

  p = setup(['apple']); const feast = [p.maxHp, p.hp]; for (let i = 0; i < 3; i++) s.pacts.fightEnds(); const third = p.maxHp; for (let i = 0; i < 20; i++) s.pacts.fightEnds();
  check('Poisoned Apple: three hearts that go away again', feast.join() === '16,16' && third === 14 && p.maxHp === 10, [feast, third, p.maxHp]);
  p = setup(); p.maxHp = 18; p.takeArtifact('apple'); const fed10 = p.maxHp; for (let i = 0; i < 20; i++) s.pacts.fightEnds();
  check('it takes back only what there was room for', fed10 === 20 && p.maxHp === 18, [fed10, p.maxHp]);

  p = setup(['witchfire'], [[120, 134]]); for (let i = 0; i < 4; i++) strike(s.enemies[0], 1); const cold = s.enemies[0].afflicted; strike(s.enemies[0], 1); step(8); const mid = lost(s.enemies[0]); step(4);
  check('Witchfire never goes out', !cold && mid > 20 && lost(s.enemies[0]) > mid + 5, [mid, lost(s.enemies[0])]);

  p = setup(['borrowed'], [[120, 134, 1], [140, 134]]); p.hurt(2, 0, 0, 'skeleton'); step(3.8); const later = p.maxHp - p.hp; step(0.4); const due = p.maxHp - p.hp; p.hurt(2, 0, 0, 'skeleton'); step(1); strike(s.enemies[0]); step(4);
  check('Borrowed Time: a hit waits 4 s, and a kill cancels it', later === 0 && due === 2 && p.maxHp - p.hp === 2, [later, due, p.maxHp - p.hp]);

  // --- Gifts of the Cleric
  const Enemy = s.enemies[0].constructor, spawn = () => new Enemy(s, 'skeleton', 200, 134);
  p = setup(); const plain = spawn(); p.takeArtifact('holywater'); const wet = spawn(); p.takeCurse('thick'); const thick = spawn();
  check('Holy Water: 15% less health; Thick Skins: 15% more', near(wet.hp, plain.hp * 0.85) && near(thick.maxHp, plain.maxHp * 1.15) && near(thick.hp, plain.hp * 1.15 * 0.85), [plain.hp, wet.hp, thick.hp]);
  [plain, wet, thick].forEach((e) => e.destroy());

  const won = (relics, hit) => { p = setup(relics, [[120, 134, 1], [200, 134]]); p.hp = 5; step(0.1); if (hit) { p.hurt(hit, 0, 0, 'skeleton'); step(1); } s.enemies.slice().forEach((e) => e.hurt(9999, 0, 0, false)); step(0.5); return p.hp; };
  const pure = won(['rosary']), hurt = won(['rosary'], 1);
  check('Rosary heals after a fight without a scratch', pure === 6 && hurt === 4, [pure, hurt]);
  const back = won(['penance'], 3);
  check('Book of Penance gives back half of what was lost', back === 3, back);
  s.pacts.wounds = 1; s.pacts.fightEnds();
  check('and remembers the halves', p.hp === 4, p.hp);

  p = setup(['halo'], [[120, 134]]); strike(s.enemies[0]); const holy = lost(s.enemies[0]); p.hp--; strike(s.enemies[0]);
  check('Halo: 30% more at full health', near(holy, 13) && near(lost(s.enemies[0]), 23), [holy, lost(s.enemies[0])]);

  const dodges = (relics) => { p = setup(relics); let n = 0, was = 0; for (let i = 0; i < 48; i++) { input.dodgePressed = true; input.mx = i % 2 ? 1 : -1; step(1 / 60); if (p.dodgeT > was) n++; was = p.dodgeT; } input.mx = 0; return n; };
  const once = dodges([]), two = dodges(['wings']); step(1.5);
  check('Small Wings: two dodges in a row, then a rest', once === 1 && two === 2 && p.dodgeReady === 1, [once, two]);

  p = setup(['gravelight'], [[120, 134, 1], [130, 134], [300, 134]]); strike(s.enemies[0]); step(0.3);
  check('Grave Light slows those who are near', near(s.pacts.pace(s.enemies[0]) * 10, 8) && s.pacts.pace(s.enemies[1]) === 1, s.enemies.map((e) => s.pacts.pace(e)));

  p = setup(); p.hp = 2; p.takeArtifact('bread'); const fed = p.hp; p.hp = 2; s.floor = 1; s.startFloor(); step(0.1);
  check("Pilgrim's Bread fills the hearts now and on every floor", fed === 10 && p.hp === 10, [fed, p.hp]);

  p = setup(); s.room.mood = 'dark'; const dim = [p.visionRadius, s.mist]; p.takeArtifact('whitecandle');
  check('Candle of the Last One: no fog, and light in every room', dim[1] > 0 && s.mist === 0 && p.visionRadius > dim[0] * 1.2, [dim, p.visionRadius]);

  p = setup(); p.transform('glassScythe'); p.transform('giantEdge'); const bound = [p.maxHp, p.speedOfAttack ?? 0, p.might]; p.takeArtifact('indulgence');
  check('Indulgence takes the drawbacks away', bound[0] < 10 && p.maxHp === 10 && p.forgiven && s.heartCap === undefined, [bound, p.maxHp, p.might]);
  p.transform('fan'); p.transform('rampage'); step(0.1);
  check('also from later transformations', p.maxHp === 10, p.maxHp);

  const flown = (relics) => { p = setup(relics); step(0.1); const o = orb(400, 60); step(0.5); return 400 - o.x; };
  const quick = flown([]), slow = flown(['serenity']);
  check('Serenity: shots of enemies fly slower', near(slow / quick * 10, 7.5), [quick, slow]);

  p = setup(['stillness'], [[300, 134]]); step(1.7); const calm = p.hurt(2, 0, 0, 'skeleton'), whole = p.hp; step(1.2); p.hurt(2, 0, 0, 'skeleton');
  check('Moment of Silence takes one hit', whole === 10 && p.hp === 8, [calm, whole, p.hp]);

  p = setup(['altarbell'], [[300, 134]]); step(14.7); const quiet = s.enemies[0].state; step(0.6);
  check('the Altar Bell stuns everybody every 15 s', quiet !== 'stun' && s.enemies[0].state === 'stun', [quiet, s.enemies[0].state]);

  p = setup(); const tag = s.priceOf(15); p.takeArtifact('alms'); const cheap = s.priceOf(15); p.takeCurse('fame'); const mixed = s.priceOf(15); p.spent.add('alms'); p.artifacts.delete('alms'); const dear = s.priceOf(15);
  check('Alms and Bad Reputation change prices', tag === 15 && cheap === 8 && dear === 23 && mixed > cheap && mixed < dear, [tag, cheap, mixed, dear]);

  p = setup(['exorcism'], [[300, 134]]); s.callHelpers(false); step(1); const nobody = s.enemies.length; p.artifacts.delete('exorcism'); s.callHelpers(false); step(1.5);
  check('Exorcism: nobody comes to help the boss', nobody === 1 && s.enemies.length > 1, [nobody, s.enemies.length]);

  p = setup(['firstword'], [[120, 134]]); strike(s.enemies[0]); strike(s.enemies[0]);
  check('The First Word: the first hit is doubled', near(lost(s.enemies[0]), 30), lost(s.enemies[0]));

  p = setup(['prayer'], [[200, 134]], { spells: ['fireball', 'storm'] }); p.hp = 5; step(0.1); arena.cast(0, 0.8); arena.cast(1, 0.5);
  check('Quiet Prayer: the first spell of a fight heals', p.hp === 6, p.hp);

  p = window.arena.setup({ relics: ['veil'] }); s.enemies = [new Enemy(s, 'skeleton', 200, 134)]; step(2.5); const blind = [s.enemies[0].x, p.sprite.alpha]; step(3);
  check('Veil: nobody sees the hero for 3 s', Math.abs(blind[0] - 200) < 2 && blind[1] === 0.5 && s.enemies[0].x < 190, [blind, s.enemies[0]?.x]);

  p = setup(['secondchance']); p.pendingLevels = 1; s.offerUpgrades('level'); const dealt = [...s.choice]; s.redraw(); const anew = [...s.choice]; s.redraw(); const same = anew.join() === s.choice.join(); s.pick(0);
  check('Second Chance: other cards, once', dealt.length === 3 && anew.length === 3 && !anew.some((id) => dealt.includes(id)) && same && !s.choice, [dealt, anew]);
  s.boonReady = true; s.offerUpgrades('boss'); const boons = [...s.choice]; s.redraw(); const others = [...s.choice]; s.pick(0);
  check('also after a boss', others.length === boons.length && others.filter((id) => boons.includes(id)).length <= 1, [boons, others]);

  p = setup(['pilgrim'], [[120, 134]]); const might = p.might; s.pacts.fightEnds(); s.pacts.fightEnds();
  check("Pilgrim's Staff: 2% after every fight", near((p.might - might) * 100, 4), [might, p.might]);

  p = setup(['cloak'], [[300, 134]]); p.hurt(1, 0, 0, 'skeleton'); step(1.9); p.hurt(1, 0, 0, 'skeleton'); const safe = p.hp; step(0.8); p.hurt(1, 0, 0, 'skeleton');
  check('Cloak of Care protects longer after a hit', safe === 9 && p.hp === 8, [safe, p.hp]);

  // --- Curses
  const cursed = (id, dummies = [[120, 134], [200, 134]], more = {}) => setup([], dummies, { curses: [id], ...more });
  p = setup(); const sight = p.visionRadius; s.room.mood = 'dark'; const mist = s.mist; p = cursed('moth'); const blurred = p.visionRadius; s.room.mood = 'dark';
  check('Moth in the Eyes', near(blurred, sight * 0.75) && s.mist > mist * 1.5, [sight, blurred, mist, s.mist]);
  const wait = (prep) => { p = setup(); prep?.(p); input.dodgePressed = true; step(0.02); return p.dodgeCooldown; };
  const rest = wait(), heavy = wait((h) => h.takeCurse('lead'));
  check('Legs of Lead', heavy > rest * 1.35, [rest, heavy]);
  p = cursed('purse'); p.coins = 5; p.hurt(1, 0, 0, 'skeleton'); const first = p.coins; step(1); p.hurt(1, 0, 0, 'skeleton');
  check('Hole in the Purse', first === 2 && p.coins === 0, [first, p.coins]);
  p = cursed('cold'); p.hp = 4; s.dropLoose('heart', 104, 136); step(0.1); const tepid = p.hp;
  check('Cold Blood', tepid === 5, tepid);
  p = cursed('restless', [[120, 134, 1], [300, 134]]); Math.random = () => 0.05; strike(s.enemies[0]); Math.random = random; step(1.6); const risen = s.enemies.length, weak = s.enemies.at(-1); Math.random = () => 0.05; weak.hurt(9999, 0, 0, false); Math.random = random; step(1.6);
  check('Restless Dead stand up once', risen === 2 && weak.risen && s.enemies.length === 1, [risen, s.enemies.length]);
  p = cursed('lastword', [[160, 134, 1], [300, 134]]); strike(s.enemies[0]); step(0.4); const silent = s.shots.list.length; step(0.3); const spoken = s.shots.list.length; step(1);
  check('The Last Word is an orb', silent === 0 && spoken === 1 && p.hp === 9, [silent, spoken, p.hp]);
  p = cursed('rust'); p.armor = 6; p.hurt(2, 0, 0, 'skeleton'); const worn = [p.armor, p.hp]; step(1); p.hurt(2, 0, 0, 'skeleton');
  check('Rust', worn.join() === '2,10' && p.armor === 0 && p.hp === 9, [worn, p.armor, p.hp]);
  q = guest('witch'); const cells = () => { step(0.1); return map.root.length; }; const clear = cells(); s.dungeon.rooms.forEach((r) => { r.visited = true; }); s.player.takeCurse('context');
  check('Short Context Window: the map forgets', cells() <= clear + 3, [clear, map.root.length]);
  p = cursed('scatter', undefined, { spells: ['fireball', 'storm'] }); const thoughts = () => p.spellCharge[0] + p.spellCharge[1], had = thoughts(); p.hurt(1, 0, 0, 'skeleton');
  check('Scattered Thoughts', thoughts() === had - 1, [had, thoughts()]);
  p = setup(); const luck = p.mods.luck; p.takeCurse('badluck');
  check('Bad Luck', near(p.mods.luck * 10, luck * 10 - 5), [luck, p.mods.luck]);
  const crowd = (curse) => { p = setup(); if (curse) p.takeCurse(curse); const room = s.dungeon.rooms.find((r) => r.kind === 'fight' && !r.visited); room.waves = [['skeleton', 'skeleton']]; room.cleared = false; s.enterRoom(room, null); step(1.5); return s.enemies.length; };
  const pair = crowd(), trio = crowd('guest');
  check('Uninvited Guest', pair === 2 && trio === 3, [pair, trio]);
  p = cursed('laststand', [[120, 134, 1], [300, 134]]); s.waves = []; const together = s.pacts.pace(s.enemies[1]); strike(s.enemies[0]); step(0.1);
  check('Last One Standing', together === 1 && near(s.pacts.pace(s.enemies[0]), 1.4), [together, s.pacts.pace(s.enemies[0])]);

  // --- Both Sides of the Medal: both of them come, and the hero walks into one
  {
    /** The hall of the second boss on an ordinary floor, right after the fight, with both gates open. */
    const both = ({ seed = 5, friend = null, relics = ['medal'] } = {}) => {
      p = setup(relics); Object.assign(s, { floor: 1, seed, seenPlans: [] }); s.deck.shuffle(); s.startFloor();
      const hall = s.dungeon.rooms.find((r) => r.kind === 'final'); Object.assign(hall, { cleared: true, waves: [] });
      s.friend = friend; s.enterRoom(hall, null); p.pendingLevels = 0; s.boonReady = false;
      for (let i = 1; !s.growth; i++) { hall.seed = i * 7919; s.expectGuest(); }
      step(0.1); const kinds = [...s.growth.kinds]; hints.length = 0; step(2.5);
      return { hall, kinds };
    };
    const hints = []; s.events.on('hint', (text) => hints.push(text));
    p = setup(['medal']);
    const paired = (friend) => { let none = 0, two = 0; for (let i = 1; i <= 600; i++) { Object.assign(s, { floor: 1, lean: 0, friend, growth: null, flawless: false }); s.room.seed = i * 7919; s.expectGuest(); if (!s.growth) none++; else if (new Set(s.growth.kinds).size === 2) two++; } s.growth = null; s.friend = null; return [none, two]; };
    const single = paired(null), bound = paired('witch');
    check('with the Medal both come or nobody does, with the chance of one gate, even to a friend of the Witch', [single, bound].every(([none, two]) => none + two === 600 && Math.abs(two / 600 - 0.5) < 0.07), [single, bound]);
    const said = s.remember('mercy'); p.artifacts.delete('medal'); check('what the hero does cannot change that', !said && s.remember('altar'), said);

    const walks = [0, 1].map((side) => {
      const { hall, kinds } = both({ seed: 5 + side, friend: side ? 'witch' : null }), sides = Object.keys(hall.guests), [mine, other] = side ? [sides[1], sides[0]] : sides;
      const open = sides.length === 2 && kinds.length === 2 && sides.every((d) => !s.grid.solidAt(...DOOR[d]));
      const chosen = hall.guests[mine]; hints.length = 0; leave(mine);
      const inside = s.room.kind === chosen && s.host?.kind === chosen && hall.shut === other && hints.length === 1, back = Object.keys(s.room.doors)[0];
      const [thing] = goods(); stand(thing); const text = s.prompt.text; s.friend = null; step(0.05); const unwarned = !/never/.test(s.prompt.text);
      leave(back); const home = s.room === hall, bars = s.gates.find((g) => g.dir === other), closed = s.grid.solidAt(...DOOR[other]) && bars.bars.frame.name === 'f4' && !bars.padlock && !s.grid.solidAt(...DOOR[mine]);
      leave(other); const stays = s.room === hall && s.dungeon.rooms.filter((r) => r.visited && (r.kind === 'witch' || r.kind === 'cleric')).length === 1;
      s.player.keys = 3; s.player.placeAt(...WAY[other]); step(0.1); const lock = s.nearestLock();
      s.player.placeAt(240, 160); leave(mine); const again = s.room.kind === chosen;
      return [open, inside, unwarned, home, closed, stays, lock === undefined, again, !!text];
    });
    check('both gates open at once, and the other one closes for good when the hero walks into one', walks.flat().every(Boolean), walks);
    const map2 = game.scene.getScene('hud').map; step(0.1);
    const cells2 = map2.cells.filter((c) => c.look === 'witch' || c.look === 'cleric');
    check('on the map the closed one has a lock', cells2.length === 2 && cells2.filter((c) => c.locked).length === 1 && !cells2.find((c) => c.here).locked, cells2.map((c) => [c.look, c.locked]));

    q = guest('witch'); s.friend = null; [a, b] = goods(); Object.assign(a.spot, { id: 'medal', cost: { hearts: 1 } }); stand(a); const calmly = s.prompt.text; stand(b); const sternly = s.prompt.text;
    check('under the Medal itself there is no warning about the other one', !/never/.test(calmly) && /never/.test(sternly), [calmly, sternly]);
    stand(a); s.interact(); step(0.1); const bought = s.player.has('medal'), first = s.friend; p = s.player;
    p.artifacts.delete('medal'); s.floor = 1; s.room.seed = 7; let later4 = null; for (let i = 1; !later4; i++) { s.room.seed = i * 7919; s.growth = null; s.expectGuest(); later4 = s.growth?.kinds.join(); } s.growth = null;
    check('whoever loses the Medal has the old friend again', bought && first === 'witch' && later4 === 'witch', [bought, first, later4]);
    p = setup(); Object.assign(s, { floor: 2, seenPlans: [] }); s.deck.shuffle(); s.startFloor(); const final2 = s.dungeon.rooms.find((r) => r.kind === 'final');
    const offered = [0, 1, 2, 3].map((f) => { s.floor = f; return s.canUse('medal'); }); s.floor = 2; final2.cleared = true;
    check('nobody offers the Medal when no gate can grow any more', offered.join() === 'true,true,true,false' && !s.canUse('medal'), offered);
  }

  // --- The screen
  const hud = game.scene.getScene('hud');
  p = setup(); ['moth', 'rust'].forEach((id) => p.takeCurse(id)); step(0.1);
  check('seals of the curses hang on the screen', hud.seals.filter((i) => i.visible).map((i) => i.texture.key).join() === 'curse-moth,curse-rust', hud.seals.filter((i) => i.visible).length);
  return out;
});
await finish(browser, report('The Witch and the Cleric', results, errors));
