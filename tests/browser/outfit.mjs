// Checks how artifacts and weapon transformations look on the hero. Optional argument: folder for screenshots.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await startRun(page);
await installArena(page);
const results = await page.evaluate(() => {
  const { s, step, setup } = window.arena;
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);
  const HEROES = ['sword', 'axe', 'daggers', 'spear', 'bow', 'crossbow', 'chakram', 'staff', 'tome', 'orbs'], FRAMES = 28;
  const WORN = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance', 'guard', 'icicle', 'chainmail', 'contract', 'soulJar', 'mirror', 'urn', 'thorns', 'gauntlet',
    'belt', 'keyring', 'bile', 'hourglass', 'dice', 'chalice', 'whetstone', 'magnet', 'ember', 'spark', 'split', 'echo', 'ironBoots', 'breath',
    'frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone', 'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed',
    'holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness', 'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil', 'secondchance', 'pilgrim', 'cloak',
    'thirdHand', 'bottle', 'slingshot', 'loyalty', 'rabbitfoot', 'monocle', 'bracelet', 'spurs', 'potLid', 'piggy', 'crucible', 'runeGlove', 'crystalBall', 'fireflies', 'pickaxe', 'banana', 'regenerate', 'ironBall',
    'retort', 'chefhat', 'treasureMap', 'premium', 'tameMimic', 'pawnTicket', 'captcha', 'trainingData', 'hamster', 'throwingHat', 'fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers'], DODGE = ['cuttingDodge', 'voidStep', 'fireTrail'];
  /** The pixels of a strip; with a frame, only of that one, w pixels wide around its middle. */
  const pixels = (key, frame = null, w = 0) => {
    const img = s.textures.get(key).getSourceImage(), c = document.createElement('canvas'), wide = img.width / FRAMES;
    c.width = frame === null ? img.width : w; c.height = img.height;
    c.getContext('2d').drawImage(img, frame === null ? 0 : -(frame * wide + (wide - w) / 2), 0);
    return c.getContext('2d').getImageData(0, 0, c.width, c.height);
  };
  const dressed = () => pixels('hero-dressed'), same = (a, b) => a.data.every((v, i) => v === b.data[i]);
  let model = null;
  /** Only the looks: a whole new run for each of hundreds of pictures would take too long. */
  const dress = (weapon, relics = [], forms = []) => {
    if (model?.weapon !== weapon || model !== s.player) model = setup({ weapon });
    model.artifacts.clear(); model.forms.clear(); model.shield = relics.includes('guard'); model.dressed = -1;
    relics.forEach((r) => model.artifacts.add(r)); forms.forEach((f) => model.forms.add(f));
    model.draw(0);
    return model;
  };

  const wrong = [];
  for (const id of HEROES) {
    dress(id);
    const plain = s.textures.get(`hero-${id}`).getSourceImage(), w = plain.width / FRAMES;
    for (let f = 0; f < FRAMES; f++) {
      const a = pixels(`hero-${id}`, f, w), b = pixels('hero-dressed', f, w), skip = (b.height - a.height) * w * 4;
      if (a.data.some((v, i) => a.data[i | 3] && v !== b.data[i + skip])) wrong.push(`${id} ${f}`);
    }
  }
  check('without artifacts every hero looks as drawn', wrong.length === 0, wrong.slice(0, 5));

  const unseen = [], cut = [];
  /** Something reaches the edge of a frame, so a part of it may be missing. */
  const edges = (name) => {
    const { data, width, height } = dressed(), w = width / FRAMES;
    for (let f = 0; f < FRAMES; f++) {
      const on = (x, y) => data[(y * width + f * w + x) * 4 + 3] > 0;
      let hit = false;
      for (let x = 0; x < w; x++) hit ||= on(x, 0);
      for (let y = 0; y < height; y++) hit ||= on(0, y) || on(w - 1, y);
      if (hit) { cut.push(`${name} ${f}`); break; }
    }
  };
  for (const id of HEROES) {
    dress(id);
    const plain = dressed();
    for (const relic of WORN) { dress(id, [relic]); if (same(plain, dressed())) unseen.push(`${id} ${relic}`); }
    for (const form of DODGE) { dress(id, [], [form]); if (same(plain, dressed())) unseen.push(`${id} ${form}`); }
    if (id !== 'orbs') { dress(id, ['glass']); if (same(plain, dressed())) unseen.push(`${id} glass`); }
    dress(id, WORN, DODGE);
    edges(id);
  }
  check('every artifact and every transformation of the dodge can be seen on every hero', unseen.length === 0, unseen);
  dress('sword');
  const still = Array.from({ length: 28 }, (_, f) => f).filter((f) => f !== 3).filter((f) => { dress('sword'); const a = pixels('hero-dressed', f, 80); dress('sword', ['ironBoots']); return same(a, pixels('hero-dressed', f, 80)); });
  check('iron boots are on the feet in every pose', still.length === 0, still);

  const FORMS = ['whirl', 'giantEdge', 'shockwave'], EXTRA = ['bloodSteel', 'glassScythe', 'afterimage'];
  for (const id of ['sword', 'axe']) {
    const seen = [];
    for (let n = 0; n < 64; n++) {
      dress(id, [], [...FORMS, ...EXTRA].filter((_, i) => n & (1 << i)));
      if (n < 8) edges(`${id} ${n}`);
      const now = dressed();
      if (seen.some((d) => same(d, now))) { seen.length = 0; break; }
      seen.push(now);
    }
    check(`${id}: all 64 combinations of its transformations look different`, seen.length === 64, seen.length);
  }
  const OWN = { sword: 'riposte', axe: 'thrownAxe', daggers: 'pistol', spear: 'vault', bow: 'quiver', crossbow: 'cannon', chakram: 'yinYang', staff: 'ray', tome: 'inks' };
  const MARKS = ['vampirism', 'hungryMagic', 'rampage', 'chainLightning'], ARROWS = ['soulHunters', 'ricochet', 'blastTips', 'fan'];
  const SHAPES = { sword: FORMS, axe: FORMS, daggers: FORMS, spear: FORMS, bow: ARROWS, crossbow: ARROWS, staff: ARROWS.slice(1), chakram: [], tome: [] };
  for (const [id, shape] of Object.entries(SHAPES)) {
    const rest = [...MARKS, 'glassScythe', 'afterimage', ...(shape === FORMS ? ['bloodSteel'] : [])], all = [...shape, ...rest], sets = [];
    for (let n = 0; n < 1 << shape.length; n++) sets.push(shape.filter((_, i) => n & (1 << i)));
    all.forEach((a, i) => { if (rest.includes(a)) sets.push([a]); all.slice(i + 1).forEach((b) => { if (rest.includes(b)) sets.push([a, b]); }); });
    // With the upgrade that belongs to this weapon everything has to look different once more
    const own = OWN[id];
    for (let n = 0; n < 1 << shape.length; n++) sets.push([own, ...shape.filter((_, i) => n & (1 << i))]);
    rest.forEach((a) => sets.push([own, a]));
    const seen = new Map(), twins = [];
    for (const forms of sets) {
      dress(id, [], forms);
      edges(`${id} ${forms}`);
      const { data } = dressed();
      let sum = 7;
      for (let i = 0; i < data.length; i++) sum = (Math.imul(sum, 31) + data[i]) | 0;
      if (seen.has(sum)) twins.push(`${forms} = ${seen.get(sum)}`);
      seen.set(sum, `${forms}`);
    }
    check(`${id}: every combination of its shapes and every pair of transformations looks different (${sets.length})`, twins.length === 0, twins);
  }
  // Out of the hand, out of the picture
  dress('axe', [], ['thrownAxe']);
  const whole = dressed(); model.equip(); model.arm.throw(model, 1); model.draw(0); const empty = dressed();
  check('a thrown axe is not in the hands any more', !same(whole, empty));
  dress('chakram', [], ['yinYang']);
  const both = dressed(); model.arm.throw(model, 1); model.draw(0); const black = dressed(); model.arm.throw(model, 1); model.draw(0); const none = dressed();
  check('each of the two discs leaves its own hand', !same(both, black) && !same(black, none) && !same(both, none));
  check('nothing worn or held is cut off by the edge of a frame', cut.length === 0, cut);

  dress('sword');
  const plain = dressed();
  let p = setup({ relics: ['guard'] }); p.draw(0);
  const ready = dressed();
  p.hurt(1, 0, 0); p.draw(0);
  check('the Guardian Skull is gone from the shoulder after it took a hit', !same(ready, plain) && same(dressed(), plain));
  p.shield = true; p.draw(0);
  check('and comes back when it is ready', same(dressed(), ready));
  p = setup({ weapon: 'orbs' }); ['vampirism', 'rampage'].forEach((f) => p.transform(f)); step(0.1);
  const orbs = new Set(p.arm.orbs.map((o) => o.image.texture.key));
  check('orbs take turns in showing their transformations', orbs.size === 2 && orbs.has('star-orb-vampirism') && orbs.has('star-orb-rampage'), [...orbs]);
  p = setup({ weapon: 'chakram' }); p.transform('chainLightning'); p.arm.throw(p, 1);
  check('a thrown chakram looks like its transformation', p.arm.discs[0].image.texture.key === 'chakram-chain-lightning', p.arm.discs[0].image.texture.key);
  p = setup({ relics: ['soulJar'] }); p.draw(0);
  const jar = !same(dressed(), plain);
  p.hp = 1; p.hurt(9, 0, 0); p.draw(0);
  check('the jar disappears with the soul from it', jar && p.hp > 0 && same(dressed(), plain));
  p = setup({ relics: WORN }); FORMS.forEach((f) => p.transform(f)); step(0.1); setup().draw(0);
  check('a new hero starts in their own clothes', same(dressed(), plain));
  return out;
});
if (shots) {
  const sets = [['daggers', ['ironBoots'], ['whirl', 'giantEdge']], ['daggers', ['belt', 'spark'], ['shockwave', 'vampirism']], ['spear', ['breath'], ['whirl', 'giantEdge', 'shockwave']], ['spear', ['ember', 'whetstone', 'ironBoots'], ['rampage', 'bloodSteel']],
    ['bow', ['breath'], ['soulHunters', 'fan']], ['bow', ['magnet', 'hourglass'], ['ricochet', 'blastTips', 'chainLightning']], ['crossbow', ['ironBoots'], ['fan', 'ricochet']], ['crossbow', ['glass', 'dice'], ['soulHunters', 'hungryMagic']],
    ['staff', ['breath'], ['fan', 'blastTips']], ['staff', ['keyring', 'bile'], ['ricochet', 'vampirism']], ['chakram', ['chalice', 'split'], ['vampirism']], ['chakram', ['echo'], ['rampage', 'chainLightning', 'voidStep']],
    ['tome', ['ironBoots', 'thorns'], ['hungryMagic', 'fireTrail']], ['tome', ['echo'], ['rampage', 'cuttingDodge']], ['sword', ['mirror', 'crown', 'breath'], ['whirl', 'vampirism', 'rampage']], ['axe', ['gauntlet', 'ironBoots', 'chainmail'], ['giantEdge', 'hungryMagic', 'chainLightning']],
    ['orbs', ['belt', 'hourglass', 'ember', 'spark'], ['cuttingDodge']], ['orbs', ['split', 'ironBoots', 'whetstone', 'dice', 'breath'], ['voidStep']]];
  await page.evaluate((list) => {
    const { s, setup } = window.arena, rows = document.createElement('canvas');
    Object.assign(rows, { id: 'outfits', width: 124 * 6 * 2 + 10, height: 74 * 6 }); rows.style.cssText = 'position:fixed;left:0;top:0;z-index:99;width:1498px;image-rendering:pixelated;background:#5c5266';
    document.body.append(rows);
    const ctx = rows.getContext('2d');
    list.forEach(([weapon, relics, forms], i) => {
      const p = setup({ weapon, relics }); forms.forEach((f) => p.transform(f)); p.draw(0);
      const img = s.textures.get('hero-dressed').getSourceImage();
      [0, 6, 1, 2].forEach((f, k) => ctx.drawImage(img, f * 124, 0, 124, 74, (i % 3) * 500 + (k % 4) * 124, Math.floor(i / 3) * 74, 124, 74));
    });
  }, sets);
  await page.locator('#outfits').screenshot({ path: `${shots}/outfits.png` });
  await page.evaluate(() => document.getElementById('outfits').remove());
}
await releaseArena(page);
await finish(browser, report('Outfits', results, errors));
