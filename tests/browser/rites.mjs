// Checks the two rooms where the hero gives something up: the melting vat of the Foundry and the room of penance.
import { installArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { game, s, step, setup } = window.arena, KEY = 'slop-and-sorcery.run';
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const things = () => s.pickups.map((k) => k.spot), offers = () => things().filter((q) => q.kind === 'artifact');
  const forward = () => s.player.placeAt(s.rite.image.x, s.rite.image.y + 10);
  /** The hero stands in front of the vat or of the Iron Maiden. */
  const rite = (kind, { relics = [], floor = 3, seed = 5 } = {}) => {
    setup();
    Object.assign(s, { floor, seed, seenPlans: [], withoutPenance: 20 });
    s.deck.shuffle();
    s.startFloor();
    relics.forEach((id) => s.player.takeArtifact(id));
    const room = s.dungeon.rooms.find((r) => r.kind === kind);
    s.enterRoom(room, Object.keys(room.doors)[0]);
    step(0.3);
    forward(); step(0.05);
    return { p: s.player, room };
  };

  /** Leaves the game and opens the run that has been kept, as the menu does. */
  const comeBack = () => { const run = JSON.parse(localStorage.getItem(KEY)); game.scene.stop('game'); game.scene.start('game', { saved: run }); step(0.2); };

  // --- The vat
  let { p, room } = rite('vat');
  check('nobody lives by the vat, and there is no fog', room.cleared && !s.enemies.length && s.mist === 0 && !!s.rite.prompt, [s.enemies.length, s.mist]);
  s.interact(); step(0.1);
  check('with nothing to give up it does nothing', !s.choice && !s.rite.spot.open, s.choice);
  const OWN = ['crown', 'candle', 'fang', 'eye', 'thorns', 'spark'];
  ({ p, room } = rite('vat', { relics: OWN }));
  s.interact(); step(0.1);
  const first = [...s.choice], turns = s.canRedraw; s.redraw(); const second = [...s.choice]; s.redraw(); const again = [...s.choice];
  check('it takes any artifact, four on a page, the newest first', first.length === 4 && second.length === 2 && again.join() === first.join() && turns && first[0] === 'spark' && [...first, ...second].sort().join() === [...OWN].sort().join(), [first, second]);
  s.decline(); step(0.1);
  check('whoever changes their mind keeps everything', !s.choice && p.artifacts.size === 6 && !s.rite.spot.open && !!s.rite.prompt, p.artifacts.size);
  s.interact(); step(0.1); const gone = s.choice[1]; s.pick(1); step(0.2);
  const boils = !p.has(gone) && !s.rite.prompt && !offers().length; step(2);
  const cast = offers();
  check('the thing goes in, the vat boils, and two others come out', boils && cast.length === 2 && cast.every((q) => q.offer && !OWN.includes(q.id)) && cast[0].id !== cast[1].id, [boils, cast.map((q) => q.id)]);
  forward(); step(0.05); s.interact(); step(0.1);
  check('it works once', s.rite.spot.open && !s.rite.prompt && !s.choice, s.rite.prompt);
  p.placeAt(cast[0].x, cast[0].y + 6); step(0.1); s.interact(); step(0.4);
  check('only one of the two may be taken', p.has(cast[0].id) && !p.has(cast[1].id) && !offers().length && p.artifacts.size === 6, [[...p.artifacts], offers().length]);

  ({ p, room } = rite('vat', { relics: ['breakfast', 'crown'] }));
  const grown = p.maxHp; s.interact(); step(0.1); s.pick(s.choice.indexOf('breakfast')); step(0.1);
  check('what a melted thing gave goes with it', p.maxHp < grown && p.hp <= p.maxHp, [grown, p.maxHp]);
  const door = Object.keys(room.doors)[0], next = s.dungeon.rooms[room.doors[door]];
  s.enterRoom(next, null); step(0.1); const carried = offers().length; s.enterRoom(room, door); step(0.1);
  check('whoever walks away while it boils finds the things on the tables, and only there', !carried && offers().length === 2 && s.rite.spot.open, [carried, offers().length]);

  ({ p, room } = rite('vat', { relics: ['crown', 'candle'] }));
  s.keepRun(); s.interact(); step(0.1); s.pick(0); step(0.1); s.keepRun();
  comeBack(); forward(); step(0.05);
  check('a game closed while the vat boils goes on as if nothing had been thrown in', !s.broken && s.room.kind === 'vat' && s.player.artifacts.size === 2 && !offers().length && !s.rite.spot.open && !!s.rite.prompt, [s.broken, s.room.kind, [...s.player.artifacts], offers().length]);
  s.interact(); step(0.1); s.pick(0); step(0.1); s.leaveRun();
  comeBack(); forward(); step(0.05);
  check('a run left through the menu while it boils goes on with the two things, and the vat is used up', !s.broken && s.player.artifacts.size === 1 && offers().length === 2 && s.rite.spot.open && !s.rite.prompt, [s.broken, [...s.player.artifacts], offers().length, s.rite?.spot.open]);
  ({ p, room } = rite('vat', { relics: ['crown', 'candle'] }));
  s.interact(); step(0.1); s.pick(0); step(0.1);
  game.scene.stop('game'); game.scene.start('game', { hero: 'sword' }); step(0.3);
  check('a new run can begin while the vat of the old one boils', s.room.kind === 'start' && !s.rite && !s.pickups.length && s.player.artifacts.size === 0, [s.room.kind, !!s.rite, s.pickups.length]);

  // --- Penance
  ({ p, room } = rite('penance', { floor: 1 }));
  p.maxHp = 40; p.hp = 40; p.armor = 0;
  const costs = [], leaned = [s.lean];
  for (let i = 0; i < 4 && s.rite.prompt; i++) { const before = p.hp; s.interact(); costs.push(before - p.hp); step(1.1); }
  leaned.push(s.lean);
  check('the first two times cost half a heart, the next ones a heart', '1,1,2,2'.startsWith(costs.join()) && costs.length > 1, costs);
  check('penance is heard above, once', Math.abs(leaned[0] - leaned[1] - 0.2) < 1e-9, leaned);

  // --- Blowing her up
  const hints = []; s.events.on('hint', (text) => hints.push(text));
  const blast = (off = 0) => { const { x, y } = s.rite.image; hints.length = 0; s.mineBlast(x + off, y, { radius: 10, damage: 0, playerDamage: 0 }); step(0.1); return [s.rite.spot.open === true, Math.round(s.lean * 100), s.pickups.length, new Set(hints).size]; };
  const start = (more = {}) => { ({ p, room } = rite('penance', { floor: 1 })); p.maxHp = 40; p.hp = 40; Object.assign(s, { lean: 0, friend: null }, more); };
  start(); const far = blast(90), clean = blast(), twice = blast();
  check('a bomb next to the Iron Maiden before any blood draws the Witch, and leaves nothing else', !far[0] && far[1] === 0 && clean[0] && clean[1] === 20 && clean[2] === 0 && clean[3] === 1 && twice[1] === 20 && !s.rite.prompt, [far, clean, twice]);
  const ruin = hints.length; s.enterRoom(s.dungeon.rooms[0], null); s.enterRoom(room, null); step(0.1);
  check('she stays in pieces', s.rite.spot.open && s.rite.image.frame.name === 'f4' && ruin === 0, s.rite.image.frame.name);
  start(); s.interact(); step(1.1); const kept = s.pickups.length, fell = s.rite.spot.open, after = blast();
  check('after the first drop of blood a bomb changes nothing any more', fell || (after[0] && after[1] === -20 && after[2] === kept), [fell, kept, after]);
  start(); s.interact(); step(0.1); const early = blast();
  check('whoever has paid gets their thing even if she is blown up at once', early[0] && early[1] === -20 && s.rite.busy <= 0, early);
  start({ friend: 'cleric' }); const told = [blast(), hints[0]]; start(); s.floor = 3; const deep = [blast(), hints[0]];
  start(); blast(); const laughs = hints[0];
  check('she speaks of the Witch only when it still matters', told[1] !== laughs && deep[1] === told[1], [told, deep, laughs]);
  start(); p.placeAt(s.rite.image.x, s.rite.image.y + 14); p.bombs = 1; s.placeBomb(); p.placeAt(60, 200); step(1.8);
  check('a real bomb does it too', s.rite.spot.open && Math.abs(s.lean - 0.2) < 1e-9, [s.rite.spot.open, s.lean]);


  let strays = 0, given = 0;
  for (let seed = 1; seed <= 12; seed++) {
    ({ p, room } = rite('penance', { floor: 1, seed }));
    p.hp = p.maxHp = 40; s.interact(); step(0.1);
    const way = Object.keys(room.doors)[0]; s.enterRoom(s.dungeon.rooms[room.doors[way]], null); step(0.05);
    strays += s.pickups.filter((k) => !s.room.pickups.includes(k.spot)).length; given += room.pickups.length;
  }
  check('her gift stays in her room when the hero walks out too early', !strays && given > 4, [strays, given]);
  ({ p, room } = rite('penance', { floor: 1 }));
  p.hp = 10; s.keepRun(); s.interact(); step(0.2); s.keepRun(); const paid = p.hp;
  comeBack();
  check('a game closed before she gives anything has not paid yet', paid === 9 && s.player.hp === 10 && s.room.uses === 0, [paid, s.player.hp, s.room.uses]);

  const found = {}; let broke = 0, most = 0, best = 0; const rounds = 60;
  for (let seed = 1; seed <= rounds; seed++) {
    ({ p, room } = rite('penance', { floor: 1, seed }));
    let uses = 0;
    for (; uses < 30 && !s.rite.spot.open; uses++) {
      p.hp = p.maxHp = 40; forward(); step(0.03); s.interact(); step(1);
      for (const k of [...s.pickups]) { found[k.spot.kind] = (found[k.spot.kind] ?? 0) + 1; if (s.rite.spot.open && k.spot.kind === 'artifact') best++; s.removePickup(k, 'dust'); }
      p.coins = 0;
    }
    if (s.rite.spot.open) broke++;
    most = Math.max(most, uses);
  }
  check('she never gives back what she has taken', !Object.keys(found).some((k) => /heart/i.test(k)) && Object.keys(found).length > 3, found);
  check('sooner or later she falls apart, and then she always gives an artifact', broke === rounds && best === rounds && most < 25, [broke, best, most]);
  check('a broken one is no use any more', !s.rite.prompt, s.rite.prompt);

  ({ p, room } = rite('penance', { floor: 1 }));
  p.hp = 1; p.armor = 0; s.interact(); step(0.2);
  check('the last half of a heart stays with whoever has no armor', p.hp === 1 && room.uses === 0, [p.hp, room.uses]);
  p.armor = 2; room.uses = 2; const price = s.rite.prompt.text; room.uses = 0; const half = s.rite.prompt.text;
  check('she asks for no more than there is', price === half, [price, half]);
  s.interact(); step(0.2);
  check('armor alone keeps the hero on their feet', p.hp === 0 && p.armor === 2 && !p.dead && room.uses === 1, [p.hp, p.armor, p.dead]);
  step(1); s.interact(); step(0.2);
  check('without a drop of blood there is nothing to give', room.uses === 1 && p.hp === 0, [room.uses, p.hp]);
  p.hurt(1, 0, 0, 'skeleton'); step(1.5);
  const held = !p.dead && p.armor === 1; p.heal(1); const healed = p.hp; p.hp = 0; p.hurt(1, 0, 0, 'skeleton'); step(0.1);
  check('they can still be healed, and fall when the armor is gone', held && healed === 1 && p.dead, [held, healed, p.dead]);

  ({ p, room } = rite('penance', { floor: 1 }));
  p.hp = p.maxHp = 20; s.interact(); step(1.1); s.interact(); step(1.1); s.keepRun();
  const worn = room.uses, look = s.rite.image.frame.name;
  comeBack();
  check('she is as worn after a break as before it', s.room.kind === 'penance' && s.room.uses === worn && s.rite.image.frame.name === look, [worn, s.room.uses, look, s.rite?.image.frame.name]);
  return out;
});
await finish(browser, report('The vat and penance', results, errors));
