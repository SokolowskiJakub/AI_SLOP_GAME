// Checks every artifact and upgrade separately. Optional argument: folder for screenshots.
import { installArena, releaseArena, report } from './arena.mjs';
import { finish, openGame, startRun } from './open.mjs';

const shots = process.argv[2];
const { browser, page, errors } = await openGame();
await startRun(page);

await installArena(page);
const results = await page.evaluate(() => {
  const { s, input, step, attack, lost, near } = window.arena;
  // A room without dummies counts as cleared and would drop random loot in the middle of a check.
  const setup = (relics, dummies, weapon) => { const p = window.arena.setup({ relics, dummies, weapon }); p.mods.luck = -9; return p; };
  const out = [];
  const check = (name, ok, info = '') => out.push([name, !!ok, info]);

  let p = setup([], [[120, 134]]);
  attack(0.2);
  check('the sword deals 10 at base', near(lost(s.enemies[0]), 10), lost(s.enemies[0]));

  p = setup(['fang'], [[120, 134, 1]]);
  p.hp = 5; s.stats.kills = 9; attack(0.2);
  check('Ghoul Fang heals on the 10th kill', p.hp === 6, p.hp);

  p = setup(['ember'], [[122, 134]]);
  p.strike(s.enemies[0], 0, 0, 0, false);
  const calm = s.enemies[0].afflicted;
  p.strike(s.enemies[0], 0, 0, 0, true); step(3);
  check('Lamp Ash ignites only on heavy hits', !calm && near(lost(s.enemies[0]), 20), lost(s.enemies[0]));

  p = setup(['bile'], [[120, 134]]);
  p.strike(s.enemies[0], 0, 0, 0, false); step(3.5);
  check('Bile Vial poisons', near(lost(s.enemies[0]), 12), lost(s.enemies[0]));

  p = setup(['spark'], [[120, 134], [170, 134], [400, 60]]);
  for (let i = 0; i < 5; i++) p.strike(s.enemies[0], 0, 0, 0, false);
  check('the spark strikes a nearby enemy, not a distant one', near(lost(s.enemies[1]), 14) && lost(s.enemies[2]) === 0, s.enemies.map(lost));

  p = setup(['thorns'], [[130, 134]]);
  input.mx = 1; input.dodgePressed = true; step(0.3);
  check('Thorn Cloak hurts once per dodge', near(lost(s.enemies[0]), 10), lost(s.enemies[0]));

  p = setup(['split'], [], 'bow');
  attack(1.1);
  check('Triple String: 3 arrows', s.shots.list.length === 3 && s.shots.list[1].damage < s.shots.list[0].damage, s.shots.list.length);

  p = setup(['guard'], []);
  const first = p.hurt(2, 0, 0), after1 = p.hp; step(1); p.hurt(2, 0, 0);
  check('the skull blocks only the first hit', first && after1 === 10 && p.hp === 8, p.hp);
  s.enterRoom(s.room, null);
  check('the skull recharges in a new room', p.shield);

  p = setup(['eye'], [[120, 134], [300, 134]]);
  p.strike(s.enemies[0], 10, 0, 0, false); p.strike(s.enemies[1], 10, 0, 0, false);
  check('eye: bonus only beyond sight range', near(lost(s.enemies[0]), 10) && near(lost(s.enemies[1]), 13), s.enemies.map(lost));

  p = setup(['urn', 'bile'], [[120, 134, 1], [140, 134], [300, 134]]);
  const [, close, far] = s.enemies;
  p.strike(s.enemies[0], 5, 0, 0, false); step(0.3);
  check('the urn explodes after a poisoned enemy', near(lost(close), 16) && lost(far) === 0, [lost(close), lost(far)]);

  p = setup(['urn', 'bile'], [[120, 134, 1], [145, 134, 3], [170, 134, 3]]);
  s.enemies.forEach((e) => e.poison());
  p.strike(s.enemies[0], 5, 0, 0, false); step(1);
  check('explosions chain', s.enemies.length === 0 && s.stats.kills === 3, s.stats.kills);

  p = setup(['vengeance'], [[120, 134]]);
  p.hurt(1, 0, 0); p.strike(s.enemies[0], 10, 0, 0, false);
  const angry = lost(s.enemies[0]); step(4.2); p.strike(s.enemies[0], 10, 0, 0, false);
  check('Vengeance Stone works and wears off', near(angry, 16) && near(lost(s.enemies[0]), 26), [angry, lost(s.enemies[0])]);

  p = setup(['feather'], [[190, 134]]);
  input.mx = 1; input.dodgePressed = true; step(0.24); input.mx = 0; p.placeAt(170, 134); p.featherT = 1; p.combo = 0; attack(0.2);
  const one = lost(s.enemies[0]); s.enemies[0].x = p.x + 20; step(0.3); s.enemies[0].x = p.x + 20; s.enemies[0].y = 134; attack(0.2);
  check('the feather doubles one attack', near(one, 20) && near(lost(s.enemies[0]), 30), [one, lost(s.enemies[0])]);
  p = setup(['feather'], []);
  input.mx = 1; input.dodgePressed = true; step(0.3);
  check('the feather charges after a dodge', p.featherT > 1);

  const swings = (relics, hp, prep) => { p = setup(relics, []); p.hp = hp; prep?.(p); let n = 0; const slash = s.fx.slash; s.fx.slash = () => n++; attack(6); s.fx.slash = slash; return n; };
  const base = swings([], 2), rage = swings(['breath'], 2), healthy = swings(['breath'], 10);
  check('Last Breath speeds up only at low health', rage > base * 1.2 && healthy === base, [base, rage, healthy]);
  const swift = swings([], 10, (q) => { for (let i = 0; i < 3; i++) q.takeUpgrade('swift'); });
  check('Light Blade speeds up attacks', swift > base * 1.2, [base, swift]);

  p = setup([], [[120, 134]]);
  p.takeUpgrade('blade'); attack(0.2);
  check('Strong Arm +15%', near(lost(s.enemies[0]), 11.5), lost(s.enemies[0]));
  p = setup([], []);
  p.hp = 9; p.takeUpgrade('vigor');
  check('Vigor: one more heart', p.maxHp === 12 && p.hp === 11, [p.hp, p.maxHp]);
  p.takeUpgrade('bellHeart'); p.takeUpgrade('vigor'); p.takeArtifact('breakfast'); p.addArmor(99);
  const seen = window.__game.scene.getScene('hud').hearts.images; step(0.1);
  check('nobody has more than ten hearts, nor more armor than that', p.maxHp === 20 && p.hp === 20 && p.armor === 20 && seen.length === 10 && seen.every((i) => i.visible && i.texture.key === 'ui-heart-2-2'), [p.maxHp, p.hp, p.armor, seen.length]);
  const shotsIn = (prep) => { p = setup([], [], 'bow'); prep?.(p); let n = 0; const shoot = s.shots.add; s.shots.add = () => n++; for (let i = 0; i < 360; i++) { input.attackHeld = p.charge < 1; step(1 / 15); } s.shots.add = shoot; return n; };
  const slow = shotsIn(), quick = shotsIn((q) => { q.takeUpgrade('grip'); q.takeUpgrade('grip'); });
  check('Steady Hand: faster bow', quick > slow * 1.25, [slow, quick]);
  p = setup([], [], 'bow'); p.takeUpgrade('tip'); attack(1.1);
  check('Keen Aim +18%', near(s.shots.list[0].damage, 26 * 1.18), s.shots.list[0].damage);
  const run = (prep) => { p = setup([], []); prep?.(p); input.mx = 1; step(1); return p.x - 100; };
  const walk = run(), jog = run((q) => q.takeUpgrade('boots'));
  check('Soft Boots +8%', Math.abs(jog / walk - 1.08) < 0.02, [walk, jog]);
  const wait = (prep) => { p = setup([], []); prep?.(p); input.dodgePressed = true; step(0.02); return p.dodgeCooldown; };
  check('shorter cloak', wait((q) => q.takeUpgrade('cape')) < wait() - 0.15);
  p = setup([], []); p.takeUpgrade('lantern'); step(0.05);
  check('brighter lamp', near(p.visionRadius, 70 * 1.25), p.visionRadius);

  // Artifacts of the armory, the iron chest and bosses
  p = setup(['whetstone'], [[120, 134]]); attack(0.2);
  check('Whetstone: 20% more', near(lost(s.enemies[0]), 12), lost(s.enemies[0]));

  const pushed = (relics) => { p = setup(relics, [[130, 134]]); p.strike(s.enemies[0], 1, 0, 100, false); step(0.5); return s.enemies[0].x; };
  const usualPush = pushed([]), farPush = pushed(['gauntlet']);
  const heavies = []; const real = s.enemies[0].hurt.bind(s.enemies[0]);
  s.enemies[0].hurt = (d, a, k, heavy, sly) => { heavies.push(heavy); return real(d, a, k, heavy, sly); };
  for (let i = 0; i < 4; i++) p.strike(s.enemies[0], 1, 0, 0, false);
  check('Titan Gauntlet throws further and stuns with every 4th hit', farPush - 130 > (usualPush - 130) * 1.5 && heavies.filter(Boolean).length === 1, [usualPush, farPush, heavies]);

  const orb = (x, vx) => { s.shots.add({ x, y: p.cy, vx, vy: 0, fromPlayer: false, damage: 1, pierce: false, knockback: 0 }); return s.shots.list.at(-1); };
  const flown = (relics) => { p = setup(relics, []); input.my = -1; input.dodgePressed = true; step(0.03); input.my = 0; const o = orb(400, -100); step(0.5); return 400 - o.x; };
  const plainShot = flown([]), slowed = flown(['hourglass']);
  check('Cracked Hourglass slows shots after a dodge', Math.abs(plainShot - 50) < 3 && slowed < plainShot * 0.5, [plainShot, slowed]);

  p = setup(['mirror'], [[200, 134]]); orb(125, -100); step(1.2);
  const saved = p.hp, returned = lost(s.enemies[0]); orb(125, -100); step(0.5);
  check('Mirror Shield returns one shot, then needs a rest', saved === p.maxHp && near(returned, 22) && p.hp === p.maxHp - 1, [saved, returned, p.hp]);

  p = setup(['chainmail'], []); const plates = p.armor; p.roomCleared(); const afterOne = p.armor; p.roomCleared();
  check('Old Chainmail: armor now and after every second fight', plates === 2 && afterOne === 2 && p.armor === 3, [plates, afterOne, p.armor]);

  p = setup(['magnet'], []); p.hp = p.maxHp; s.dropLoose('gold', 200, 134); s.dropLoose('heart', 200, 120); step(1.4);
  check('Lodestone pulls coins, but not hearts nobody needs', p.coins === 5 && s.pickups.length === 1 && s.pickups[0].spot.x > 190, [p.coins, s.pickups.length]);

  p = setup(['belt'], [[120, 134]]); const packed = p.bombs; s.placeBomb(); step(1.6);
  check("Sapper's Belt: 3 bombs that hurt more and never the hero", packed === 4 && p.hp === p.maxHp && near(lost(s.enemies[0]), 67.5), [packed, p.hp, lost(s.enemies[0])]);

  p = setup(['keyring'], []); p.keys = 0; const box = { kind: 'strongbox', c: 6, r: 7 }; s.room.props = [box]; s.props.build(s.room.props); s.room.cleared = true; p.placeAt(104, 140); s.interact();
  // Checked at once: the chest may hold a key, and the hero is close enough to pick it up
  check("Warden's Keyring opens the iron chest without a key", box.open && p.keys === 0, [box, p.keys]);

  p = setup(['contract'], [[120, 134]]); attack(0.2);
  check('Terms of Service: more damage, one heart fewer', near(lost(s.enemies[0]), 14.5) && p.maxHp === 8 && p.hp === 8, [lost(s.enemies[0]), p.maxHp]);

  p = setup(['glass'], [[120, 134]]); attack(0.2); const cut = lost(s.enemies[0]); p.armor = 6; const chips = [], whole = [];
  for (let i = 0; i < 6; i++) { p.roomCleared(); p.invulnerable = 0; p.hurt(1, 0, 0, i ? 'skeleton' : 'bomb'); chips.push(Math.round(p.might * 100)); whole.push(p.has('glass')); }
  check('Glass Blade: twice the damage, and a hit is no worse than without it', near(cut, 20) && p.hp === p.maxHp && p.armor === 0, [cut, p.hp, p.armor]);
  check('Glass Blade: every hit chips off 20% for good, also an own one and one taken by armor', chips.join() === '180,160,140,120,100,100', chips);
  check('Glass Blade: with the last piece it is gone and does not come back', whole.join() === 'true,true,true,true,false,false' && p.spent.has('glass') && p.cracks === 5, [whole, p.cracks]);

  p = setup(['crown'], [[120, 134, 1], [120, 150, 1], [124, 134]]);
  p.strike(s.enemies[0], 5, 0, 0, false); p.strike(s.enemies[1], 5, 0, 0, false); p.strike(s.enemies[2], 100, 0, 0, false);
  const proud = lost(s.enemies[2]); p.hurt(1, 0, 0);
  check('Broken Crown grows with kills and falls with a hit', near(proud, 106) && p.pride === 0, [proud, p.pride]);

  p = setup(['soulJar'], []); p.hp = 1; p.hurt(1, 0, 0); const back = [p.dead, p.hp, p.has('soulJar')]; step(2.2); p.hp = 1; p.hurt(1, 0, 0);
  check('Spare Soul saves the hero once', back.join() === 'false,5,false' && p.dead && p.spent.has('soulJar'), [back, p.dead]);

  p = setup(['candle'], [[130, 134], [200, 134]]); step(2.05);
  check('Grave Candle burns only what is close', lost(s.enemies[0]) >= 12 && lost(s.enemies[0]) <= 15 && lost(s.enemies[1]) === 0, s.enemies.map(lost));

  // It is sometimes wrong on purpose; here it always aims well.
  p = setup(['imp'], [[180, 134]]); const chance = Math.random; Math.random = () => 0.5; step(8); Math.random = chance;
  check('Helpful Imp shoots on its own', lost(s.enemies[0]) >= 16 && lost(s.enemies[0]) % 8 < 0.01, lost(s.enemies[0]));

  const spiked = (relics) => { p = setup(relics, []); s.room.props = [{ kind: 'spikes', c: 6, r: 8 }]; s.props.build(s.room.props); p.placeAt(104, 140); step(1.2); return p.maxHp - p.hp; };
  const pierced = spiked([]), safe = spiked(['ironBoots']); p.snare(1);
  check('Iron Boots: no spikes, no webs', pierced === 1 && safe === 0 && p.snareT <= 0, [pierced, safe, p.snareT]);

  p = setup(['dice'], []); s.room.reward = 'spell'; s.offer('spell');
  const pages = s.pickups.length; s.offerUpgrades('boss'); const cards = s.choice.length; s.choice = null;
  const armory = s.dungeon.rooms.find((r) => r.kind === 'armory'); s.stock(armory);
  check('Bone Dice: one more spell and one more card after a boss', pages === 3 && cards === 4 && armory.goods.length === 3, [pages, cards, armory.goods]);

  /** One enemy with this share of its health left, and one more, so that the fight goes on. What happens to the first one after the harm? */
  const behead = (share, harm, relics = [], weapon) => {
    p = setup(['hood', ...relics], [[300, 134], [420, 60]], weapon);
    const e = s.enemies[0]; e.hp = e.maxHp * share; harm(e);
    return e.dead ? 'dead' : 'alive';
  };
  const struck = [0.2, 0.1].map((left) => behead(1, (e) => { p.strike(e, e.maxHp * (1 - left) , 0, 0, false); step(0.2); }));
  check("Executioner's Hood finishes off the weak ones", struck.join() === 'alive,dead', struck);
  // None of these would kill on its own: 34 health, 15% is 5.1, and they take 2 to 4 away from 6
  const quietly = {
    poison: behead(0.18, (e) => { e.poison(); step(0.6); }),
    fire: behead(0.2, (e) => { e.ignite(); step(0.6); }),
    'Grave Candle': behead(0.2, (e) => { e.x = 120; e.y = 134; step(0.6); }, ['candle']),
    chain: behead(0.2, (e) => { e.hurt(2, 0, 0, false); step(0.2); }),
    orbs: behead(0.36, (e) => { e.x = 122; e.y = 134; p.mods.damage = 1; for (let i = 0; i < 90 && !e.dead && e.hp > e.maxHp * 0.2; i++) { e.x = 122; e.y = 134; step(1 / 60); } step(0.2); }, [], 'orbs'),
  };
  check("Executioner's Hood works with every kind of harm", Object.values(quietly).every((v) => v === 'dead'), quietly);
  // The bar of a boss knows only real bosses, so this one is not shown on the screen
  p = setup(['hood'], [[300, 134]]); const chief = s.enemies[0]; chief.hp = chief.maxHp * 0.1;
  s.boss = chief; chief.update(0.01); const spared = !chief.dead; s.boss = null; chief.update(0.01);
  check("Executioner's Hood spares a boss", spared && chief.dead, [spared, chief.dead]);

  p = setup(['icicle'], [[120, 134]]); for (let i = 0; i < 7; i++) p.strike(s.enemies[0], 0, 0, 0, false); const warm = s.enemies[0].frozenT > 0; p.strike(s.enemies[0], 0, 0, 0, false);
  check('Frozen Shard freezes with every 8th hit', !warm && s.enemies[0].frozenT > 1, s.enemies[0].frozenT);
  s.enemies[0].freeze(6); for (let i = 0; i < 8; i++) p.strike(s.enemies[0], 0, 0, 0, false);
  check('Frozen Shard does not cut a longer frost short', s.enemies[0].frozenT > 5, s.enemies[0].frozenT);

  p = setup(['echo'], []); p.learn('storm', 0, 0); p.roomCleared();
  check('Ring of Echoes charges twice', p.spellCharge[0] === 2, p.spellCharge[0]);

  p = setup(['chalice'], []); const cup = [p.maxHp, p.hp]; s.dropLoose('heart', 104, 136); step(0.1);
  const sips = [p.armor]; s.dropLoose('twoHearts', 104, 136); step(0.1); sips.push(p.armor);
  check('Blood Chalice: a heart more, a spare heart makes half an armor and two make a whole one', cup.join() === '12,12' && sips.join() === '1,3' && !s.pickups.length, [cup, sips]);
  s.dropLoose('halfHeart', 104, 136); step(0.1); const left = s.pickups.length; p.hp = 11; step(0.1);
  check('Blood Chalice: half a heart stays on the floor until it is needed', left === 1 && p.armor === 3 && p.hp === 12 && !s.pickups.length, [left, p.armor, p.hp]);

  // The boss gives a strong artifact among the boons
  p = setup([], []); let gifts = 0; for (let i = 0; i < 20; i++) { s.deck.shuffle(); s.offerUpgrades('boss'); gifts += s.choice.filter((id) => window.arena.isArtifact(id)).length; }
  s.choice = ['crown', 'wrath']; s.pick(0);
  check('one of three rewards after a boss is an artifact', gifts === 20 && p.has('crown') && !s.choice, gifts);

  p = setup([], []); const gains = [];
  for (let i = 0; i < 4; i++) { p.level = 60; p.xp = 0; p.gainXp(10); gains.push(Math.round(p.xp * 100) / 100); if (i < 3) p.takeUpgrade('insight'); }
  check('experience grows by 10, 15 and 20 per cent', gains.join() === '10,11,12.5,14.5', gains);
  let offered = 0; for (let i = 0; i < 60; i++) { s.offerUpgrades('level'); offered += s.choice.includes('insight') ? 1 : 0; } s.choice = null;
  check('after three of them it is not offered again', offered === 0, offered);

  // Statistics on the screen: what changed and whether it is for the better
  const hud = window.__game.scene.getScene('hud');
  const row = (id, dt = 16) => { hud.update(0, dt); const r = hud.stats.rows.find((q) => q.id === id); return `${r.value.text} ${r.change.text} ${r.value.style.color}`; };
  const GREEN = '#7ee06a', RED = '#ff6b5e', PLAIN = '#efe6d2';
  p = setup(); const usual = row('damage');
  p.takeUpgrade('blade'); const once = row('damage'); p.takeUpgrade('blade'); const twice = row('damage');
  hud.stats.update(10); const later = row('damage');
  check('a better statistic shows in green by how much, then calms down', [usual, once, twice, later].join('|') === `100%  ${PLAIN}|115% +15% ${GREEN}|130% +30% ${GREEN}|130%  ${PLAIN}`, [usual, once, twice, later]);
  p.takeUpgrade('cape'); const dodge = row('dodge');
  check('a shorter wait is better too', dodge === `1 s -0.2 s ${GREEN}`, dodge);
  p.takeArtifact('breath'); p.hp = 1; row('attackSpeed'); hud.stats.update(10); p.hp = p.maxHp; const lost2 = row('attackSpeed');
  check('a worse statistic shows in red', lost2.endsWith(RED) && lost2.includes(' -'), lost2);

  // Critical hits
  const starts = ['daggers', 'bow', 'axe', 'sword', 'tome'].map((w) => setup([], [], w).critChance);
  check('every hero starts with their own chance of a critical hit', starts.join() === '0.15,0.1,0,0.05,0.05', starts);
  p = setup([], [[120, 134]]); window.arena.crits = true;
  for (let i = 0; i < 3; i++) p.takeUpgrade('weakspots');
  const often = p.critChance; p.mods.crit = 1; p.strike(s.enemies[0], 10, 0, 0, false);
  const lucky = lost(s.enemies[0]); p.mods.crit = 0; p.strike(s.enemies[0], 10, 0, 0, false); window.arena.crits = false;
  check('three Weak Spots add 30%, and a critical hit deals 150%', near(often * 100, 35) && near(lucky, 15) && near(lost(s.enemies[0]), 25), [often, lucky, lost(s.enemies[0])]);
  const sizes = s.fx.numbers.filter((t) => t.visible).map((t) => t.text).sort().join();
  check('both numbers are on the screen', sizes === '10,15', sizes);

  // The slip of parchment at the bottom of the screen
  setup([]); step(4);
  const slip = window.__game.scene.getScene('hud').hint, read = 'Bronze remembers every hand';
  s.player.placeAt(240, 100); s.teach(read); step(1);
  const lies = [slip.text === read, slip.root.visible, slip.root.list[0].alpha < 0.95];
  s.player.placeAt(240, 222); step(0.6);
  const dimmed = slip.root.alpha; step(6);
  check('a short message rolls out on parchment that is not quite opaque', lies.every(Boolean), lies);
  check('it steps aside for a hero who stands behind it, and soon it is gone', dimmed < 0.4 && !slip.root.visible, [dimmed, slip.root.visible]);
  s.teach(read); step(0.5);
  check('and what only explains is said once in a run', !slip.root.visible);

  // The full path: a kill, souls, a level-up after clearing the room, an artifact from the treasure
  p = setup([], [[130, 134, 1]]);
  s.room.reward = 'spell'; p.xp = 19;
  p.strike(s.enemies[0], 5, 0, 0, false);
  step(3);
  check('a level-up waits for a choice and stops the world', p.level === 2 && s.choice?.length === 3, [p.level, s.choice]);
  const t0 = s.stats.time; step(0.5);
  check('the world stands still during the choice', s.stats.time === t0);
  return out;
});
await releaseArena(page);
await page.waitForTimeout(700);
if (shots) await page.screenshot({ path: `${shots}/levelup.png` });
await page.keyboard.press('2', { delay: 60 });
await page.waitForTimeout(500);
results.push(...await page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player;
  return [
    ['the 2 key picks a card', p.upgrades.size === 1 && !s.choice, [...p.upgrades]],
    ['the Grimoire offers two spells', s.pickups.filter((k) => k.spot.kind === 'spell').length === 2, ''],
  ];
}));
if (shots) await page.screenshot({ path: `${shots}/treasure.png` });
results.push(...await page.evaluate(async () => {
  const s = window.__game.scene.getScene('game'), p = s.player, k = s.pickups.find((q) => q.spot.kind === 'spell');
  p.placeAt(k.spot.x, k.spot.y + 5);
  await new Promise((r) => setTimeout(r, 300));
  return [['an item is not picked up on its own', p.spells.every((id) => !id) && !p.artifacts.size, p.spells]];
}));
await page.keyboard.press('f', { delay: 60 });
await page.waitForTimeout(200);
results.push(...await page.evaluate(() => {
  const s = window.__game.scene.getScene('game'), p = s.player;
  return [['F takes one, and the other one disappears', p.spells.filter(Boolean).length === 1 && !s.pickups.some((q) => q.spot.kind === 'spell') && !s.room.pickups.some((q) => q.kind === 'spell'), p.spells]];
}));
await page.evaluate(() => { const p = window.__game.scene.getScene('game').player; ['fang', 'ember', 'spark', 'thorns', 'split', 'guard', 'eye', 'bile', 'urn', 'vengeance', 'feather', 'breath'].forEach((a) => p.takeArtifact(a)); });
if (shots) await page.screenshot({ path: `${shots}/relics.png` });
await page.keyboard.press('p');
await page.waitForTimeout(200);
if (shots) await page.screenshot({ path: `${shots}/pause2.png` });

await finish(browser, report('Artifacts and upgrades', results, errors));
