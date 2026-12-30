// Checks the background: statues and rocks of every floor, and the small animals, which flee, come back and never get in the way.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, step, setup } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const animals = () => s.critters.list, here = () => animals().filter((a) => a.here), kinds = (list = animals()) => [...new Set(list.map((a) => a.kind))].sort();
  /** A floor of a run with the given seed. */
  const go = (floor, seed) => { setup(); s.player.hurt = () => false; Object.assign(s, { floor, seed, seenPlans: [] }); s.startFloor(); };
  const enter = (room, cleared = true) => { room.cleared = cleared; room.mood = 'lit'; s.enterRoom(room, null); };

  const OWN = [['bat', 'moth', 'rat'], ['bat', 'beetle', 'moth'], ['crab', 'fish', 'rat'], ['moth', 'rat', 'salamander']];
  const looks = OWN.map(() => new Set()), met = OWN.map(() => new Set()), secret = [], tidy = [], same = [], loud = new Set(), mute = new Set();
  for (const floor of [0, 1, 2, 3]) for (const seed of [3, 4]) {
    go(floor, seed);
    for (const room of s.dungeon.rooms) {
      if (room.kind === 'final') continue;
      enter(room);
      const drawn = () => s.props.list.filter((q) => ['statue', 'broken', 'rock'].includes(q.spot.kind)).map((q) => q.image.texture.key);
      const first = drawn();
      // What the hero can walk over is drawn quietly, and what stops them is not
      for (const { spot, x, y, image } of s.props.list) { const quiet = image.texture.key.includes('~'); if (s.grid.solidAt(x, y) === quiet) (quiet ? mute : loud).add(spot.kind); }
      for (const key of first) looks[floor].add(key);
      enter(room);
      same.push(first.join() === drawn().join());
      if (room.kind === 'secret') secret.push(animals().length);
      else if (room.kind === 'armory' || room.kind === 'shop' || room.theme === 'grimoire') tidy.push(...kinds());
      else for (const kind of kinds()) met[floor].add(kind);
    }
  }
  check('every floor has animals of its own', met.every((set, floor) => [...set].sort().join() === OWN[floor].join()), met.map((set) => [...set]));
  check('they live in hidden rooms too; in those somebody looks after there are only moths', secret.every((n) => n > 0) && [...new Set(tidy)].join() === 'moth', [secret, tidy]);
  const only = (floor, names) => names.every((name) => looks[floor].has(name) && looks.every((set, other) => other === floor || !set.has(name)));
  check('statues and rocks differ from floor to floor', only(0, ['rock-ivy', 'statue-angel']) && only(1, ['rock-roots', 'statue-webbed']) && only(2, ['rock-chained', 'statue-ringer']) && looks[3].size > 3, looks.map((set) => [...set]));
  check('nothing misses its drawing', looks.every((set) => [...set].every((key) => s.textures.exists(key) && key !== '__MISSING')), looks.map((set) => [...set]));
  const bold = ['chainhook', 'coinjar', 'coinscales', 'hoard', 'shoplantern', 'spikes'];
  check('nobody can take a thing on the floor for an obstacle', mute.size === 0 && [...loud].every((kind) => bold.includes(kind)), [[...mute], [...loud]]);
  check('a room looks the same when the hero returns', same.every(Boolean), same.filter((ok) => !ok).length);

  /** Animals of one kind in the calm entrance of a floor, with the hero out of their sight. */
  const alone = (floor, kind) => {
    for (let seed = 1; seed < 60; seed++) {
      go(floor, seed);
      for (let tries = 0; tries < 6; tries++) {
        enter(s.dungeon.rooms[0]);
        const animal = here().find((a) => a.kind === kind);
        if (animal) { step(0.05); return animal; }
      }
    }
    return null;
  };
  /** The hero walks up to an animal. */
  const visit = (animal, dx = 20) => { s.player.placeAt(Math.max(24, Math.min(456, animal.image.x + dx)), Math.max(46, Math.min(216, animal.image.y))); };

  for (const [floor, kind] of [[0, 'rat'], [0, 'bat'], [1, 'beetle']]) {
    const animal = alone(floor, kind);
    visit(animal);
    const x = animal.image.x;
    step(0.6);
    const off = Math.abs(animal.image.x - x) > 12 || !animal.here;
    // It may be back a few seconds after it has gone, so the moment it leaves is what counts
    let gone = !animal.here && !animal.image.visible;
    for (let i = 0; i < 50 && !gone; i++) { step(0.1); gone = !animal.here && !animal.image.visible; }
    check(`the ${kind} flees from the hero`, off && gone, [x, animal.image.x, animal.here]);
    s.player.placeAt(240, 134);
    let back = false;
    for (let i = 0; i < 30 && !back; i++) { step(1); back = animal.here; }
    check(`the ${kind} comes back later`, back);
  }

  // Spiders: only in hidden rooms
  const webs = [];
  for (const [floor, id] of [[0, 'book'], [1, 'maproom'], [2, 'mirror']]) {
    window.arena.hidden(id, { floor });
    s.player.placeAt(240, 200);
    const spider = s.critters.list.find((a) => a.kind === 'spider');
    let lowest = 0, lonely = true;
    for (let i = 0; i < 60; i++) { step(0.4); if (spider.here) lowest = Math.max(lowest, spider.image.y); }
    for (let i = 0; i < 60 && !(spider.here && spider.image.y > 36); i++) step(0.4);
    const down = here().filter((a) => a.kind === 'spider').map((a) => a.image.x);
    down.forEach((x, i) => down.forEach((y, k) => { if (k > i && Math.abs(x - y) < 60) lonely = false; }));
    s.player.placeAt(Math.max(30, Math.min(450, spider.image.x)), 60); step(0.1);
    const curled = spider.image.frame.name; step(1.2);
    webs.push([lowest > 36 && lowest <= 78, lonely, curled === 'f2', !spider.here && !spider.thread.visible]);
  }
  check('a spider comes down on its thread, curls up when the hero is near and climbs back', webs.every((w) => w.every(Boolean)) && met.every((set) => !set.has('spider')), webs);

  const crab = alone(2, 'crab');
  visit(crab, 14); step(0.2);
  const hidden = crab.image.frame.name; s.player.placeAt(crab.image.x > 240 ? 60 : 420, 134); step(1.8);
  const out2 = crab.image.frame.name;
  check('the crab hides in its bell and looks out again', hidden === 'f3' && out2 !== 'f3', [hidden, out2]);

  let dry = 0, seen = 0;
  for (let round = 0; round < 6; round++) {
    const fish = alone(2, 'fish'), school = here().filter((a) => a.kind === 'fish');
    seen += school.length;
    for (let i = 0; i < 40; i++) { if (i % 10 === 0) visit(fish, 10); step(0.2); dry += school.filter((a) => !a.swims(a.image.x, a.image.y)).length; }
  }
  check('fish never leave the water', seen > 6 && dry === 0, [seen, dry]);

  const moth = alone(0, 'moth');
  let far = 0;
  for (let i = 0; i < 60; i++) { step(0.2); far = Math.max(far, Math.min(...[...s.torches.map((t) => [t.sprite.x, t.sprite.y - 10]), ...s.props.flames.map((f) => [f.x, f.y])].map(([x, y]) => Math.hypot(moth.image.x - x, moth.image.y - y)))); }
  check('the moth keeps to the flames', far > 5 && far < 45, far);

  // A fight: whatever is on the floor runs away before anybody could take it for an enemy
  const left = [];
  for (const floor of [0, 1, 2, 3]) for (const seed of [5, 6, 7]) {
    go(floor, seed);
    const room = s.dungeon.rooms.find((r) => r.kind === 'fight' && r.theme !== 'grimoire');
    enter(room, false);
    const hp = s.player.hp;
    step(4.5);
    left.push([...kinds(here().filter((a) => a.kind !== 'moth' && a.kind !== 'fish' && !(a.kind === 'crab' && a.image.frame.name === 'f3'))), hp - s.player.hp, s.critters.list.some((a) => s.enemies.includes(a))]);
  }
  check('in a fight the animals run away or hide', left.every((l) => l.length === 2 && l[0] === 0 && !l[1]), left);

  go(0, 3); enter(s.dungeon.rooms.find((r) => r.kind === 'final'), false);
  check('the arena of a boss has none', animals().length === 0, kinds());
  const count = s.children.length; for (let i = 0; i < 12; i++) enter(s.dungeon.rooms[0]);
  const after = s.children.length; for (let i = 0; i < 12; i++) enter(s.dungeon.rooms[0]);
  check('nobody stays behind when the hero leaves', Math.abs(s.children.length - after) < 12, [count, after, s.children.length]);
  return out;
});
await finish(browser, report('Life', results, errors));
