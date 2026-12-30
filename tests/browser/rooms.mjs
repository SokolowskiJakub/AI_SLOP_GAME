// Checks room furnishings: breaking things, powder kegs, bombs, rocks, spikes, chests, loot and armor.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, attack, cast, setup, lost, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  /** The hero stands on tile (6, 8), that is at x = 100. */
  const furnish = (props, options, pits = []) => {
    const p = setup(options);
    // The Wanderer's luck and key would change the counts
    p.keys = 0;
    p.mods.luck = 1;
    s.room.props = props;
    s.room.pits = pits;
    s.grid = new s.grid.constructor();
    for (const [c, r] of pits) s.grid.dig(c, r);
    s.props.build(props);
    return p;
  };
  /** The luck of the run gives only this value for a moment. */
  const roll = (value, fn) => { s.luck = (...of) => Object.assign(Object.create(Object.getPrototypeOf(s).luck.apply(s, of)), { next: () => value }); try { fn(); } finally { delete s.luck; } };

  let props = [{ kind: 'barrel', c: 7, r: 7 }, { kind: 'pillar', c: 7, r: 8 }];
  let p = furnish(props);
  const blocked = s.grid.isSolid(7, 7);
  attack(0.2);
  check('the sword breaks a barrel, not a pillar', blocked && props[0].gone && !s.grid.isSolid(7, 7) && !props[1].gone && s.grid.isSolid(7, 8), props);

  props = [{ kind: 'crate', c: 12, r: 8 }];
  p = furnish(props, { weapon: 'bow', dummies: [[260, 134]] });
  attack(1.1); step(1);
  check('a full draw pierces a crate and hits further', props[0].gone && lost(s.enemies[0]) > 0, [props[0].gone, lost(s.enemies[0])]);

  props = [{ kind: 'keg', c: 8, r: 7 }, { kind: 'keg', c: 10, r: 7 }, { kind: 'jar', c: 11, r: 8 }];
  p = furnish(props, { dummies: [[155, 134], [400, 134]] });
  p.aim = 0; s.props.smashAt(136, 120); step(0.3);
  const early = props[0].gone;
  step(2);
  check('a powder keg hisses, explodes and sets off the next one', !early && props.every((q) => q.gone) && near(lost(s.enemies[0]), 72) && lost(s.enemies[1]) === 0 && p.hp === 8, [early, props.map((q) => q.gone), s.enemies.map(lost), p.hp]);

  props = [{ kind: 'spikes', c: 6, r: 8 }];
  p = furnish(props);
  p.placeAt(104, 138); step(0.4);
  const waiting = p.hp; step(0.3);
  check('spikes hurt after standing for a moment', waiting === 10 && p.hp === 9, [waiting, p.hp]);
  p = furnish([{ kind: 'spikes', c: 7, r: 8 }]);
  p.placeAt(104, 138); input.mx = 1; step(1);
  check('running over spikes is safe', p.hp === 10 && p.x > 150, [p.hp, p.x]);

  props = [{ kind: 'barrel', c: 9, r: 7 }];
  p = furnish(props);
  s.enemies = []; s.pending.push({ kind: 'ghoul', x: 220, y: 126, t: 0, rune: { destroy() {} } }); step(0.05);
  const ghoul = s.enemies[0]; ghoul.state = 'strike'; ghoul.dir = Math.PI; ghoul.t = 0.6; step(0.35);
  check('a charging ghoul rams through a barrel', props[0].gone && ghoul.state === 'strike' && ghoul.x < 150, [props[0].gone, ghoul.state, ghoul.x]);

  // Chests and keys
  const chestRoom = (kind) => { props = [{ kind, c: 6, r: 7 }]; p = furnish(props); p.placeAt(104, 140); s.waves = []; };
  chestRoom('chest');
  s.interact();
  const inFight = props[0].open;
  s.room.cleared = true;
  roll(0.01, () => s.interact());
  check('a chest opens only after the fight', !inFight && props[0].open && s.pickups.length === 2, [inFight, props[0].open, s.pickups.length]);
  p = furnish([{ kind: 'chest', c: 6, r: 7 }, { kind: 'pillar', c: 5, r: 8 }, { kind: 'pillar', c: 6, r: 8 }, { kind: 'pillar', c: 7, r: 8 }]);
  s.dropLoose('key', 104, 140);
  const lying = s.pickups.at(-1).spot;
  check('an item does not drop into a pillar', !s.grid.boxHits(lying.x, lying.y - 3, 4, 3), lying);
  chestRoom('strongbox'); s.room.cleared = true;
  s.interact();
  const shut = !props[0].open;
  s.dropLoose('key', 104, 142); step(0.1);
  const got = p.keys;
  roll(0.01, () => s.interact()); step(0.1);
  check('the iron chest wants a key and can hide an artifact', shut && got === 1 && p.keys === 0 && props[0].open && s.pickups.filter((k) => k.spot.kind === 'artifact').length === 1, [shut, got, p.keys, s.pickups.map((k) => k.spot.kind)]);
  const prize = s.pickups.find((k) => k.spot.kind === 'artifact');
  p.placeAt(104, 111); const above = s.nearestItem() === prize; p.placeAt(104, 140);
  check('the artifact jumps out onto the chest, within reach from every side', prize.spot.x === 104 && prize.spot.lift > 0 && Math.abs(prize.spot.y - 134) < 1 && above && s.nearestItem() === prize, [prize.spot, above]);
  s.enterRoom(s.room, null);
  check('an opened chest and its offer stay after coming back', s.props.chestNear(104, 130, 40) === null && s.pickups.length === 1, s.pickups.length);

  // The armory: no fight, two artifacts on pedestals, and only one of them can be taken
  p = furnish([]);
  const armory = s.dungeon.rooms.find((r) => r.kind === 'armory'), dir = Object.keys(armory.doors)[0];
  s.enterRoom(armory, dir); step(0.5);
  const goods = s.pickups.map((k) => k.spot);
  check('the armory shows two artifacts and has no enemies', goods.length === 2 && goods.every((g) => g.kind === 'artifact' && g.lift) && !s.enemies.length && !s.pending.length && s.room.cleared && s.room.mood === 'calm', goods);
  p.placeAt(goods[0].x, goods[0].y + 4); s.interact(); step(0.1);
  check('one artifact taken, the other one is gone', p.artifacts.size === 1 && p.has(goods[0].id) && !s.pickups.length, [...p.artifacts]);
  s.enterRoom(s.dungeon.rooms[armory.doors[dir]], null); s.enemies.forEach((e) => e.destroy()); s.enemies = []; s.enterRoom(armory, dir); step(0.1);
  check('the armory does not fill up again', !s.pickups.length && armory.props.filter((q) => q.kind === 'pedestal').length === 2, s.pickups.length);

  // The shop: goods with prices, a keeper who takes coins, and rats who do not like bombs
  p = furnish([]);
  const shop = s.dungeon.rooms.find((r) => r.kind === 'shop'), into = Object.keys(shop.doors)[0];
  s.enterRoom(shop, into); step(0.5);
  const ware = (test) => s.pickups.find((k) => test(k.spot));
  const wares = s.pickups.map((k) => k.spot);
  check('the shop sells two artifacts and three small things', wares.length === 5 && wares.every((g) => g.price > 0 && g.lift) && wares.filter((g) => g.id).length === 2 && s.room.cleared && !s.pending.length, wares.map((g) => [g.kind, g.price]));
  const gem = ware((g) => g.id).spot;
  p.coins = gem.price - 1; p.placeAt(gem.x, gem.y + 4); s.interact(); step(0.1);
  const refused = p.coins === gem.price - 1 && !p.artifacts.size && s.pickups.length === 5;
  p.coins = gem.price + 2; s.interact(); step(0.1);
  check('an artifact is sold only for its full price, and the other one stays', refused && p.coins === 2 && p.has(gem.id) && s.pickups.length === 4, [refused, p.coins, s.pickups.length]);
  const cheap = { kind: 'heart', x: 100, y: 200, price: 4 };
  shop.pickups.push(cheap); s.showPickup(cheap);
  p.coins = 9; p.hp = p.maxHp; p.placeAt(100, 200); step(0.2); s.interact(); step(0.1);
  const honest = p.coins === 9 && ware((g) => g === cheap);
  p.hp = p.maxHp - 2; step(0.2);
  const waits = p.hp === p.maxHp - 2;
  s.interact(); step(0.1);
  check('a heart is not sold to the healthy, and nobody pays by walking over it', honest && waits && p.coins === 5 && p.hp === p.maxHp && !ware((g) => g === cheap), [!!honest, waits, p.coins, p.hp]);
  p.bombs = 1; p.placeAt(240, 200); s.placeBomb(); p.placeAt(420, 60); step(3);
  const coat = shop.props.find((q) => q.kind === 'keeper').open;
  check('a bomb scares the rats out of the coat, and they take the goods along', coat && !ware((g) => g.price) && s.pickups.length > 0 && s.pickups.every((k) => k.spot.kind === 'silver'), s.pickups.map((k) => k.spot.kind));
  s.enterRoom(s.dungeon.rooms[shop.doors[into]], null); s.enemies.forEach((e) => e.destroy()); s.enemies = []; s.enterRoom(shop, into); step(0.2);
  check('the shop stays closed after that', !s.shop.open && !ware((g) => g.price), s.pickups.length);

  // Gates: an arch for every look and all four walls, and five frames of its door. Nothing closes at the Witch and the Cleric
  const missing = [], SIDES = ['n', 's', 'w', 'e'], frames = (key) => (s.textures.exists(key) ? s.textures.get(key).getFrameNames().length : 0);
  for (const d of SIDES) {
    for (const look of ['', '-boss', '-grimoire', '-armory', '-shop', '-arena', '-witch', '-cleric', '-vat', '-penance']) if (!s.textures.exists(`arch${look}-${d}`)) missing.push(`arch${look}-${d}`);
    for (const look of ['', '-boss', '-grimoire', '-armory', '-shop', '-arena', '-vat', '-penance']) if (frames(`gate${look}-${d}`) !== 5) missing.push(`gate${look}-${d}`);
  }
  check('every gate has all its pictures', !missing.length, missing);
  p = furnish([]);
  const next = s.dungeon.rooms.find((r) => Object.values(r.signs).includes('shop')), toShop = Object.keys(next.signs).find((d) => next.signs[d] === 'shop');
  s.enterRoom(next, null); step(0.1);
  const hung = s.gates.find((g) => g.dir === toShop).bars.texture.key;
  check('the shop has its own gate in the next room', hung === `gate-shop-${toShop}`, hung);

  // Locked doors: below the first floor special rooms want a key
  p = furnish([]);
  s.floor = 1; s.startFloor(); step(0.1);
  const vault = s.dungeon.rooms.find((r) => r.locked), hall = s.dungeon.rooms[Object.values(vault.doors)[0]], side = Object.keys(hall.doors).find((d) => hall.doors[d] === vault.id);
  hall.cleared = true; s.enterRoom(hall, null);
  const AT = { n: [240, 46], s: [240, 216], w: [26, 132], e: [454, 132] }[side], PUSH = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[side];
  p.keys = 0; p.placeAt(...AT); [input.mx, input.my] = PUSH; step(1); s.interact(); step(0.2);
  const stopped = s.room === hall && vault.locked;
  p.keys = 2; p.placeAt(...AT); s.interact(); const paid = p.keys; step(1.5);
  input.mx = input.my = 0;
  check('a locked door stops the hero until they spend a key', stopped && paid === 1 && !vault.locked && s.room === vault, [stopped, paid, vault.locked, s.room.kind]);
  s.floor = 0;

  // The Grimoire: lecterns wait from the start, spells appear on them after the fight
  p = furnish([]);
  const library = s.dungeon.rooms.find((r) => r.reward === 'spell'), way = Object.keys(library.doors)[0];
  s.enterRoom(library, way); step(0.1);
  const lecterns = library.props.filter((q) => q.kind === 'lectern'), empty = !s.pickups.length && s.pending.length > 0;
  s.waves = []; s.pending = []; s.enemies.forEach((e) => e.destroy()); s.enemies = []; step(0.1);
  const spells = s.pickups.map((k) => k.spot).filter((k) => k.kind === 'spell');
  check('spells of the Grimoire appear on its lecterns after the fight', lecterns.length === 2 && empty && spells.length === 2 && spells.every((k, i) => k.lift && k.x === (lecterns[i].c + 1) * 16), [lecterns, empty, spells]);
  const stack = library.props.filter((q) => ['books', 'bookpile'].includes(q.kind));
  stack.forEach((q) => s.props.smashAt(q.c * 16 + 8, q.r * 16 + 8));
  check('piles of books fall apart', stack.length > 1 && stack.every((q) => q.gone), stack.length);

  chestRoom('strongbox'); s.room.cleared = true; p.keys = 40;
  const RICH = ['armor', 'twoHearts', 'coinPile', 'twoKeys', 'twoBombs', 'fullArmor', 'goldBar'];
  let gems = 0, plain = 0, poor = 0;
  for (let i = 0; i < 40; i++) {
    s.deck.shuffle();
    props[0].open = false; s.enterRoom(s.room, null); s.room.cleared = true; p.placeAt(104, 140);
    s.interact();
    if (s.pickups.some((k) => k.spot.kind === 'artifact')) gems++;
    else { plain++; if (s.pickups.length !== 4 || !s.pickups.some((k) => RICH.includes(k.spot.kind))) poor++; }
    s.pickups.forEach((k) => s.dropPickup(k)); s.pickups = []; s.room.pickups = []; s.souls.forEach((q) => q.image.destroy()); s.souls = [];
  }
  check('usually the iron chest holds four things, and one of them is worth the key', gems > 1 && gems < 22 && plain === 40 - gems && !poor, [gems, plain, poor]);

  // A bomb opens the iron chest as well, for half of the loot
  let burned = 0, half = 0, kept = 0;
  const blast = () => { s.deck.shuffle(); p.placeAt(104, 146); p.bombs = 1; p.hp = p.maxHp; p.invulnerable = 9; s.placeBomb(); p.placeAt(240, 200); step(1.5); };
  p.keys = 0;
  for (let i = 0; i < 24; i++) {
    props[0] = { kind: 'strongbox', c: 6, r: 7 }; s.room.props = props; s.enterRoom(s.room, null); s.room.cleared = true;
    blast();
    if (props[0].blown && s.pickups.length === 2 && !s.pickups.some((k) => k.spot.id)) half++;
    if (props[0].lost) burned++;
    s.pickups.forEach((k) => s.dropPickup(k)); s.pickups = []; s.room.pickups = [];
  }
  check('a bomb saves two things from an iron chest and burns the artifact', half === 24 && burned > 0 && burned < 16, [half, burned]);
  p.artifacts.add('belt');
  for (let i = 0; i < 12; i++) {
    props[0] = { kind: 'strongbox', c: 6, r: 7 }; s.room.props = props; s.enterRoom(s.room, null); s.room.cleared = true;
    blast();
    if (props[0].open && !props[0].blown && (s.pickups.length === 4 || s.pickups.some((k) => k.spot.id))) kept++;
    s.pickups.forEach((k) => s.dropPickup(k)); s.pickups = []; s.room.pickups = [];
  }
  p.artifacts.delete('belt');
  props[0] = { kind: 'strongbox', c: 6, r: 7 }; s.room.props = props; s.enterRoom(s.room, null); s.room.cleared = true;
  s.mineBlast(104, 130, { radius: 46, damage: 36, playerDamage: 0 }); step(0.1);
  check("the Sapper's Belt loses nothing, and a powder keg does not open the chest", kept === 12 && !props[0].open, [kept, props[0].open]);

  // Drops after clearing: not always, and all from one pool in which the more valuable is the rarer
  p = furnish([]);
  p.hp = 1;
  const seen = {};
  const clear = () => {
    s.pickups.forEach((k) => s.dropPickup(k)); s.pickups = []; s.room.pickups = [];
    s.clearRoom();
    return s.pickups.filter((k) => !k.spot.offer).map((k) => k.spot.kind);
  };
  let pairs = 0, nothing = 0;
  const RUNS = 3000;
  for (let i = 0; i < RUNS; i++) {
    const got = clear();
    if (got.length > 1) pairs++;
    if (!got.length) nothing++;
    for (const kind of got) seen[kind] = (seen[kind] ?? 0) + 1;
  }
  check('sometimes nothing drops, even for a hero close to death', nothing > RUNS * 0.55 && nothing < RUNS * 0.65, nothing);
  check('two things at once are rare', pairs > RUNS * 0.014 && pairs < RUNS * 0.036, pairs);
  const tiers = [['halfHeart'], ['heart', 'helmet', 'silver'], ['key', 'bomb', 'gold'], ['armor'], ['twoHearts', 'coinPile'], ['twoKeys', 'twoBombs'], ['fullArmor', 'goldBar']];
  const usual = tiers.map((tier) => tier.reduce((sum, kind) => sum + (seen[kind] ?? 0), 0) / tier.length);
  check('everything can drop, and the more valuable the rarer', Object.keys(seen).length === 14 && usual.every((n, i) => !i || n < usual[i - 1]), seen);
  // Luck adds only a little to the number of things, the rest makes them better
  const better = ['armor', ...tiers.slice(4).flat()], share = (luck) => {
    p.mods.luck = luck;
    let all = 0, good = 0;
    for (let i = 0; i < 1500; i++) for (const kind of clear()) { all++; if (better.includes(kind)) good++; }
    p.mods.luck = 1;
    return [all / 1500, good / all];
  };
  const [few] = share(0.5), [some, plainly] = share(1.4), [same, richly] = share(1.9);
  check('nobody is lucky after every fight, but the luckier the hero, the better the loot', few > 0.17 && few < 0.26 && some > 0.48 && some < 0.59 && same > 0.48 && same < 0.59 && plainly > 0.3 && plainly < 0.46 && richly > 0.54 && richly < 0.7, [few, some, plainly, same, richly]);
  s.room.reward = 'spell';
  let extra = 0;
  for (let i = 0; i < 200; i++) if (clear().length) extra++;
  s.room.reward = null;
  check('next to an offer hardly anything else drops', extra < 30, extra);
  const gains = () => s.children.list.filter((o) => o.name === 'gain'), labels = [];
  const wallet = (kind) => {
    p = furnish([]); gains().forEach((o) => o.destroy()); s.dropLoose(kind, p.x, p.y); step(0.05);
    labels.push(gains().map((o) => o.text ?? o.texture.key).join(' '));
    return p.coins;
  };
  const worth = ['silver', 'gold', 'coinPile', 'goldBar'].map(wallet);
  check('four kinds of coins are worth 1, 5, 10 and 20', worth.join() === '1,5,10,20', worth);
  check('a picked up coin shows its worth and its own picture', labels.join() === '+1 silver,+5 coin,+10 coinPile,+20 goldBar', labels);
  const twin = (kind) => { p = furnish([]); p.hp = 2; s.dropLoose(kind, p.x, p.y); step(0.05); return [p.hp, p.armor, p.keys, p.bombs]; };
  const twins = ['twoHearts', 'fullArmor', 'twoKeys', 'twoBombs'].map(twin);
  check('double things give twice as much, and armor with a helmet half as much again', twins.join('|') === '6,0,0,1|2,3,0,1|2,0,2,1|2,0,0,3', twins);

  // Pits stop walkers, not shots
  const chasm = [[9, 7], [9, 8], [10, 7], [10, 8]];
  p = furnish([], { dummies: [[200, 134]] }, chasm);
  input.mx = 1; step(1.2); input.mx = 0;
  const edge = p.x;
  input.dodgePressed = true; input.mx = 1; step(0.5); input.mx = 0;
  check('the hero neither walks nor rolls over a pit', edge < 145 && p.x < 145, [edge, p.x]);
  p = furnish([], { weapon: 'crossbow', dummies: [[200, 134]] }, chasm);
  attack(0.1); step(0.5);
  check('shots fly over a pit', lost(s.enemies[0]) > 0, lost(s.enemies[0]));
  p = furnish([], { weapon: 'crossbow', relics: ['gauntlet'], dummies: [[125, 134]] }, chasm);
  p.placeAt(70, 134); attack(0.05); step(0.6);
  check('a bolt drags an enemy only to the edge of a pit, and that does not hurt', s.enemies[0].x < 144 && s.enemies[0].x > 130 && near(lost(s.enemies[0]), 50), [s.enemies[0].x, lost(s.enemies[0])]);
  p = furnish([], { dummies: [[200, 134]] }, chasm);
  s.enemies[0].step(-80, 0);
  check('enemies cannot be pushed into a pit', s.enemies[0].x > 176, s.enemies[0].x);
  p = furnish([], { spells: ['blink'], dummies: [[260, 60]] }, chasm);
  input.aimX = 200; cast(0, 0.05);
  check('Shadow Step jumps over a pit', p.x > 176, p.x);

  const pick = (kind) => { s.dropLoose(kind, p.x, p.y); step(0.05); };
  p = furnish([]); p.hp = 5;
  pick('halfHeart'); const h1 = p.hp; pick('heart');
  check('half a heart heals one half, a heart two', h1 === 6 && p.hp === 8, [h1, p.hp]);
  pick('helmet'); const a1 = p.armor; pick('armor');
  check('armor adds up', a1 === 1 && p.armor === 3, [a1, p.armor]);
  p.hurt(2, 0, 0); const mid = [p.hp, p.armor]; step(1.2); p.hurt(2, 0, 0);
  check('armor takes the hit first, the rest goes to the heart', mid.join() === '8,1' && p.hp === 7 && p.armor === 0, [mid, p.hp, p.armor]);
  p.armor = p.maxHp; s.pickups = []; s.room.pickups = []; pick('armor');
  check('with full armor the piece stays on the floor', s.pickups.length === 1 && p.armor === p.maxHp, [s.pickups.length, p.armor]);

  // Rocks: weapons and spells are too weak, gunpowder crushes them
  const gone = (list) => list.map((q) => !!q.gone).join();
  props = [{ kind: 'rock', c: 7, r: 8 }, { kind: 'rock', c: 8, r: 8 }];
  p = furnish(props, { weapon: 'axe', spells: ['fireball'], dummies: [[400, 40]] });
  attack(1.5); window.arena.cast(0, 1);
  check('the axe and the fireball do not crush rocks', gone(props) === 'false,false', props);

  props = [{ kind: 'rock', c: 8, r: 8 }, { kind: 'rock', c: 14, r: 8 }, { kind: 'keg', c: 9, r: 7 }];
  p = furnish(props);
  s.props.smashAt(152, 120); step(1);
  check('a powder keg crushes a nearby rock', gone(props) === 'true,false,true' && !s.grid.isSolid(8, 8), props);

  props = [{ kind: 'rock', c: 7, r: 8 }, { kind: 'rock', c: 14, r: 8 }];
  p = furnish(props, { dummies: [[130, 160]] });
  p.bombs = 1; s.placeBomb(); s.placeBomb();
  const placed = [p.bombs, s.bombs.length];
  p.placeAt(100, 40); step(1); const before = gone(props); step(0.5);
  check('a bomb goes off after a moment and crushes only nearby rocks', placed.join() === '0,1' && before === 'false,false' && gone(props) === 'true,false', [placed, before, props]);
  check('a bomb hurts enemies, a hero who walked away is fine', lost(s.enemies[0]) > 30 && p.hp === p.maxHp, [lost(s.enemies[0]), p.hp]);
  p = furnish([]); p.bombs = 1; s.placeBomb(); step(1.6);
  check('standing next to a bomb hurts', p.hp === p.maxHp - 2, p.hp);

  let ore = 0;
  for (let i = 0; i < 20; i++) {
    props = [{ kind: 'ore', c: 9, r: 8 }]; p = furnish(props);
    s.mineBlast(152, 134, { radius: 20, damage: 0, playerDamage: 0 });
    if (props[0].gone && s.pickups.length > 0) ore++;
  }
  check('crystals always drop something', ore === 20, ore);

  // A stash behind rocks in the middle of the room
  const ring = [];
  for (let c = 13; c <= 16; c++) for (let r = 7; r <= 9; r++) if (c === 13 || c === 16 || r !== 8) ring.push({ kind: 'rock', c, r });
  p = furnish(ring, { spells: ['blink'], dummies: [[400, 40]] });
  step(0.2);
  check('the stash cannot be reached', !s.reachable(240, 139), '');
  p.placeAt(190, 139); step(0.05); Object.assign(input, { aimX: 240, aimY: 132 }); window.arena.cast(0, 0.1);
  check('Shadow Step does not jump into a stash', !(p.x > 224 && p.x < 256 && p.y > 128 && p.y < 146), [p.x, p.y]);
  s.pickups = []; s.room.pickups = []; s.dropLoose('key', 240, 139);
  check('loot does not drop behind rocks', s.reachable(s.pickups[0].spot.x, s.pickups[0].spot.y), s.pickups[0].spot);
  s.room.reward = 'spell'; s.offer('spell');
  const offers = s.pickups.filter((k) => k.spot.offer);
  check('rewards are within reach too', offers.length === 2 && offers.every((k) => s.reachable(k.spot.x, k.spot.y)), offers.map((k) => k.spot));
  s.mineBlast(240, 132, { radius: 46, damage: 0, playerDamage: 0 }); step(0.3);
  check('a blast opens a stash', s.reachable(240, 139), '');

  s.room.mood = 'dark'; s.enterRoom(s.room, null); step(0.05);
  const dark = p.visionRadius; s.room.mood = 'lit';
  check('the hero sees less in a dark room', dark < p.visionRadius * 0.9, [dark, p.visionRadius]);

  // How dark a spot is: 0 lit, 255 black. The fog drifts, so a few pixels are averaged.
  const shade = (x, y) => { const d = s.textures.get('darkness').context.getImageData(x - 2, y - 2, 5, 5).data; let sum = 0; for (let i = 3; i < d.length; i += 4) sum += d[i]; return sum / 25; };
  p = furnish([{ kind: 'pillar', c: 8, r: 7 }, { kind: 'barrel', c: 8, r: 9 }]);
  p.placeAt(100, 123);
  // Averaged over the drift of the fog, which alone changes a spot by 40
  const now = s.clock, moments = [0, 5, 10, 20, 30, 40].map((t) => { s.clock = t; s.drawWorld(); return [shade(150, 120), shade(136, 118), shade(50, 120), shade(300, 120)]; });
  s.clock = now;
  const [behind, pillar, open, far] = [0, 1, 2, 3].map((i) => moments.reduce((sum, m) => sum + m[i], 0) / moments.length);
  check('a pillar throws a shadow and stays lit itself', behind > open + 40 && pillar < behind - 40, [behind, pillar, open]);
  check('darkness is thick outside the lamp', far > 240 && open < far - 40, [far, open]);
  p = furnish([{ kind: 'altar', c: 5, r: 5 }, { kind: 'altar', c: 23, r: 5 }, ...[4, 5, 6, 7, 8, 9, 10, 11].map((c) => ({ kind: 'crate', c, r: 10 }))]);
  const turns = s.props.list.map((q) => q.image.flipX);
  check('altars on both sides face each other, crates lie either way', turns[0] !== turns[1] && new Set(turns.slice(2)).size === 2, turns);
  return out;
});
await finish(browser, report('Rooms', results, errors));
