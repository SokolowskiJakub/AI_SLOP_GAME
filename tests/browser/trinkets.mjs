// The artifacts of the second shelf: those that follow the hero, lie on the floor, work in the shop or remember something. The older ones are in relics.mjs.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, step, setup, attack, cast, lost, near, input } = window.arena, results = [];
  const check = (name, ok, info = '') => results.push([name, !!ok, info]);
  const rig = (relics, dummies = [], more = {}) => { const p = setup({ relics, dummies, ...more }); p.mods.luck = -9; return p; };
  const orb = (x, y, vx, vy = 0) => s.shots.add({ x, y, vx, vy, fromPlayer: false, by: 'cultist', damage: 1, pierce: false, knockback: 0, life: 9 });
  const run = (sec, mx = 1, my = 0) => { Object.assign(input, { mx, my }); step(sec); Object.assign(input, { mx: 0, my: 0 }); };
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  /** A real key, read by the game itself. */
  const press = (code, sec = 0.05) => { const own = s.readInput; delete s.readInput; key(code, true); step(sec); key(code, false); step(0.05); s.readInput = own; };
  const wins = () => { s.enemies.forEach((e) => { e.dead = true; e.destroy(); }); step(0.3); };
  /** As if the hero had just walked in: the fight and its first wave are still to come. */
  const fresh = () => s.trinkets.enter(s.player.x, s.player.y);
  const calm = (relics, more) => { const p = rig(relics, [], more); step(0.2); p.placeAt(100, 134); return p; };
  /** The next floor, and the hero in its shop. */
  const shop = (relics, coins = 99, floor = 0) => {
    const p = rig(relics);
    p.coins = coins; s.floor = floor; s.deck.shuffle(); s.startFloor();
    const room = s.dungeon.rooms.find((r) => r.kind === 'shop');
    s.enterRoom(room, Object.keys(room.doors)[0]); step(0.3);
    return { p, room };
  };
  let p, e;

  // --- Bottle, Chalice, Crucible, hat of the cook
  p = calm(['bottle']); s.dropLoose('heart', 100, 134); step(1.2);
  check('the Bottle takes a heart at full health', s.trinkets.bottled === 2 && !s.pickups.length, [s.trinkets.bottled, s.pickups.length]);
  s.dropLoose('heart', 100, 134); step(1.2);
  check('and has no room for a second one', s.pickups.length === 1, s.pickups.length);
  p.placeAt(300, 60); p.invulnerable = 0; p.hurt(p.maxHp - 2, 0, 0, 'skeleton'); step(0.1);
  check('the hero drinks it at the last heart', p.hp === 4 && s.trinkets.bottled === 0, [p.hp, s.trinkets.bottled]);
  p = calm(['crucible']); p.coins = 0; s.dropLoose('heart', 100, 134); step(1.2);
  check('the Crucible turns a heart into coins', p.coins === 2 && !s.pickups.length, p.coins);
  p.addArmor(99); s.dropLoose('fullArmor', 100, 134); step(1.2);
  check('and so it does with armor', p.coins === 5 && !s.pickups.length, p.coins);
  p.hp = 4; s.dropLoose('heart', 100, 134); step(1.2);
  check('but a hero in need gets the heart', p.hp === 6 && p.coins === 5, [p.hp, p.coins]);
  p = calm(['bottle', 'chalice', 'crucible']); p.coins = 0; for (let i = 0; i < 2; i++) { s.dropLoose('heart', 100, 134); step(1.2); }
  check('the Bottle comes first, then the Chalice', s.trinkets.bottled === 2 && p.armor === 1 && p.coins === 0, [s.trinkets.bottled, p.armor, p.coins]);
  p.addArmor(99); s.dropLoose('heart', 100, 134); step(1.2);
  check('and the Crucible gets the rest', p.coins === 2, p.coins);
  p = calm(['chefhat']); p.hp = 2; s.dropLoose('heart', 100, 134); step(1.2);
  check("the Chef's Hat makes a heart half as big again", p.hp === 5, p.hp);

  // --- Slingshot
  p = rig(['slingshot'], [[230, 134]]); p.bombs = 2; input.aimX = 230; input.aimY = 134; step(0.05); s.placeBomb(); step(0.1);
  const air = s.bombs[0]; check('the Slingshot sends the bomb into the air', air?.flight && air.x > 105, air?.x);
  step(0.35); const down = air && !air.flight && near(air.x, 230); step(0.6);
  check('it lands where the hero aims and explodes at once', down && !s.bombs.length && lost(s.enemies[0]) > 20 && p.hp === p.maxHp, [air?.x, s.bombs.length, lost(s.enemies[0])]);
  p.placeAt(100, 134); input.aimX = 479; s.placeBomb(); step(1.2);
  check('it flies only so far', p.bombs === 0 && air !== s.bombs[0], p.bombs);

  // --- Rabbit, monocle, bracelet
  p = rig(['rabbitfoot']); p.mods.luck = 1.7;
  check("the Rabbit's Foot turns luck into critical hits", near(p.critChance * 100, p.mods.crit * 100 + 7), p.critChance);
  p = rig(['monocle', 'bracelet'], [[120, 134]]); window.arena.crits = true; p.mods.crit = 2; p.dodgeCooldown = 5;
  p.strike(s.enemies[0], 10, 0, 0, false); window.arena.crits = false;
  check('a critical hit with the Monocle makes the dodge ready', p.dodgeCooldown <= 0, p.dodgeCooldown);
  const cut = lost(s.enemies[0]); step(5);
  check('the Spiked Bracelet makes the enemy bleed', near(lost(s.enemies[0]) - cut, 24), lost(s.enemies[0]) - cut);

  // --- Spurs, lid, glove
  p = rig(['spurs'], [[300, 134], [300, 150]]); run(1.7); e = s.enemies;
  p.strike(e[0], 10, 0, 50, false); p.strike(e[1], 10, 0, 50, false); const kick = e.map(lost); step(0.3); p.strike(e[0], 10, 0, 50, false);
  check('after a run the Spurs add to one blow, for everybody in it', near(kick[0], 16) && near(kick[1], 16) && near(lost(e[0]), 26), [kick, lost(e[0])]);
  p = rig(['potLid'], [[300, 134]]); input.aimX = 300; step(0.1); p.invulnerable = 0;
  p.hurt(2, p.x + 20, p.cy, 'skeleton'); const front = p.hp; p.invulnerable = 0; p.hurt(2, p.x - 20, p.cy, 'skeleton'); const back = p.hp; p.invulnerable = 0; p.hurt(2, p.x - 20, p.cy, 'skeleton');
  check('the Pot Lid covers the back, once in a while', front === p.maxHp - 2 && back === front && p.hp === front - 2, [front, back, p.hp]);
  p = rig(['runeGlove'], [[300, 134]], { spells: ['frost'] }); const weak = p.might; cast(0, 0.1); const strong = p.might; step(4.6);
  check('the Rune Glove glows after a spell', near(strong * 10, weak * 15) && near(p.might * 10, weak * 10), [weak, strong, p.might]);

  // --- Coins
  p = rig(['piggy']); p.coins = 20; s.floor = 1; s.startFloor();
  check('the Piggy Bank pays on a new floor', p.coins === 26, p.coins);
  p.coins = 99; s.floor = 2; s.startFloor();
  check('but not too much', p.coins === 111, p.coins);
  p = rig(['premium'], [[300, 134]]); p.coins = 5; fresh(); step(0.1); p.strike(s.enemies[0], 10, 0, 0, false); const paid = lost(s.enemies[0]);
  check('Premium takes a coin for a fight and adds damage', p.coins === 4 && near(paid, 13), [p.coins, paid]);
  p = rig(['premium'], [[300, 134]]); p.coins = 0; fresh(); step(0.1); p.strike(s.enemies[0], 10, 0, 0, false);
  check('without a coin there is nothing', p.coins === 0 && near(lost(s.enemies[0]), 10), [p.coins, lost(s.enemies[0])]);

  // --- Fights: crystal ball, captcha, fireflies, peel
  p = rig(['crystalBall']); s.room.cleared = false; s.waves = [['skeleton'], ['ghoul', 'skeleton']]; s.spawnWave();
  const seen = s.trinkets.omens.map((o) => [Math.round(o.x), Math.round(o.y)]); step(1.4); const dizzy = s.enemies.length && s.enemies.every((q) => q.state === 'stun');
  s.enemies.forEach((q) => { q.dead = true; q.destroy(); }); s.enemies = []; s.spawnWave();
  const came = s.pending.map((q) => [Math.round(q.x), Math.round(q.y + 1 - 1)]);
  check('the Crystal Ball shows where the next wave comes', seen.length === 2 && came.every(([x, y], i) => x === seen[i][0] && Math.abs(y - seen[i][1]) <= 1), [seen, came]);
  check('and enemies come out dazed', dizzy, s.enemies.length);
  p = rig(['captcha']); fresh(); s.room.cleared = false; s.waves = [['skeleton', 'skeleton', 'skeleton', 'skeleton'], ['skeleton', 'skeleton', 'skeleton']]; s.spawnWave(); p.placeAt(460, 220); step(1.4);
  const asked = s.trinkets.boards.length, stood = s.enemies.filter((q) => q.state === 'stun').length;
  check('CAPTCHA stops every third enemy of the first wave', asked === 2 && stood === 2, [asked, stood]);
  s.enemies.forEach((q) => { q.dead = true; q.destroy(); }); s.enemies = []; s.spawnWave(); step(1.4);
  check('and nobody later', s.trinkets.boards.length === 0 && s.enemies.length === 3, [s.trinkets.boards.length, s.enemies.length]);
  p = rig(['fireflies']); s.room.cleared = false; let lit = 0;
  for (let i = 0; i < 3000; i++) { s.trinkets.killed({ x: 200, cy: 60 }); lit += s.trinkets.flies.length; s.trinkets.flies.splice(0).forEach((f) => f.image.destroy()); }
  check('about one slain enemy in three leaves a firefly', lit > 880 && lit < 1120, lit);
  p = rig(['fireflies'], [[200, 60, 1], [220, 60, 1], [240, 60, 1], [260, 60, 1], [440, 210]]);
  const { random } = Math; Math.random = () => 0;
  s.enemies.slice(0, 4).forEach((q) => q.hurt(9, 0, 0, false)); Math.random = random; step(1);
  check('even with the best of luck there are three at most', s.trinkets.flies.length === 3, s.trinkets.flies.length);
  orb(170, 127, -90); step(1.2);
  check('a firefly stops a shot', s.trinkets.flies.length === 2 && p.hp === p.maxHp, [s.trinkets.flies.length, p.hp]);
  p = rig(['banana'], [[300, 134]]); input.mx = 1; input.dodgePressed = true; step(0.4); input.mx = 0;
  const peels = s.trinkets.peels.length; e = s.enemies[0]; Object.assign(e, { x: 101, y: 134 }); step(0.1);
  check('a dodge leaves a peel, and whoever steps on it falls', peels === 1 && e.state === 'stun' && !s.trinkets.peels.length, [peels, e.state]);

  // --- Pickaxe
  p = rig([], [[300, 60]]); s.room.props = [{ kind: 'rock', c: 8, r: 8 }]; s.enterRoom(s.room, null); p.placeAt(116, 136); input.aimX = 200; input.aimY = 136; attack(0.4);
  const rock = s.props.list.length; p.takeArtifact('pickaxe'); p.placeAt(116, 136); attack(0.6);
  check('only the Pickaxe breaks rocks', rock === 1 && s.props.list.length === 0, [rock, s.props.list.length]);

  // --- Followers: ball, mimic, hat
  p = rig(['ironBall'], [[130, 134]]); run(1.4, 1, 0); const rolled = lost(s.enemies[0]);
  check('the ball is dragged behind and hurts whoever it rolls over', rolled >= 12 && Math.hypot(s.trinkets.ball.x - p.x, s.trinkets.ball.y - p.y) < 27, [rolled, s.trinkets.ball.x, p.x]);
  p = rig(['tameMimic'], [[190, 134, 30]]); s.floor = 0; step(5);
  check('the Tame Mimic bites on its own', !s.enemies.length || lost(s.enemies[0]) > 975, s.enemies.map((q) => q.hp));
  check('and its victim leaves a coin', !s.enemies.length && p.coins + s.pickups.length > 0, [p.coins, s.pickups.length]);
  p = rig(['throwingHat'], [[200, 134]]); step(0.2); const flying = s.trinkets.hatAway; step(1.8);
  check('the hat flies off, hits and comes back', flying && !s.trinkets.hatAway && near(lost(s.enemies[0]), 22), [flying, s.trinkets.hatAway, lost(s.enemies[0])]);

  // --- Numbers that depend on the state
  p = rig(['retort'], [[300, 134]]); e = s.enemies[0]; e.ignite(); e.poison(); const at = e.hp; p.strike(e, 10, 0, 0, false);
  check('the Alembic counts effects on the enemy', near(at - e.hp, 14), at - e.hp);
  p = rig(['trainingData'], [[300, 134], [300, 60, 1000, 'ghoul']]); for (let i = 0; i < 7; i++) { p.hp = p.maxHp; p.invulnerable = 0; p.hurt(1, 0, 0, 'skeleton'); }
  s.enemies.forEach((q) => p.strike(q, 10, 0, 0, false));
  check('Training Data works against the kind that has hit the hero', near(lost(s.enemies[0]), 15) && near(lost(s.enemies[1]), 10), s.enemies.map(lost));
  p = rig(['hamster'], [[440, 210]], { spells: ['frost'] }); p.spellCharge[0] = 0; for (let i = 0; i < 10; i++) { run(0.75, 1); run(0.75, -1); }
  check('the hamster charges spells while the hero runs', p.spellCharge[0] === 1, p.spellCharge[0]);
  p = rig(['trousers'], [[440, 210]]); const walk = s.trinkets.haste; p.invulnerable = 0; p.hurt(1, 0, 0, 'skeleton'); const flee = s.trinkets.haste; step(3.6);
  check('Brown Trousers run after a hit', walk === 1 && near(flee * 100, 125) && s.trinkets.haste === 1, [walk, flee]);
  p = rig(['coffee'], [[440, 210]]); const busy = s.trinkets.haste; wins();
  check('Cold Coffee works outside of fights', busy === 1 && near(s.trinkets.haste * 100, 130), [busy, s.trinkets.haste]);
  const plain = rig([]), was = [plain.maxHp, plain.might, plain.mods.attackSpeed, plain.mods.moveSpeed, plain.mods.spellPower, plain.mods.vision]; p = rig(['fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot']);
  check('the small ones change what they say', p.maxHp === was[0] + 4 && p.might > was[1] && p.mods.attackSpeed > was[2] && p.mods.moveSpeed > was[3] && p.mods.spellPower > was[4] && p.mods.vision > was[5], was);

  // --- Treasure
  p = rig(['treasureMap']); let marked = s.dungeon.rooms.filter((r) => r.treasure);
  check('the map marks one room', marked.length === 1 && marked[0].kind === 'fight', marked.map((r) => r.kind));
  marked[0].waves = []; s.enterRoom(marked[0], null); step(0.3); const x = marked[0].treasure; p.placeAt(x.x, x.y); step(0.1);
  const ask = s.trinkets.prompt; press('KeyF'); step(0.4);
  check('there the hero digs something out', ask && x.dug && s.pickups.length + p.coins + p.bombs + p.keys > 0 && !s.trinkets.prompt, [ask, x, s.pickups.length]);
  s.floor = 1; s.startFloor(); marked = s.dungeon.rooms.filter((r) => r.treasure);
  check('and so it is on the next floor', marked.length === 1 && !marked[0].treasure.dug, marked.length);

  // --- Regenerate
  p = calm(['regenerate']); s.room.pickups = [{ kind: 'artifact', id: 'belt', offer: false, x: 160, y: 134 }]; s.enterRoom(s.room, null); step(0.2); p.placeAt(160, 146); step(0.1);
  const words = s.prompt.text; press('KeyF', 0.9); const now = s.pickups[0]?.spot.id;
  check('holding the key turns a thing into another', words.includes('\n') && now && now !== 'belt' && !p.has('belt') && !p.has(now), [words, now]);
  press('KeyF', 0.05);
  check('once on a floor, and a short press takes it', p.has(now) && !s.trinkets.canRegenerate, [...p.artifacts]);
  p = calm(['regenerate']); s.room.pickups = [{ kind: 'artifact', id: 'belt', offer: false, x: 160, y: 134 }]; s.enterRoom(s.room, null); step(0.2); p.placeAt(160, 146); step(0.1); press('KeyF', 0.2);
  check('a short press takes the thing also before that', p.has('belt') && s.trinkets.canRegenerate, [...p.artifacts]);

  // --- Shop
  let there = shop([]); const usual = there.room.pickups.filter((q) => q.kind === 'artifact').length; there = shop(['loyalty']); p = there.p;
  const things = there.room.pickups.filter((q) => q.kind === 'artifact');
  check('a regular customer finds one artifact more', usual === 2 && things.length === 3 && there.room.pickups.length === 6, [usual, things.length, there.room.pickups.length]);
  const [first, second] = things, full = first.price, half = s.priceOf(first.price); p.placeAt(first.x, first.y + 12); step(0.1); press('KeyF'); step(0.2);
  check('and the first purchase costs half', half === Math.ceil(full / 2) || half === Math.round(full / 2), [full, half]);
  check('the first one only', p.coins === 99 - half && p.has(first.id) && s.priceOf(second.price) === second.price, [p.coins, half, s.priceOf(second.price), second.price]);
  there = shop(['belt', 'magnet', 'thirdHand', 'pawnTicket'], 0); p = there.p; const { image } = s.shop, loot = p.mods.luck;
  p.placeAt(image.x, image.y + 32); step(0.1); press('KeyF'); step(0.4);
  const offered = [...(s.choice ?? [])];
  check('the Pawn Ticket opens the table, the newest first', s.choiceKind === 'pawn' && offered.join() === 'magnet,belt', offered);
  s.decline(); step(0.1);
  check('the hero may keep everything', !s.choice && p.coins === 0 && p.has('magnet'), p.coins);
  p.placeAt(image.x, image.y + 32); step(0.3); press('KeyF'); step(0.4); s.pick(0); step(0.2);
  check('or sell a thing, and what it gave is gone with it', p.coins === 8 && !p.has('magnet') && near(p.mods.luck * 100, loot * 100 - 15) && !s.choice, [p.coins, [...p.artifacts], p.mods.luck, loot]);

  // --- Saving
  p = calm(['bottle', 'trainingData']); s.trinkets.bottled = 2; p.invulnerable = 0; p.hurt(1, 0, 0, 'skeleton'); const saved = JSON.parse(JSON.stringify(s.trinkets.save()));
  check('what they remember can be saved', saved.bottled === 2 && saved.lessons.skeleton === 1, saved);
  return results;
});
await finish(browser, report('Trinkets', results, errors));
