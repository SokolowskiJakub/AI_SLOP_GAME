// Sprawdza wyposażenie komnat: rozbijanie, beczki prochu, bomby, kamienie, kolce, skrzynie, łupy i zbroję.
import { installArena, report } from './arena.mjs';
import { finish, openGame } from './open.mjs';

const { browser, page, errors } = await openGame();
await page.mouse.click(960, 800);
await page.waitForFunction(() => window.podziemie.scene.getScene('game').stats?.time > 0.3);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, attack, setup, lost, near } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  /** Bohater stoi w kaflu (6, 8), czyli przy x = 100. */
  const furnish = (props, options) => {
    const p = setup(options);
    s.room.props = props;
    s.grid = new s.grid.constructor();
    s.props.build(props);
    return p;
  };
  const roll = (value, fn) => { const r = Math.random; Math.random = () => value; try { fn(); } finally { Math.random = r; } };

  let props = [{ kind: 'barrel', c: 7, r: 7 }, { kind: 'pillar', c: 7, r: 8 }];
  let p = furnish(props);
  const blocked = s.grid.isSolid(7, 7);
  attack(0.2);
  check('miecz rozbija beczkę, nie filar', blocked && props[0].gone && !s.grid.isSolid(7, 7) && !props[1].gone && s.grid.isSolid(7, 8), props);

  props = [{ kind: 'crate', c: 12, r: 8 }];
  p = furnish(props, { weapon: 'bow', dummies: [[260, 134]] });
  attack(1.1); step(1);
  check('pełny naciąg przebija skrzynkę i trafia dalej', props[0].gone && lost(s.enemies[0]) > 0, [props[0].gone, lost(s.enemies[0])]);

  props = [{ kind: 'keg', c: 8, r: 7 }, { kind: 'keg', c: 10, r: 7 }, { kind: 'jar', c: 11, r: 8 }];
  p = furnish(props, { dummies: [[155, 134], [400, 134]] });
  p.aim = 0; s.props.smashAt(136, 120); step(0.3);
  const early = props[0].gone;
  step(2);
  check('beczka prochu syczy, wybucha i odpala następną', !early && props.every((q) => q.gone) && near(lost(s.enemies[0]), 72) && lost(s.enemies[1]) === 0 && p.hp === 8, [early, props.map((q) => q.gone), s.enemies.map(lost), p.hp]);

  props = [{ kind: 'spikes', c: 6, r: 8 }];
  p = furnish(props);
  p.placeAt(104, 138); step(0.4);
  const waiting = p.hp; step(0.3);
  check('kolce ranią po chwili stania', waiting === 10 && p.hp === 9, [waiting, p.hp]);
  p = furnish([{ kind: 'spikes', c: 7, r: 8 }]);
  p.placeAt(104, 138); input.mx = 1; step(1);
  check('przebiegnięcie po kolcach jest bezpieczne', p.hp === 10 && p.x > 150, [p.hp, p.x]);

  props = [{ kind: 'barrel', c: 9, r: 7 }];
  p = furnish(props);
  s.enemies = []; s.pending.push({ kind: 'ghoul', x: 220, y: 126, t: 0, rune: { destroy() {} } }); step(0.05);
  const ghoul = s.enemies[0]; ghoul.state = 'strike'; ghoul.dir = Math.PI; ghoul.t = 0.6; step(0.35);
  check('szarżujący ghul taranuje beczkę', props[0].gone && ghoul.state === 'strike' && ghoul.x < 150, [props[0].gone, ghoul.state, ghoul.x]);

  // Skrzynie i klucze
  const chestRoom = (kind) => { props = [{ kind, c: 6, r: 7 }]; p = furnish(props); p.placeAt(104, 140); s.waves = []; };
  chestRoom('chest');
  s.interact();
  const inFight = props[0].open;
  s.room.cleared = true;
  roll(0.01, () => s.interact());
  check('skrzynię otwiera się dopiero po walce', !inFight && props[0].open && s.souls.length === 6, [inFight, props[0].open, s.souls.length]);
  p = furnish([{ kind: 'chest', c: 6, r: 7 }, { kind: 'pillar', c: 5, r: 8 }, { kind: 'pillar', c: 6, r: 8 }, { kind: 'pillar', c: 7, r: 8 }]);
  s.dropLoose('key', 104, 140);
  const lying = s.pickups.at(-1).spot;
  check('przedmiot nie wypada w filar', !s.grid.boxHits(lying.x, lying.y - 3, 4, 3), lying);
  chestRoom('strongbox'); s.room.cleared = true;
  s.interact();
  const shut = !props[0].open;
  s.dropLoose('key', 104, 142); step(0.1);
  const got = p.keys;
  s.interact(); step(0.1);
  check('okuta skrzynia chce klucza i daje wybór artefaktu', shut && got === 1 && p.keys === 0 && props[0].open && s.pickups.filter((k) => k.spot.kind === 'artifact').length === 2, [shut, got, p.keys, s.pickups.map((k) => k.spot.kind)]);
  s.enterRoom(s.room, null);
  check('otwarta skrzynia i oferta zostają po powrocie', s.props.chestNear(104, 130, 40) === null && s.pickups.length === 2, s.pickups.length);

  p = furnish([]); s.room.hasKey = true; s.enemies = []; s.waves = []; step(0.1);
  check('komnata z kluczem zawsze go daje', s.pickups.some((k) => k.spot.kind === 'key'), s.pickups.length);

  // Dropy po oczyszczeniu: nie zawsze, a z czasem trafia się każdy rodzaj
  p = furnish([]);
  p.hp = 7;
  const seen = {};
  for (let i = 0; i < 600; i++) {
    const souls = s.souls.length;
    s.pickups.forEach((k) => s.dropPickup(k)); s.pickups = []; s.room.pickups = [];
    s.clearRoom();
    const got = s.pickups[0]?.spot.kind ?? (s.souls.length > souls ? 'souls' : 'nic');
    seen[got] = (seen[got] ?? 0) + 1;
    s.souls.forEach((q) => q.image.destroy()); s.souls = [];
  }
  check('po walce wypada każdy rodzaj łupu, a czasem nic', Object.keys(seen).length === 8 && seen.nic > 180 && seen.nic < 300, seen);
  p.hp = 2; s.pickups = []; s.room.pickups = []; s.clearRoom();
  check('ranny bohater na pewno dostaje serce', s.pickups[0]?.spot.kind === 'heart', s.pickups.length);

  const pick = (kind) => { s.dropLoose(kind, p.x, p.y); step(0.05); };
  p = furnish([]); p.hp = 5;
  pick('halfHeart'); const h1 = p.hp; pick('heart');
  check('pół serca leczy połówkę, serce dwie', h1 === 6 && p.hp === 8, [h1, p.hp]);
  pick('halfArmor'); const a1 = p.armor; pick('armor');
  check('zbroja się zbiera', a1 === 1 && p.armor === 3, [a1, p.armor]);
  p.hurt(2, 0, 0); const mid = [p.hp, p.armor]; step(1.2); p.hurt(2, 0, 0);
  check('zbroja przyjmuje cios pierwsza, reszta idzie w serce', mid.join() === '8,1' && p.hp === 7 && p.armor === 0, [mid, p.hp, p.armor]);
  p.armor = p.maxHp; s.pickups = []; s.room.pickups = []; pick('armor');
  check('pełna zbroja zostaje na podłodze', s.pickups.length === 1 && p.armor === p.maxHp, [s.pickups.length, p.armor]);

  // Kamienie: zwykła broń i zaklęcia są za słabe, proch je kruszy
  const gone = (list) => list.map((q) => !!q.gone).join();
  props = [{ kind: 'rock', c: 7, r: 8 }, { kind: 'rock', c: 8, r: 8 }];
  p = furnish(props, { weapon: 'axe', spells: ['fireball'], dummies: [[400, 40]] });
  attack(1.5); window.arena.cast(0, 1);
  check('topór i kula ognia nie kruszą kamieni', gone(props) === 'false,false', props);

  props = [{ kind: 'rock', c: 8, r: 8 }, { kind: 'rock', c: 14, r: 8 }, { kind: 'keg', c: 9, r: 7 }];
  p = furnish(props);
  s.props.smashAt(152, 120); step(1);
  check('beczka prochu kruszy pobliski kamień', gone(props) === 'true,false,true' && !s.grid.isSolid(8, 8), props);

  props = [{ kind: 'rock', c: 7, r: 8 }, { kind: 'rock', c: 14, r: 8 }];
  p = furnish(props, { dummies: [[130, 160]] });
  p.bombs = 1; s.placeBomb(); s.placeBomb();
  const placed = [p.bombs, s.bombs.length];
  p.placeAt(100, 40); step(1); const before = gone(props); step(0.5);
  check('bomba wybucha po chwili i kruszy tylko bliskie kamienie', placed.join() === '0,1' && before === 'false,false' && gone(props) === 'true,false', [placed, before, props]);
  check('bomba rani wrogów, a bohater, który odszedł, jest cały', lost(s.enemies[0]) > 30 && p.hp === p.maxHp, [lost(s.enemies[0]), p.hp]);
  p = furnish([]); p.bombs = 1; s.placeBomb(); step(1.6);
  check('stanie przy bombie boli', p.hp === p.maxHp - 2, p.hp);

  let ore = 0;
  for (let i = 0; i < 20; i++) {
    props = [{ kind: 'ore', c: 9, r: 8 }]; p = furnish(props);
    s.mineBlast(152, 134, { radius: 20, damage: 0, playerDamage: 0 });
    if (props[0].gone && s.pickups.length + s.souls.length > 0) ore++;
  }
  check('z kryształów zawsze coś wypada', ore === 20, ore);

  // Schowek w kamieniach na środku komnaty
  const ring = [];
  for (let c = 13; c <= 16; c++) for (let r = 7; r <= 9; r++) if (c === 13 || c === 16 || r !== 8) ring.push({ kind: 'rock', c, r });
  p = furnish(ring, { spells: ['blink'], dummies: [[400, 40]] });
  step(0.2);
  check('do schowka nie da się dojść', !s.reachable(240, 139), '');
  p.placeAt(190, 139); step(0.05); Object.assign(input, { aimX: 240, aimY: 132 }); window.arena.cast(0, 0.1);
  check('Krok cienia nie wskakuje do schowka', !(p.x > 224 && p.x < 256 && p.y > 128 && p.y < 146), [p.x, p.y]);
  s.pickups = []; s.room.pickups = []; s.dropLoose('key', 240, 139);
  check('łup nie wypada za kamieniami', s.reachable(s.pickups[0].spot.x, s.pickups[0].spot.y), s.pickups[0].spot);
  s.offer('artifact');
  const offers = s.pickups.filter((k) => k.spot.offer);
  check('nagrody też leżą w zasięgu', offers.length === 2 && offers.every((k) => s.reachable(k.spot.x, k.spot.y)), offers.map((k) => k.spot));
  s.mineBlast(240, 132, { radius: 46, damage: 0, playerDamage: 0 }); step(0.3);
  check('wybuch otwiera schowek', s.reachable(240, 139), '');

  s.room.mood = 'dark'; s.enterRoom(s.room, null); step(0.05);
  const dark = p.visionRadius; s.room.mood = 'lit';
  check('w ciemnej komnacie widać bliżej', dark < p.visionRadius * 0.9, [dark, p.visionRadius]);
  return out;
});
await finish(browser, report('Komnaty', results, errors));
