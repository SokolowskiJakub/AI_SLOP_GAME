// Sprawdza wyposażenie komnat: rozbijanie, beczki prochu, kolce, skrzynie i klucze.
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
  check('po walce wypada każdy rodzaj łupu, a czasem nic', Object.keys(seen).length === 7 && seen.nic > 180 && seen.nic < 300, seen);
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

  s.room.mood = 'dark'; s.enterRoom(s.room, null); step(0.05);
  const dark = p.visionRadius; s.room.mood = 'lit';
  check('w ciemnej komnacie widać bliżej', dark < p.visionRadius * 0.9, [dark, p.visionRadius]);
  return out;
});
await finish(browser, report('Komnaty', results, errors));
