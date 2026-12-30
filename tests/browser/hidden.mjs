// Checks hidden rooms: the cracked wall, the hole, and what can be done in each of the eighteen versions.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { game, s, input, step, hidden, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const IDS = ['treasury', 'remains', 'altar', 'shrine', 'empty', 'chests', 'jars', 'grotto', 'sapper', 'maproom', 'mimic', 'lair', 'gambler', 'mirror', 'smithy', 'book', 'prisoner', 'generator'];
  /** What the dice or the generator decide on happens at once, with the given luck from 0 to 1. */
  const settle = (luck) => { s.secret.busy = 0; s.luck = (...of) => { delete s.luck; return Object.assign(Object.create(s.luck(...of)), { next: () => luck }); }; try { s.secret.then(); } finally { delete s.luck; } step(0.1); };
  const kinds = () => s.pickups.map((k) => k.spot.id ?? k.spot.kind);
  const items = () => s.pickups.filter((k) => k.spot.id);
  /** The hero walks up to the thing in the middle of the room and presses F. */
  const use = () => { const { x, y } = s.secret; s.player.placeAt(x, y + 9); step(0.05); const text = s.prompt.visible ? s.prompt.text : null; s.interact(); return text; };
  const killAll = () => { for (const e of [...s.enemies]) { e.dodgeT = 0; e.hurt(9999, 0, 0, false); } step(0.3); };

  // --- The wall
  const sides = new Set();
  for (const id of IDS) {
    const { p, room, host, dir, back } = hidden(id, { inside: false });
    if (sides.has(dir)) continue;
    sides.add(dir);
    const at = { n: [240, 19], w: [8, 128], e: [472, 128] }[dir];
    p.placeAt(240, 134);
    s.mineBlast(240, 134, { radius: 46, damage: 0, playerDamage: 0 });
    const closed = host.cracks[dir] === room.id && host.doors[dir] === undefined && s.grid.solidAt(...at);
    p.placeAt(...{ n: [240, 50], w: [36, 134], e: [444, 134] }[dir]);
    p.bombs = 1; s.placeBomb(); p.placeAt(240, 160); step(1.6);
    check(`a bomb next to the crack opens it, one further away does not (${dir})`, closed && host.cracks[dir] === undefined && host.doors[dir] === room.id && host.hole === dir && room.doors[back] === host.id && !s.grid.solidAt(...at), [closed, host.cracks, host.doors]);
    p.placeAt(...{ n: [240, 40], w: [22, 134], e: [458, 134] }[dir]);
    Object.assign(input, { n: { mx: 0, my: -1 }, w: { mx: -1, my: 0 }, e: { mx: 1, my: 0 } }[dir]); step(0.8); Object.assign(input, { mx: 0, my: 0 }); step(0.3);
    const inside = s.room === room;
    check(`the hero walks through the hole and back (${dir})`, inside && room.visited && (() => { p.placeAt(...{ s: [240, 226], w: [20, 134], e: [460, 134] }[back]); Object.assign(input, { s: { mx: 0, my: 1 }, w: { mx: -1, my: 0 }, e: { mx: 1, my: 0 } }[back]); step(0.8); Object.assign(input, { mx: 0, my: 0 }); step(0.3); return s.room === host; })(), [inside, s.room.kind]);
  }
  check('walls crack on three sides', sides.size === 3, [...sides]);

  // Whatever else explodes: the hero stands `off` pixels from the wall and aims at it, or away from it
  const seen = new Set(), WALL = { n: [240, 19], w: [8, 128], e: [472, 128] }, IN = { n: [0, 1], w: [1, 0], e: [-1, 0] };
  const facing = (id, off, away, setUp, weapon = 'crossbow') => {
    const q = hidden(id, { inside: false, weapon }), [x, y] = WALL[q.dir], [dx, dy] = IN[q.dir];
    q.p.placeAt(x + dx * off, y + dy * off + 8);
    Object.assign(input, { aimX: away ? 240 + dx * 200 : x, aimY: away ? 134 + dy * 200 : y });
    setUp(q.p);
    return q;
  };
  /** Somebody to fight, who only stands there. */
  const dummy = (x, y, hp) => { const e = s.newEnemy('skeleton', x, y); e.hp = hp; e.act = () => {}; s.startFight([e]); return e; };
  for (const id of IDS) {
    const first = hidden(id, { inside: false });
    if (seen.has(first.dir)) continue;
    seen.add(first.dir);
    const cast = (spell, off, fight) => {
      const q = facing(id, off, false, (hero) => { hero.spells = [spell, null]; hero.spellCharge = [9, 0]; });
      // In the corner that is far from the hero and from the way of the fireball
      if (fight) dummy(q.dir === 'w' ? 440 : 40, 215, 1e6);
      step(0.1); input.spellPressed = 0; step(0.05); input.spellPressed = null; step(spell === 'double' ? 5.6 : 1.4);
      return [q.host.hole === q.dir, q.p.spellCharge[0] < 9];
    };
    const SPELLS = [['fireball', 120], ['blink', 36], ['double', 36]];
    const opened = SPELLS.map((it) => cast(...it, true));
    check(`every spell that explodes opens the wall during a fight (${first.dir})`, opened.flat().every(Boolean), opened);
    const kept = SPELLS.map((it) => cast(...it, false));
    check(`without a fight it is not cast, so it does not give the crack away (${first.dir})`, !kept.flat().some(Boolean), kept);
    const shot = (forms, away, weapon) => { const q = facing(id, 120, away, (hero) => forms.forEach((form) => hero.transform(form)), weapon); step(0.1); input.attackHeld = true; step(weapon === 'staff' ? 1.5 : 0.05); input.attackHeld = false; step(1.2); return q.host.hole === q.dir; };
    for (const [name, forms, weapon] of [['a ball of the Small Cannon', ['cannon']], ['a bolt with Blast Tips', ['blastTips']], ['a Ray with Blast Tips', ['ray', 'blastTips'], 'staff']]) {
      const tries = [shot(forms, false, weapon), shot(forms, true, weapon)];
      check(`${name} opens it, unless it flies elsewhere (${first.dir})`, tries[0] && !tries[1], tries);
    }
    const plain = [shot([], false), shot(['ray'], false, 'staff')];
    check(`a shot that does not explode leaves it alone (${first.dir})`, !plain.some(Boolean), plain);
    const urn = (off, sick) => {
      const q = facing(id, 150, false, (hero) => hero.takeArtifact('urn')), [x, y] = WALL[q.dir], [dx, dy] = IN[q.dir], e = dummy(x + dx * off, y + dy * off + 8, 1);
      if (sick) e.poison();
      e.hurt(5, 0, 0, false); step(0.6);
      return [q.host.hole === q.dir, s.room.cleared && !s.grid.solidAt(x, y)];
    };
    const jars = [urn(30, true), urn(30, false), urn(110, true)];
    check(`an enemy blown up by the Corpse Urn opens it, and the way is free after the fight (${first.dir})`, jars[0].every(Boolean) && !jars[1][0] && !jars[2][0], jars);
  }
  Object.assign(input, { mx: 0, my: 0 });

  let { p, room, host, dir } = hidden('empty', { inside: false });
  s.startFight([]); s.pending.push({ kind: 'skeleton', x: 240, y: 134, t: 0, rune: s.add.image(0, 0, 'rune') }); step(0.1);
  const at = { n: [240, 19], w: [8, 128], e: [472, 128] }[dir];
  s.mineBlast(...at, { radius: 10, damage: 0, playerDamage: 0 }); step(0.1);
  const rubble = s.gates.find((g) => g.hole);
  const shut = host.hole === dir && s.grid.solidAt(...at) && rubble.bars.visible;
  killAll(); step(0.5);
  check('a hole made during a fight opens when the fight is over', shut && host.cleared && !s.grid.solidAt(...at) && !rubble.bars.visible, [shut, host.cleared]);

  // --- One hidden room and all the walls around it
  const AT = { n: [240, 19], s: [240, 231], w: [8, 128], e: [472, 128] }, BACK = { n: 's', s: 'n', w: 'e', e: 'w' }, STEP = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }, NEAR = { n: [240, 40], s: [240, 222], w: [22, 134], e: [458, 134] };
  const secretOf = () => s.dungeon.rooms.find((r) => r.kind === 'secret'), nextTo = (r, d) => s.dungeon.rooms[r.cracks[d]];
  /** A floor on which the hidden room is what the test looks for. */
  const floorWith = (floor, wanted) => {
    hidden('empty', { inside: false });
    s.player.hurt = () => false;
    for (let seed = 1; seed < 3000; seed++) { Object.assign(s, { seed, floor, seenPlans: [] }); s.deck.shuffle(); s.startFloor(); if (wanted(secretOf())) return secretOf(); }
    throw new Error('no such floor');
  };
  const bang = (d) => { s.mineBlast(...AT[d], { radius: 10, damage: 0, playerDamage: 0 }); step(0.1); };
  const walk = (d) => { s.player.placeAt(...NEAR[d]); [input.mx, input.my] = STEP[d]; step(0.8); input.mx = input.my = 0; step(0.3); return s.room; };
  const empty = (r) => Object.assign(r, { waves: [], cleared: true, props: [], pits: [], pickups: [] });

  const below = floorWith(1, (r) => r.cracks.n !== undefined && nextTo(r, 'n').kind === 'fight' && Object.keys(r.cracks).length > 1), above = empty(nextTo(below, 'n'));
  s.enterRoom(above, null); step(0.1);
  const whole = s.grid.solidAt(...AT.s); bang('s');
  const others = Object.keys(below.cracks), left = others.map((d) => nextTo(below, d));
  check('a crack at the bottom of a room opens like the others', whole && above.hole === 's' && !s.grid.solidAt(...AT.s) && walk('s') === below, [whole, above.hole, s.room.kind]);
  check('the other walls stay as they were and need a blast of their own', others.length > 0 && !others.includes('n') && others.every((d, i) => left[i].cracks[BACK[d]] === below.id && s.grid.solidAt(...AT[d]) && left[i].doors[BACK[d]] === undefined), others);
  const ways = others.map((d) => {
    const there = nextTo(below, d), locked = (there.locked = true), fresh = !there.cleared; if (s.room !== below) s.enterRoom(below, null);
    bang(d); const open = !there.locked && there.doors[BACK[d]] === below.id && !Object.keys(there.cracks).length;
    const arrived = walk(d) === there; step(1.4);
    const rubble = !fresh || (s.grid.solidAt(...AT[BACK[d]]) && s.gates.find((g) => g.hole).bars.visible);
    for (let i = 0; i < 12 && !s.room.cleared; i++) { killAll(); step(1.5); }
    while (s.choice) { s.pick(0); step(0.2); }
    return [locked, open, arrived, rubble, s.room.cleared, walk(BACK[d]) === below];
  });
  check('they open from the inside too, without a key, and a fight behind them closes the hole until it is over', ways.flat().every(Boolean), ways);

  const SPECIAL = { start: 0, shop: 1, armory: 2, arena: 1, vat: 3, penance: 2, grimoire: 0 }, name = (r) => (r.theme === 'grimoire' ? 'grimoire' : r.kind);
  const visits = Object.entries(SPECIAL).map(([kind, floor]) => {
    const room = floorWith(floor, (r) => Object.keys(r.cracks).some((d) => name(nextTo(r, d)) === kind)), d = Object.keys(room.cracks).find((q) => name(nextTo(room, q)) === kind), there = nextTo(room, d);
    if (kind === 'grimoire') Object.assign(there, { cleared: true, waves: [] });
    s.enterRoom(there, null); step(0.2); bang(BACK[d]);
    return [kind, walk(BACK[d]) === room, walk(d) === there];
  });
  check('special rooms have cracked walls as well, and the way through them is free', visits.every(([, there, back]) => there && back), visits);
  const boss = floorWith(1, (r) => s.dungeon.rooms.some((q) => q.kind === 'final' && Math.abs(q.gx - r.gx) + Math.abs(q.gy - r.gy) === 1)), hall = s.dungeon.rooms.find((r) => r.kind === 'final');
  check('only the hall of a boss is too solid', !Object.keys(hall.cracks).length && !Object.values(boss.cracks).includes(hall.id), hall.cracks);

  // --- Every version can be entered and left
  for (const id of IDS) { const { back } = hidden(id); step(0.4); check(`${id}: peaceful, with a way out`, s.room.cleared && s.room.kind === 'secret' && !s.grid.solidAt(...{ s: [240, 231], w: [8, 128], e: [472, 128] }[back]), [s.room.cleared, back]); }

  // --- Things to use
  ({ p } = hidden('altar'));
  p.hp = 2; let text = use();
  const refused = p.hp === 2 && !s.secret.spot.open;
  p.hp = p.maxHp; use(); step(1);
  check('the altar takes a heart for an artifact, but never the last one', refused && p.hp === p.maxHp - 2 && items().length === 1 && s.secret.offer() === null, [text, p.hp, kinds()]);

  ({ p } = hidden('altar'));
  use(); s.enterRoom(s.dungeon.rooms[0], null);
  check('whoever leaves too early finds the artifact later', s.dungeon.rooms.find((r) => r.kind === 'secret').pickups.length === 1, '');

  ({ p } = hidden('shrine'));
  use(); const kept = !s.secret.spot.open;
  p.learn('fireball', 0); p.spellCharge[0] = 0; p.hp = 1; use();
  check('the shrine heals and charges, but not for nothing', kept && p.hp === p.maxHp && p.spellReady(0) && s.secret.spot.open, [kept, p.hp]);

  ({ p } = hidden('gambler'));
  use(); const poor = s.room.uses === 0;
  p.coins = 5;
  use(); settle(0);
  const once = p.coins;
  use(); settle(0);
  const twice = p.coins;
  use(); settle(0.99);
  check('dice: 5 coins become 10, then 20, then nothing, and that is the end', poor && once === 10 && twice === 20 && p.coins === 0 && s.secret.offer() === null, [poor, once, twice, p.coins]);

  ({ p } = hidden('smithy'));
  const hot = s.secret.spot.kind === 'greatanvil' && !s.secret.spot.open;
  use(); step(0.6);
  const cards = [...(s.choice ?? [])];
  check('the forge offers a transformation and a plain upgrade', s.choiceKind === 'forge' && cards.length === 2 && window.arena.FORMS.includes(cards[0]) && ['blade', 'swift', 'length'].includes(cards[1]), cards);
  ['chainLightning', 'hungryMagic', 'rampage'].filter((id) => id !== cards[0]).slice(0, 2).forEach((id) => p.transform(id));
  s.pick(0); step(0.3);
  check('three transformations fit next to the weapon', p.forms.size === 3 && game.scene.getScene('hud').forms.filter((f) => f.icon.visible).length === 3 && s.secret.offer() === null, [...p.forms]);
  const anvil = () => { const { spot, image } = s.props.list.find((q) => q.spot.kind === 'greatanvil'); return [!!spot.open, image.texture.key]; }, cold = anvil();
  s.enterRoom(s.room, null);
  check('the great anvil glows until its one strike and stays cold after it', hot && [cold, anvil()].every(([open, key]) => open && key === 'greatanvil-open'), [hot, cold, anvil()]);

  ({ p } = hidden('remains'));
  use(); step(0.1);
  check('the predecessor left an artifact and a note', items().length === 1 && s.secret.speech.root.visible, kinds());

  ({ p } = hidden('maproom'));
  check('the Map lies on the table', kinds().join() === 'map', kinds());
  ({ p } = hidden('book'));
  const book = s.pickups[0].spot; p.placeAt(book.x, book.y); s.interact();
  check('the lonely book teaches a spell', p.spells[0] === book.id, p.spells);

  // --- Fights
  ({ p } = hidden('lair'));
  const quiet = s.enemies.every((e) => e.asleep) && s.enemies.length >= 3; step(3);
  const still = s.enemies.every((e) => e.asleep) && s.room.cleared;
  p.takeArtifact('imp'); step(3);
  const ignored = s.enemies.every((e) => e.asleep);
  const prize = items()[0].spot; p.hurt = () => false; p.placeAt(prize.x, prize.y); s.interact(); step(0.1);
  const up = s.enemies.every((e) => !e.asleep) && !s.room.cleared && p.has(prize.id);
  step(1); const back = s.enemies.every((e) => e.sprite.texture.key === 'ghoul'); killAll(); step(0.3);
  check('ghouls sleep until somebody takes their artifact', quiet && still && ignored && up && back && s.room.cleared, [quiet, still, ignored, up, back, s.room.cleared]);
  ({ p } = hidden('lair'));
  s.enemies[0].hurt(1, 0, 0, false);
  check('a blow wakes them too', s.enemies.every((e) => !e.asleep) && !s.room.cleared, '');
  s.enterRoom(s.dungeon.rooms[0], null);
  check('a lair left behind does not fall asleep again', s.dungeon.rooms.find((r) => r.kind === 'secret').sleepers.length === 0, '');

  ({ p, room } = hidden('mimic'));
  const boxes = room.props.filter((q) => q.kind === 'oddchest'), odd = boxes.find((q) => q.holds === 'mimic'), plain = boxes.find((q) => !q.holds);
  s.openChest(plain); step(0.2);
  const calm = plain.open && s.room.cleared && !s.enemies.length; for (const k of [...s.pickups]) s.removePickup(k, 'dust');
  p.placeAt((odd.c + 0.5) * 16, odd.r * 16 + 34); step(0.05); s.interact(); step(0.1);
  const bites = s.enemies[0]?.kind === 'mimic' && odd.gone && !s.room.cleared && !s.grid.isSolid(odd.c, odd.r);
  let bitten = 0; p.hurt = () => { bitten++; return true; }; step(4);
  // The hero may step on some of it at once, so count what falls out
  let fell = 0; const drop = s.dropLoose; s.dropLoose = function (...a) { fell++; return drop.apply(this, a); };
  killAll(); s.dropLoose = drop;
  check('one of three chests is a mimic, and it is worth the trouble', boxes.length === 3 && calm && bites && bitten > 0 && s.room.cleared && fell === 4, [calm, bites, bitten, fell]);

  for (const weapon of ['sword', 'bow', 'tome']) {
    ({ p } = hidden('mirror', { weapon }));
    use(); step(0.1);
    const shade = s.enemies[0], met = shade?.kind === 'shade' && !s.room.cleared;
    let hits = 0; p.hurt = () => { hits++; return true; }; p.placeAt(240, 170);
    step(6);
    // It jumps away from some of the hero's swings
    let seen = weapon !== 'sword'; shade.hp = 1e6; input.attackHeld = true;
    for (let i = 0; i < 400 && !seen; i++) { if (p.swingT <= 0) p.placeAt(Math.max(40, Math.min(440, shade.x - 20)), Math.max(50, Math.min(220, shade.y))); Object.assign(input, { aimX: shade.x, aimY: shade.cy }); step(0.05); seen = shade.dodgeT > 0; }
    input.attackHeld = false; shade.dodgeT = 0; shade.hp = 1;
    killAll(); step(0.2);
    check(`the shadow fights like the hero (${weapon})`, met && hits > 0 && seen && s.room.cleared && items().length === 1, [met, hits, seen, kinds()]);
  }

  ({ p, room } = hidden('jars'));
  const alive = room.props.find((q) => q.holds === 'foe'), rich = room.props.find((q) => q.holds === 'gold');
  s.props.smashAt((rich.c + 0.5) * 16, (rich.r + 0.5) * 16); const coin = kinds().includes('gold') && s.room.cleared;
  s.props.smashAt((alive.c + 0.5) * 16, (alive.r + 0.5) * 16); step(0.1);
  check('a spider lives in one of the jars, gold lies in another', coin && s.enemies.length === 1 && s.enemies[0].kind === 'skitter' && !s.room.cleared, [coin, s.enemies.length]);
  killAll(); check('and the way out opens again', s.room.cleared, '');

  ({ p, room } = hidden('grotto'));
  const geode = room.props.find((q) => q.kind === 'geode');
  s.props.smashAt((geode.c + 1) * 16, (geode.r + 0.5) * 16); step(0.1);
  check('a crystal breaks into something useful and frees both tiles', geode.gone && !s.grid.isSolid(geode.c, geode.r) && !s.grid.isSolid(geode.c + 1, geode.r) && s.pickups.length === 1, kinds());

  // --- The prisoner
  ({ p } = hidden('prisoner'));
  p.keys = 0; use(); const chained = !s.companion;
  p.keys = 1; use(); step(0.2);
  check('the prisoner is freed with a key', chained && s.companion && p.keys === 0 && !s.props.imageOf('prisoner'), [chained, p.keys]);
  const fight = s.dungeon.rooms.find((r) => r.kind === 'fight' && !r.visited);
  fight.waves = [['skeleton']]; p.hurt = () => false; s.enterRoom(fight, Object.keys(fight.doors)[0]);
  const close = Math.hypot(s.companion.x - p.x, s.companion.y - p.y) < 20;
  step(12);
  check('he comes along and fights', close && (!s.enemies.length || s.enemies[0].hp < s.enemies[0].maxHp), [close, s.enemies.map((e) => [e.hp, e.maxHp])]);
  s.floor = 1; s.startFloor(); step(0.1);
  check('and leaves with the floor', s.companion === null, '');

  // --- The generator
  const made = {};
  for (let i = 0; i < 20; i++) {
    ({ p } = hidden('generator'));
    // Away from what falls out, or it would be picked up at once
    use(); p.placeAt(100, 200); const was = s.pickups.length;
    settle((i + 0.5) / 20);
    const got = s.enemies.length || s.pending.length ? 'foe' : s.pickups.length - was > 1 ? 'coins' : items().length ? 'artifact' : s.pickups[was]?.spot.kind ?? 'nothing';
    made[got] = (made[got] ?? 0) + 1;
    if (got === 'foe') { step(1); check('a wish may come with teeth', !s.room.cleared && s.enemies.length === 1, ''); killAll(); }
  }
  check('the generator makes everything on its list', ['coins', 'foe', 'heart', 'bomb', 'key', 'armor', 'artifact'].every((k) => made[k]) && !made.nothing, made);
  ({ p } = hidden('generator'));
  for (let i = 0; i < 3; i++) { use(); settle(0); }
  check('three wishes and no more', s.room.uses === 3 && s.secret.offer() === null, s.room.uses);

  // --- Two artifacts that work with the map
  ({ p } = hidden('empty', { inside: false, floor: 1 }));
  p.takeArtifact('note');
  const noted = () => s.dungeon.rooms.filter((r) => r.noted), first = noted();
  s.floor = 2; s.startFloor(); const second = noted();
  check('the Bloody Note shows one special room on every floor', first.length === 1 && second.length === 1 && [...first, ...second].every((r) => !r.visited && (r.reward || r.kind !== 'fight')), [...first, ...second].map((r) => r.kind));
  const map = game.scene.getScene('hud').map; step(0.1); const before = map.root.length;
  p.takeArtifact('map'); step(0.1);
  check('the Map adds outlines', map.root.length > before, [before, map.root.length]);
  return out;
});
await finish(browser, report('Hidden rooms', results, errors));
