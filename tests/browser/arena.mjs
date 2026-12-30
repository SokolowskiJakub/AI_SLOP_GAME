// Shared test arena: controls game time and sets up a clean situation with dummies. Available in the browser as window.arena.
export const installArena = (page) => page.evaluate(() => {
  const game = window.__game, s = game.scene.getScene('game');
  game.loop.stop();
  let now = performance.now();
  const idle = { mx: 0, my: 0, aimX: 400, aimY: 127, attackPressed: false, attackHeld: false, dodgePressed: false, spellPressed: null };
  const input = { ...idle };
  s.readInput = () => { const i = { ...input }; input.dodgePressed = false; input.spellPressed = null; return i; };
  const step = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { now += 1000 / 60; game.headlessStep(now, 1000 / 60); } };
  const BOONS = ['wrath', 'frenzy', 'gale', 'archmage', 'wellspring', 'plunder', 'bulwark', 'bellHeart'];
  const FORMS = ['whirl', 'giantEdge', 'shockwave', 'bloodSteel', 'soulHunters', 'ricochet', 'blastTips', 'fan', 'vampirism', 'afterimage', 'glassScythe', 'chainLightning', 'cuttingDodge', 'voidStep', 'fireTrail', 'hungryMagic', 'rampage',
    'riposte', 'thrownAxe', 'pistol', 'vault', 'quiver', 'cannon', 'yinYang', 'ray', 'inks', 'constellation'];

  /** An empty room, the hero with the given weapon on the left (100, 134), motionless dummies [x, y, health = 1000, kind = skeleton]. */
  const setup = ({ relics = [], dummies = [], weapon = 'sword', spells = [] } = {}) => {
    Object.assign(input, idle);
    game.scene.stop('game');
    game.scene.start('game', { seed: 5, hero: weapon });
    step(0.1);
    const p = s.player, room = s.dungeon.rooms.find((r) => r.kind === 'fight' && r.depth === 1);
    room.props = []; room.pits = []; room.pickups = []; room.mood = 'lit'; room.waves = [['skeleton']]; room.reward = null;
    s.enterRoom(room, null);
    step(1.3);
    s.enemies.forEach((e) => e.destroy());
    s.enemies = [];
    p.placeAt(100, 134);
    spells.forEach((id, i) => p.learn(id, i));
    relics.forEach((r) => p.takeArtifact(r));
    for (const [x, y, hp = 1000, kind = 'skeleton'] of dummies) {
      const e = s.newEnemy(kind, x, y);
      e.hp = hp;
      e.act = () => {};
      s.enemies.push(e);
    }
    return p;
  };
  /** A run in which the hidden room is the given one; the hero has just walked into it through a hole, or stands next to the cracked wall of an ordinary fight, at the top or on a side. */
  const seeds = {};
  const hidden = (id, { inside = true, weapon = 'sword', floor = 0 } = {}) => {
    Object.assign(input, idle);
    game.scene.stop('game');
    game.scene.start('game', { seed: 1, hero: weapon });
    step(0.1);
    s.floor = floor;
    const secret = () => s.dungeon.rooms.find((r) => r.kind === 'secret');
    for (let seed = seeds[id + floor] ?? 1; ; seed++) {
      Object.assign(s, { seed, seenPlans: [] });
      s.deck.shuffle();
      s.startFloor();
      if (secret().plan === id) { seeds[id + floor] = seed; break; }
    }
    const room = secret(), back = ['s', 'e', 'w'].find((d) => { const next = s.dungeon.rooms[room.cracks[d]]; return next?.kind === 'fight' && !next.reward; }), host = s.dungeon.rooms[room.cracks[back]], dir = { s: 'n', e: 'w', w: 'e' }[back];
    if (inside) {
      delete room.cracks[back]; delete host.cracks[dir];
      room.doors[back] = host.id; host.doors[dir] = room.id; host.hole = dir;
      s.enterRoom(room, back);
    } else {
      Object.assign(host, { cleared: true, props: [], pits: [], pickups: [] });
      s.enterRoom(host, null);
      s.player.placeAt(...{ n: [240, 50], w: [36, 134], e: [444, 134] }[dir]);
    }
    step(0.3);
    return { p: s.player, room, host, dir, back };
  };
  /** The arena of the second boss after the fight, with the gate of the Witch or the Cleric on the given side; inside: the hero has walked in. */
  const guest = (kind, { inside = true, dir = 'n', weapon = 'sword', relics = [], floor = 1 } = {}) => {
    Object.assign(input, idle);
    game.scene.stop('game');
    game.scene.start('game', { seed: 3, hero: weapon });
    step(0.1);
    Object.assign(s, { floor, seenPlans: [] });
    s.deck.shuffle();
    s.startFloor();
    // Four rooms are enough: the arena in the middle, and three around it, so that only one side is free
    const den = s.dungeon.rooms.find((r) => r.kind === 'final'), sides = { n: [3, 2], e: [4, 3], w: [2, 3], s: [3, 4] }, taken = Object.keys(sides).filter((d) => d !== dir);
    const around = taken.map((d, id) => ({ ...den, id, gx: sides[d][0], gy: sides[d][1], kind: 'fight', cleared: true, visited: !id, doors: {}, props: [], pits: [], pickups: [] }));
    Object.assign(den, { id: 3, cleared: true, waves: [], pickups: [], gx: 3, gy: 3, doors: { [taken[0]]: 0 } });
    around[0].doors[{ n: 's', s: 'n', w: 'e', e: 'w' }[taken[0]]] = 3;
    s.dungeon.rooms = [...around, den];
    s.enterRoom(den, null);
    relics.forEach((r) => s.player.takeArtifact(r));
    s.growth = { kinds: [kind], t: -0.1 };
    step(2);
    const room = s.dungeon.rooms.find((r) => r.kind === kind);
    if (inside) { s.enterRoom(room, Object.keys(room.doors)[0]); step(0.5); }
    return { p: s.player, room, den, dir: Object.keys(den.guests ?? {})[0] };
  };
  const attack = (sec) => { input.attackHeld = true; step(sec); input.attackHeld = false; step(0.05); };
  const cast = (slot, sec) => { input.spellPressed = slot; step(sec); };
  /** A floor that certainly has an arena with a bell; the hero has just walked into it. */
  const court = ({ weapon = 'sword', floor = 0, seed = 5, relics = [] } = {}) => {
    Object.assign(input, idle);
    game.scene.stop('game');
    game.scene.start('game', { seed, hero: weapon });
    step(0.1);
    Object.assign(s, { floor, seenPlans: [], withoutArena: 9 });
    s.deck.shuffle();
    s.startFloor();
    relics.forEach((r) => s.player.takeArtifact(r));
    const room = s.dungeon.rooms.find((r) => r.kind === 'arena');
    s.enterRoom(room, Object.keys(room.doors)[0]);
    step(0.2);
    return { p: s.player, room };
  };
  // Luck would spoil every test that counts damage: critical hits come only where a test asks for them
  const hero = Object.getPrototypeOf(s.player), { strike } = hero;
  hero.strike = function (...blow) {
    if (!window.arena.crits) Object.defineProperty(this, 'critChance', { value: 0, configurable: true });
    strike.apply(this, blow);
    delete this.critChance;
  };
  window.arena = { crits: false, game, s, input, step, setup, hidden, guest, court, attack, cast, lost: (e) => 1000 - e.hp, FORMS, isArtifact: (id) => s.textures.exists(id) && !BOONS.includes(id) && !FORMS.includes(id), near: (a, b) => Math.abs(a - b) < 0.6 };
});

/** Gives control back to the real keyboard and clock. */
export const releaseArena = (page) => page.evaluate(() => {
  const { game, s } = window.arena;
  delete s.readInput;
  game.loop.start(game.loop.callback);
});

export function report(title, results, errors) {
  const bad = results.filter(([, ok]) => !ok);
  for (const [name, , info] of bad) console.log('FAILED:', name, JSON.stringify(info));
  if (errors.length) console.log('errors:', errors.slice(0, 3));
  console.log(`${title}: ${results.length - bad.length} / ${results.length}`);
  return bad.length || errors.length ? 1 : 0;
}
