// A bot that plays runs on its own in accelerated time. Used by bot.mjs and balance.mjs.

/**
 * skill: chance to notice an attack and dodge it (0-1); first: first seed; budget: seconds of work; count: at most this many runs;
 * weapon: weapon in hand; spells: spells known from the start;
 * cards: transformations, boons or artifacts taken at the start; floor: number of floors to skip;
 * late: how long after the full draw every arrow leaves, in seconds; without it, it varies;
 * measure: the hero cannot die, gets no rewards and the run ends with the floor it started on, so the results are comparable;
 * blind: nobody watches, so light, fog and the panel are not drawn, which makes whole runs about twice as fast.
 */
export const playRuns = (page, options) => page.evaluate(async ({ skill = 0.5, first = 1, budget = 35, count = 1e9, weapon = 'sword', spells = [], cards = [], floor = 0, measure = false, late, blind = measure }) => {
  const game = window.__game;
  game.loop.stop();
  const s = game.scene.getScene('game');
  let now = performance.now();
  const DT = 1000 / 60;
  const step = () => { now += DT; game.headlessStep(now, DT); };
  const until = performance.now() + budget * 1000;
  const results = [], LIMIT = 60 * 2400;
  const ROOMS = { blink: 1, spirits: 1, fireball: 2, ward: 2, frost: 3, storm: 3, firewall: 2, bell: 2, stoneEye: 2, soulChain: 2, undo: 3, hallucination: 2, swap: 1, double: 2 };
  const DOORSTEP = { n: [240, 46], s: [240, 216], w: [26, 132], e: [454, 132] };
  const TARGET = { n: [240, 12], s: [240, 238], w: [4, 131], e: [476, 131] };

  for (let seed = first; performance.now() < until && seed < first + count; seed++) {
    game.scene.stop('game');
    game.scene.start('game', { seed, hero: weapon });
    for (let i = 0; i < 5; i++) step();
    const field = new s.flow.constructor();
    const seen = new WeakMap();
    // How many times it has used the thing in each hidden room
    const tried = {};
    let taps = 0, sum = 0, idle = 0, held = 0, hand = 0, tight = 0, spaceWas = false, stuck = 0, fight = 0, casts = 0, since = 0, slow;
    const hero = s.player, reach = { sword: 26, axe: 28, daggers: 17, spear: 44, orbs: 24 }[weapon], melee = reach !== undefined;
    const extra = () => (s.boss ? 8 : 0) + (melee ? reach * (hero.mods.reach - 1) : 0);
    // Starting spells and health differ between heroes, so comparing weapons alone needs equal conditions.
    if (measure) { hero.spells.fill(null); hero.maxHp = hero.hp = 10; hero.armor = 0; hero.mods.moveSpeed = hero.mods.dodgeWait = hero.mods.vision = 1; }
    spells.forEach((id, i) => hero.learn(id, i));
    cards.forEach((id) => { s.choice = [id]; s.choiceKind = 'boss'; s.pick(0); });
    if (floor) { s.floor = floor; s.startFloor(); }
    // Always a little hurt, so that healing has something to heal.
    let healed = 0;
    if (measure) { const heal = hero.heal; hero.heal = function (n) { healed += n; return heal.call(this, n); }; }
    if (measure) hero.gainXp = () => {};
    if (blind) { s.drawWorld = () => {}; if (game.scene.isActive('hud')) game.scene.sleep('hud'); }

    /**
     * Casts at a larger group or at the last wave, and outside the final only if the spell can recharge before the final.
     * Returns the slot number and the target.
     */
    const spellToCast = (p) => {
      const n = s.enemies.length, way = p.spells.indexOf('undo');
      // Taking back a bad moment does not wait for a crowd
      if (way >= 0 && n && p.spellReady(way) && (s.conjured.past[0]?.hp ?? 0) + (s.conjured.past[0]?.armor ?? 0) - p.hp - p.armor >= 3) return [way, p.x + 10, p.cy];
      if (s.pending.length || n < (s.waves.length ? 3 : 2)) return null;
      const close = (r) => s.enemiesNear(p.x, p.cy, r).length;
      for (const [slot, id] of p.spells.entries()) {
        if (!p.spellReady(slot)) continue;
        const toFinal = s.dungeon.rooms.filter((r) => r.kind === 'fight' && !r.cleared).length;
        if (s.room.kind !== 'final' && toFinal < ROOMS[id]) continue;
        if (id === 'fireball') {
          const seen = s.enemies.filter((e) => Math.hypot(e.x - p.x, e.cy - p.cy) < 170 && s.grid.lineClear(p.x, p.y - 3, e.x, e.y - 3, 4, true));
          const best = seen.map((e) => [s.enemiesNear(e.x, e.cy, 50).length, e]).sort((a, b) => b[0] - a[0])[0];
          if (best && best[0] >= 2) return [slot, best[1].x, best[1].cy];
        } else if (id === 'blink') {
          if (close(38) >= 2) { const e = s.enemiesNear(p.x, p.cy, 38)[0]; return [slot, 2 * p.x - e.x, 2 * p.cy - e.cy].map((v, i) => (i ? v + (v - (i === 1 ? p.x : p.cy)) * 20 : v)); }
        } else if (id === 'ward' || id === 'double') {
          if (close(70) >= 2) return [slot, p.x + 10, p.cy];
        } else if (id === 'firewall') {
          const [e] = s.enemiesNear(p.x, p.cy, 90);
          if (e) return [slot, e.x, e.cy];
        } else if (id === 'swap') {
          // Out of a crowd, into the place of whoever stands furthest
          const e = close(45) >= 2 && s.enemiesNear(p.x, p.cy, 240).at(-1);
          if (e && Math.hypot(e.x - p.x, e.cy - p.cy) > 80) return [slot, e.x, e.cy];
        } else if (id !== 'undo') return [slot, p.x + 10, p.cy];
      }
      return null;
    };

    const canOpen = () => s.player.keys > 0 || s.player.has('keyring');
    // The arena is worth the risk when the hero is healthy; otherwise the bot comes back later or not at all.
    const brave = () => !measure && s.player.hp + s.player.armor >= 7;
    const caged = (room) => room.kind === 'arena' && !room.uses;
    // The way to the nearest unvisited room; the final room comes last.
    const nextDoor = () => {
      const rooms = s.dungeon.rooms, from = { [s.room.id]: null }, q = [s.room.id], open = [];
      while (q.length) {
        const id = q.shift();
        // With a key it goes back to the iron chest.
        if (!measure && id !== s.room.id && s.player.keys && rooms[id].cleared && rooms[id].props.some((q) => q.kind === 'strongbox' && !q.open)) open.unshift(id);
        if (!rooms[id].cleared || (id !== s.room.id && caged(rooms[id]) && brave()) || (!measure && ['armory', 'shop', 'secret', 'witch', 'cleric', 'vat', 'penance'].includes(rooms[id].kind) && !rooms[id].visited)) { open.push(id); continue; }
        // Locked rooms are worth a key, and nothing important is behind them.
        for (const [d, to] of Object.entries(rooms[id].doors)) if (!(to in from) && rooms[id].shut !== d && (!rooms[to].locked || (!measure && canOpen()))) { from[to] = [id, d]; q.push(to); }
      }
      // After the Witch or the Cleric only the stairs are left, and they are in the arena
      let id = open.find((i) => rooms[i].kind !== 'final') ?? open[0] ?? (s.room.kind === 'final' ? undefined : rooms.find((r) => r.kind === 'final' && r.id in from)?.id);
      if (id === undefined) return null;
      while (from[id][0] !== s.room.id) id = from[id][0];
      return from[id][1];
    };
    const goTo = (x, y) => {
      const p = s.player;
      field.build(s.grid, x, y);
      const n = s.grid.lineClear(p.x, p.y - 3, x, y, 5) ? { x, y } : field.next(p.x, p.y - 3) ?? { x, y };
      const dx = n.x - p.x, dy = n.y - (p.y - 3), d = Math.hypot(dx, dy);
      return d < 2 ? [0, 0] : [dx / d, dy / d];
    };
    /** Whether this place is under bright metal, or will be in a moment. */
    const molten = (x, y, soon = 0.5) => {
      const c = Math.floor(x / 16), r = Math.floor(y / 16);
      return s.foundry.streams.some(({ cells, age, time: { dry, warn, hot, front } }) => cells.some((q) => q.c === c && q.r === r && age - dry - warn - q.d * front > -soon && age - dry - warn - q.d * front < hot));
    };
    /** Off a channel before the metal comes, and never into it. */
    const heed = (input) => {
      if (!s.foundry.streams.length) return input;
      const p = s.player, y = p.y - 2, onto = (dx, dy) => [5, 11].some((d) => molten(p.x + dx * d, y + dy * d));
      if (molten(p.x, y, 0.9)) {
        for (let d = 4; d < 80; d += 4) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!molten(p.x + dx * d, y + dy * d, 0.9) && !s.grid.solidAt(p.x + dx * d, y + dy * d)) return Object.assign(input, { mx: dx, my: dy });
      } else if ((input.mx || input.my) && onto(input.mx, input.my)) input.mx = input.my = 0;
      return input;
    };
    s.readInput = () => heed(decide());
    const decide = () => {
      const p = s.player;
      const input = { mx: 0, my: 0, aimX: p.x + 10, aimY: p.cy, attackPressed: false, attackHeld: false, dodgePressed: false, spellPressed: null };
      if (s.room.cleared) {
        // A bomb is burning: out of its reach first. Then the wall that it opens.
        const bomb = s.bombs[0], crack = !measure && !s.dungeon.rooms.find((q) => q.kind === 'secret').visited && Object.keys(s.room.cracks)[0], secret = !measure && s.secret;
        if (bomb && Math.hypot(bomb.x - p.x, bomb.y - p.y) < 75) { const a = Math.atan2(134 - bomb.y, 240 - bomb.x); [input.mx, input.my] = goTo(bomb.x + Math.cos(a) * 95, bomb.y + Math.sin(a) * 95); return input; }
        if (bomb || secret?.busy > 0 || s.rite?.busy > 0 || (s.growth && !measure)) return input;
        const items = s.pickups.filter((k) => (k.spot.offer || ((secret || s.arena || s.rite) && k.spot.id && !k.spot.caged)) && (k.spot.kind !== 'spell' || p.spells.includes(null)));
        const loose = s.pickups.find((k) => !k.spot.price && s.reachable(k.spot.x, k.spot.y) && ((/heart/i.test(k.spot.kind) && p.hp < p.maxHp) || (!measure && (/key|bomb|silver|gold|coin/i.test(k.spot.kind) || (/armor/i.test(k.spot.kind) && p.armor < p.maxHp)))));
        const chest = !measure && s.room.props.find((q) => !q.open && !q.gone && (q.kind === 'chest' || q.kind === 'oddchest' || (q.kind === 'strongbox' && (p.keys || (p.bombs && !p.has('keyring'))))));
        // In the shop: an artifact if it can afford one, a heart if it is hurt, otherwise a key or a bomb.
        const ware = !measure && s.pickups.filter((k) => k.spot.price && s.priceOf(k.spot.price) <= p.coins && (k.spot.kind === 'heart' ? p.hp < p.maxHp : k.spot.kind === 'armor' ? p.armor < p.maxHp : k.spot.kind !== 'charge')).sort((a, b) => b.spot.price - a.spot.price)[0];
        // From the Witch: anything while there are hearts to spare, and at most two curses
        const deal = !measure && s.pickups.find(({ spot: { cost } }) => cost && (cost.curse ? p.curses.size < 2 : p.maxHp - cost.hearts * 2 >= 8));
        const behind = !measure && s.stairs && Object.keys(s.room.guests ?? {}).some((d) => d !== s.room.shut && !s.dungeon.rooms[s.room.doors[d]].visited);
        const item = loose || (!measure && (items[0] || deal || ware));
        if (!item && chest && Math.hypot((chest.c + 0.5) * 16 - p.x, (chest.r + 0.5) * 16 - p.y + 3) < 28) { if (chest.kind === 'strongbox' && !canOpen()) s.placeBomb(); else s.interact(); }
        let t = item ? [item.spot.x, item.spot.y - 3] : chest ? [(chest.c + 0.5) * 16, (chest.r + 0.5) * 16] : s.stairs && !behind ? [240, 127] : null;
        if (item && (item === items[0] || item === ware || item === deal) && s.nearestItem() === item) s.interact();
        if (!t) {
          const d = s.arena && caged(s.room) && brave() ? null : nextDoor();
          if (s.arena && caged(s.room) && brave()) { t = [240, 141]; if (s.arena.prompt) s.arena.ring(); }
          if (d) t = TARGET[d];
          if (d && s.lockedDoor(d)) { t = [DOORSTEP[d][0], DOORSTEP[d][1] - 3]; if (Math.hypot(t[0] - p.x, DOORSTEP[d][1] - p.y) < 12) s.interact(); }
        }
        // The thing in a hidden room; it never gives its last hearts away
        const offered = secret?.spot && (tried[s.room.id] ?? 0) < 3 && secret.offer() && !(secret.id === 'altar' && p.hp <= 4) && !(secret.id === 'prisoner' && !canOpen());
        if (offered && !item && !chest) {
          t = [secret.x, secret.y + 6];
          if (Math.hypot(t[0] - p.x, t[1] - p.y) < 14 && s.prompt.visible) { tried[s.room.id] = (tried[s.room.id] ?? 0) + 1; s.interact(); }
        } else if (!measure && s.rite && !s.rite.spot.open && !item && !chest && (s.room.kind === 'vat' ? s.partable('melt').length : p.hp >= 6)) {
          // One artifact for the vat, and blood for the Iron Maiden as long as there is some to spare
          t = [s.rite.image.x, s.rite.image.y + 12];
          if (s.rite.prompt) s.interact();
        } else if (crack && p.bombs && !item && !chest) {
          t = { n: [240, 47], s: [240, 212], w: [34, 131], e: [446, 131] }[crack];
          if (Math.hypot(t[0] - p.x, t[1] - p.y + 3) < 12) s.placeBomb();
        }
        if (!item && s.stairs && !behind && !(chest && !measure) && Math.hypot(p.x - 240, p.y - 130) < 14) s.interact();
        if (t) [input.mx, input.my] = goTo(...t);
        return input;
      }
      // Shots that hurt nobody for a while hit something on the way, so it comes closer instead of keeping its distance
      const health = s.enemies.reduce((all, e) => all + e.hp, 0);
      idle = Math.abs(health - sum) > 0.01 ? 0 : idle + DT / 1000;
      sum = health;
      const bored = idle > 5 && idle % 5 < 2;
      let target = null, best = 1e9;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - p.x, e.cy - p.cy) + (melee && e.kind === 'cultist' ? -30 : e.kind === 'lamplighter' && s.enemies.length > 1 ? -25 : 0) + (e.vulnerable ? 0 : 300);
        if (d < best) { best = d; target = e; }
      }
      // Threats: each one is judged once and noticed with a probability equal to the skill.
      const notice = (o, key) => { if (seen.get(o)?.key !== key) seen.set(o, { key, ok: Math.random() < skill }); return seen.get(o).ok; };
      let away = null, aside = null;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - p.x, e.cy - p.cy);
        const danger = (e.kind === 'skeleton' && e.state === 'windup' && e.t < 0.12 && d < 36) || (e.kind === 'knight' && e.state === 'windup' && e.t < 0.12 && d < 44) || (e.kind === 'ghoul' && e.state === 'strike' && d < 48)
          || (['skitter', 'mimic', 'tombmoth', 'apprentice', 'armless'].includes(e.kind) && e.state === 'strike' && d < 40) || (e.kind === 'shade' && e.state === 'windup' && e.t < 0.12 && d < 44) || ((['host', 'drowner', 'mourner', 'lamplighter', 'casting', 'smith', 'headless'].includes(e.kind) || e.smashing) && e.state === 'windup' && e.t < 0.12 && d < 44);
        if (e.state === 'move') seen.delete(e);
        if (danger && notice(e, 'a')) {
          const a = Math.atan2(p.cy - e.cy, p.x - e.x) + (e.kind === 'ghoul' ? 1.5 : 0.4);
          away = [Math.cos(a), Math.sin(a)];
        }
        // A bell coming down: out from under it. Whoever it or a headless failure has caught shakes it off
        if (e.kind === 'fallingbell' && e.state === 'strike' && Math.hypot(e.x - p.x, e.y - p.y) < 20 && notice(e, 'a')) away = [p.x < 240 ? 1 : -1, 0.2];
        if (typeof e.grip === 'number' && p.dodgeCooldown <= 0 && notice(e, `held${Math.floor(s.clock * 2)}`)) away = [Math.cos(e.x), Math.sin(e.x)];
        // A stream of sparks or hot air: around whoever sends it
        if (['grinder', 'bellowsman'].includes(e.kind) && ['windup', 'strike'].includes(e.state) && d < 95 && Math.abs(Math.atan2(Math.sin(Math.atan2(p.cy - e.cy, p.x - e.x) - e.dir), Math.cos(Math.atan2(p.cy - e.cy, p.x - e.x) - e.dir))) < 0.6 && notice(e, `${e.state}${Math.floor(e.t * 2.5)}`)) {
          const side = Math.sin(Math.atan2(p.cy - e.cy, p.x - e.x) - e.dir) < 0 ? -1 : 1;
          aside = [-Math.sin(e.dir) * side + Math.cos(e.dir) * 0.4, Math.cos(e.dir) * side + Math.sin(e.dir) * 0.4];
        }
        // A moth on the lantern: any dodge will do, and every second is another chance to think of it
        if (e.sits && p.dodgeCooldown <= 0 && notice(e, `sits${Math.floor(e.biteT)}`)) away = [Math.cos(e.x), Math.sin(e.x)];
        // An anchor: to the side while it flies, away from him once it has caught the hero
        if (e.anchor?.now === 'out' && Math.hypot(p.x - e.anchor.x, p.cy - e.anchor.y) < 30 && notice(e, 'out')) away = [-Math.sin(e.dir), Math.cos(e.dir)];
        if (e.anchor?.now === 'held' && notice(e, 'held')) away = [Math.cos(e.dir), Math.sin(e.dir)];
        // The line between two jellyfish: a step off it before the current starts
        if (e.wired && e.leads && e.mate && e.attacking && e.offLine(e.mate) < 14 && notice(e, 'wire')) {
          const nx = e.mate.y - e.y, ny = e.x - e.mate.x, l = Math.hypot(nx, ny) || 1, side = (p.x - e.x) * nx + (p.cy - e.y + 10) * ny < 0 ? -1 : 1;
          aside = [(nx / l) * side, (ny / l) * side];
        }
        // A beam: a step to the side once it no longer follows
        if (e.kind === 'prism' && e.state === 'windup' && e.t < 0.14 && Math.abs(Math.sin(Math.atan2(p.cy - e.y + 14, p.x - e.x) - e.dir)) * d < 12 && notice(e, 'a')) away = [-Math.sin(e.dir), Math.cos(e.dir)];
      }
      for (const o of s.shots.list) {
        const dx = p.x - o.x, dy = p.cy - o.y;
        if (o.fromPlayer || Math.hypot(dx, dy) > 24 || dx * o.vx + dy * o.vy < 0 || !notice(o, 'a')) continue;
        const l = Math.hypot(o.vx, o.vy);
        away = [-o.vy / l, o.vx / l];
      }
      for (const o of s.hazards.balls ?? []) {
        const dx = p.x - o.x, dy = p.y - o.y, vx = Math.cos(o.dir), vy = Math.sin(o.dir);
        if (o.batted || Math.hypot(dx, dy) > 36 || dx * vx + dy * vy < 0 || !notice(o, Math.round(o.dir * 9))) continue;
        away = [-vy, vx];
      }
      // Bosses: swing, charge, rings and circles on the floor.
      const boss = s.boss;
      if (boss) {
        const d = Math.hypot(boss.x - p.x, boss.cy - p.cy);
        if (((boss.state === 'windup' && boss.attack === 'swing' && boss.t < 0.12 && d < 56) || (boss.state === 'strike' && boss.attack === 'charge' && d < 60)) && notice(boss, `${boss.attack}${Math.round(boss.hp)}`)) {
          const a = Math.atan2(p.cy - boss.cy, p.x - boss.x) + (boss.attack === 'charge' ? 1.5 : 0.3);
          away = [Math.cos(a), Math.sin(a)];
        }
      }
      let flee = aside;
      // The Bellfounder: to the nearest water while he aims, then away from the place where he comes down; out of the mould before it closes
      if (boss?.kind === 'founder') {
        const { aim } = boss, dx = p.x - aim.x, dy = p.y - aim.y, d = Math.hypot(dx, dy) || 1, leaps = boss.attack === 'leap';
        const water = boss.troughs.filter((t) => t.dry <= 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (leaps && boss.state === 'windup' && boss.t > 0.3 && !aim.trough && water && Math.hypot(water.x - p.x, water.y - p.y) < 120 && notice(boss, 'lure')) flee = goTo(water.x, water.y + 20);
        else if (leaps && d < 42 && ((boss.state === 'windup' && boss.t < 0.26) || boss.state === 'strike') && notice(boss, 'land')) {
          flee = aim.trough ? [Math.sign(dx) || 1, 0.5] : [dx / d + 0.01, dy / d];
          if (boss.state === 'strike' && boss.t < 0.2 && d < 34) away = flee;
        }
      }
      for (const m of s.hazards.moulds) {
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
        if (!m.shut && d < 24 && notice(m, 'a')) flee = [dx / d + 0.01, dy / d];
      }
      for (const h of s.hazards.hushes ?? []) {
        const dx = p.x - h.x, dy = p.y - 3 - h.y, d = Math.hypot(dx, dy) || 1;
        if (h.age < h.delay && d < h.radius + 4 && notice(h, 'a')) flee = [dx / d + 0.01, dy / d];
      }
      for (const h of s.hazards.active) {
        const dx = p.x - h.x, dy = p.y - 3 - h.y, d = Math.hypot(dx, dy) || 1;
        if (h.radius) {
          if (d >= h.radius + 5 || !notice(h, 'a')) continue;
          // Out of this circle, but not into the next one
          const others = s.hazards.zones.filter((z) => z !== h && notice(z, 'a')), a = Math.atan2(dy, dx);
          const free = (t) => { const x = p.x + Math.cos(a + t) * (h.radius + 7 - d), y = p.y - 3 + Math.sin(a + t) * (h.radius + 7 - d); return !s.grid.solidAt(x, y) && others.every((z) => Math.hypot(x - z.x, y - z.y) > z.radius + 2); };
          const turn = [0, 0.6, -0.6, 1.1, -1.1, 1.6, -1.6].find(free) ?? 0;
          flee = [Math.cos(a + turn) + 0.01, Math.sin(a + turn)];
        } else if (h.wait <= 0 && !h.hit && d > h.r && d - h.r < 14 && notice(h, 'a')) away = [-dx / d, -dy / d];
      }
      // The wave of the Bellfounder: out of the cone by the nearer side, and through the front if it is too late for that
      for (const q of s.hazards.quakes ?? []) {
        const dx = p.x - q.x, dy = p.y - 3 - q.y, d = Math.hypot(dx, dy) || 1;
        if (q.hit || d < q.front - 6 || !q.covers(p.x, p.y - 3, 6) || !notice(q, 'a')) continue;
        const side = dy * Math.cos(q.dir) - dx * Math.sin(q.dir) < 0 ? -1 : 1;
        flee = [-Math.sin(q.dir) * side + 0.01, Math.cos(q.dir) * side];
        if (q.front && d - q.front < 14 && notice(q, 'b')) away = [-dx / d, -dy / d];
      }
      // The Gaze: runs ahead of the beam, and dodges through it when it catches up
      const gaze = s.hazards.gaze;
      if (gaze) {
        const dx = p.x - gaze.x, dy = p.y - 3 - gaze.y, d = Math.hypot(dx, dy) || 1, here = Math.atan2(dy, dx), turn = Math.PI * 2;
        const near = gaze.rays.map((ray) => [(((here - ray.angle) * gaze.sign) % turn + turn) % turn, ray]).sort((a, b) => a[0] - b[0])[0];
        const ahead = [(-dy / d) * gaze.sign, (dx / d) * gaze.sign];
        if (d < 26) flee = [dx / d, dy / d];
        else if (gaze.burning && near[0] * d < 13 && near[1].length > d - 4) { if (notice(near[1], Math.round(near[1].angle * 1.5))) away = [-ahead[0], -ahead[1]]; }
        else if (near[0] < 0.9 && skill > 0.3) flee = [ahead[0] + (dx / d) * (d < 45 ? 0.4 : -0.3), ahead[1] + (dy / d) * (d < 45 ? 0.4 : -0.3)];
      }
      if (target) {
        input.aimX = target.x; input.aimY = target.cy;
        const d = Math.hypot(target.x - p.x, target.cy - p.cy);
        if (melee) {
          if (d > reach + extra()) [input.mx, input.my] = goTo(target.x, target.y - 3);
          input.attackHeld = d < reach + 10 + extra();
          // Orbs hurt on their own up close, so they are sent only when nobody is near.
          if (weapon === 'orbs') input.attackHeld = d > 45 && d < 95;
        } else if (weapon === 'tome') {
          // Lays runes in front of the target, on the way it is going to walk, and backs away. A statue walks nowhere while it is looked at.
          const lead = Math.min(d - 12, (['cultist', 'spitter', 'mourner'].includes(target.kind) ? 0 : 0.6) * 50), a = Math.atan2(p.cy - target.cy, p.x - target.x);
          input.aimX = target.x + Math.cos(a) * Math.max(0, lead); input.aimY = target.y - 3 + Math.sin(a) * Math.max(0, lead);
          const hidden = target.kind === 'mourner' && !s.grid.lineClear(p.x, p.y - 3, target.x, target.y - 3, 3, true);
          if (d < 80 && !hidden) { input.mx = Math.cos(a + 0.6); input.my = Math.sin(a + 0.6); } else if (d > 120 || hidden) [input.mx, input.my] = goTo(target.x, target.y - 3);
          input.attackHeld = d < 135;
        } else if (weapon === 'chakram') {
          const a = Math.atan2(p.cy - target.cy, p.x - target.x) + 0.7, clear = s.grid.lineClear(p.x, p.y - 3, target.x, target.y - 3, 3, true);
          if (d < 50 && (clear || target.kind !== 'mourner')) { input.mx = Math.cos(a); input.my = Math.sin(a); } else if (d > 95 || !clear) [input.mx, input.my] = goTo(target.x, target.y - 3);
          input.attackHeld = d < 115;
        } else {
          // Shots of a fan die quickly, so it comes closer.
          const short = hero.turned('fan'), clear = s.grid.lineClear(p.x, p.y - 3, target.x, target.y - 3, 3, true);
          // Nobody backs away from a statue: with something in between, both would stand there for ever
          if (d < (short ? 45 : 75) && (clear || target.kind !== 'mourner')) { const a = Math.atan2(p.cy - target.cy, p.x - target.x) + 0.6; input.mx = Math.cos(a); input.my = Math.sin(a); }
          else if ((short && d > 80) || (weapon === 'staff' && d > 115) || !clear) [input.mx, input.my] = goTo(target.x, target.y - 3);
          // A bow is let go a moment after the full draw: about two arrows out of three keep the rhythm, as with a practised hand
          held = p.charge >= 1 ? held + DT / 1000 : 0;
          if (!held) hand = late ?? 0.03 + Math.random() * 0.35;
          input.attackHeld = held < hand;
          // The ray only burns what it can see, and the cannon does not tell friends from enemies
          if (hero.turned('ray')) input.attackHeld = clear && d < 155;
          if (hero.turned('cannon') && !hero.has('belt')) {
            input.attackHeld = clear && d > 54;
            // Cornered: it rolls out towards the middle, and if that does not help, a blast at its own feet is better than standing there
            tight = d < 54 ? tight + DT / 1000 : 0;
            if (tight > 0.8 && p.dodgeCooldown <= 0) { [input.mx, input.my] = goTo(240, 131); input.dodgePressed = true; }
            if (tight > 4) input.attackHeld = true;
          }
        }
        if (bored && !melee) [input.mx, input.my] = goTo(target.x, target.y - 3);
        const ready = p.dodgeCooldown <= 0, calm = !s.enemies.some((e) => e.attacking);
        if (hero.turned('thrownAxe')) {
          const axe = p.arm.lying, clear = s.grid.lineClear(p.x, p.y - 3, target.x, target.y - 3, 3, true);
          if (p.arm.away) {
            // Empty-handed: back to the axe, and a kick for whoever stands in the way
            if (axe) [input.mx, input.my] = goTo(axe.x, axe.y - 3);
            input.attackHeld = d < 22;
          } else if (d > reach + 14 && d < 165 && clear) input.attackHeld = p.raiseT * p.pace < 0.34;
        }
        // The leap is an attack too, when nobody is just striking
        if (hero.turned('vault') && ready && calm && d > 40 && d < 80) { [input.mx, input.my] = [(target.x - p.x) / d, (target.cy - p.cy) / d]; input.dodgePressed = true; }
        if (hero.turned('quiver') && ready && p.arm.left < (calm ? 2 : 1) && !p.charging) input.dodgePressed = true;
        if (hero.turned('constellation')) {
          // Up close they circle, as orbs do. Three go around whoever keeps away, and two always stay at home
          const stars = p.arm.hanging, a = stars.length * 2.1;
          input.attackHeld = d > 45 && d < 100 && stars.length < 3;
          input.aimX = target.x + Math.cos(a) * 20; input.aimY = target.cy + Math.sin(a) * 20;
        }
      } else [input.mx, input.my] = goTo(240, 131);
      const cast = spellToCast(p);
      if (cast) { [input.spellPressed, input.aimX, input.aimY] = cast; if (!p.dodging) casts++; }
      if (flee) [input.mx, input.my] = flee;
      // Its own Fire Trail burns too, and so does whatever lies in a puddle, so it walks around.
      const pools = s.hazards.zones.filter((z) => z.age > z.delay);
      const hot = (dx, dy) => s.hazards.flames.some((f) => Math.hypot(p.x + dx * 9 - f.x, (p.y - 2 + dy * 9 - f.y) * 1.4) < 13) || pools.some((z) => Math.hypot(p.x + dx * 9 - z.x, p.y - 3 + dy * 9 - z.y) < z.radius + 2 && Math.hypot(p.x - z.x, p.y - 3 - z.y) > z.radius - 4);
      if ((s.hazards.flames.length || pools.length) && hot(input.mx, input.my)) {
        const a = Math.atan2(input.my, input.mx), turn = [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI].find((t) => !hot(Math.cos(a + t), Math.sin(a + t)));
        if (turn !== undefined) { input.mx = Math.cos(a + turn); input.my = Math.sin(a + turn); }
      }
      // Five strokes from inside break the mould, and a hand needs a moment for each
      if (s.hazards.moulds.some((m) => m.caught)) { away = null; input.attackPressed = taps++ % 13 === 0; }
      if (away && !spaceWas) { [input.mx, input.my] = away; input.dodgePressed = true; }
      spaceWas = !!away;
      return input;
    };

    // Hidden rooms found on the floors that are already behind
    let steps = 0, found = 0, open = false, floorWas = s.floor, bells = 0, prizes = 0;
    const courts = new Set(), duels = {}, arrivals = [];
    /** What the hero has when they come to a floor. */
    const arrive = () => { const p = s.player; arrivals[s.floor] = { hp: p.hp, most: p.maxHp, armor: p.armor, level: p.level, relics: p.artifacts.size, forms: p.forms.size, might: +(p.mods.damage * p.mods.attackSpeed).toFixed(2), time: Math.round(s.stats.time), lost: s.stats.damage }; };
    arrive();
    const guests = new Set();
    while (!s.finished && !(measure && s.floor > floor) && steps < LIMIT && performance.now() < until + 15000) {
      const px = s.player.x, py = s.player.y, room = s.room.id, kills = s.stats.kills;
      for (let i = 0; i < 60; i++) { if (s.choice) s.pick(Math.floor(Math.random() * s.choice.length)); if (!s.room.cleared) fight += 1 / 60; step(); if (measure && !s.player.dead) s.player.hp = s.player.maxHp - 1; }
      steps += 60;
      // How long every boss lasts, and what it costs
      if (s.boss) { const duel = duels[s.boss.kind] ??= { time: 0, before: s.stats.damage, lost: 0, level: s.player.level }; duel.time++; duel.lost = s.stats.damage - duel.before; }
      if (s.host) guests.add(s.host.kind);
      if (s.room.kind === 'arena') { courts.add(s.room); bells = [...courts].filter((r) => r.uses).length; prizes = [...courts].filter((r) => r.uses && r.cleared).length; }
      if (floorWas !== s.floor) { found += +open; floorWas = s.floor; arrive(); }
      open = s.dungeon.rooms.some((r) => r.kind === 'secret' && r.visited);
      const still = Math.hypot(s.player.x - px, s.player.y - py) < 1 && room === s.room.id && kills === s.stats.kills && !s.enemies.length && !s.pending.length;
      stuck = still ? stuck + 1 : 0;
      // A fight that takes minutes: who is left, and where. It has already shown a bug in the game once.
      if (room !== s.room.id || s.room.cleared) since = fight;
      else if (fight - since > 180) slow ??= { plan: s.room.plan, hero: [Math.round(s.player.x), Math.round(s.player.y)], enemies: s.enemies.map((e) => [e.kind, Math.round(e.x), Math.round(e.y), Math.round(e.hp), e.state]) };
      if (stuck > 8) break;
      if (steps % 1200 === 0) await new Promise((r) => setTimeout(r));
    }
    results.push({ seed, floor: s.floor + 1, boss: !!s.boss, end: s.finished ?? (measure && s.floor > floor ? 'won' : stuck > 8 || steps >= LIMIT ? 'hung' : 'cut'), time: Math.round(s.stats.time), rooms: s.stats.rooms, kills: s.stats.kills, lost: s.stats.damage, toll: Object.fromEntries(s.toll), healed, fight: Math.round(fight), slow, casts, duels, arrivals, level: s.player.level, secrets: s.seenPlans.length ? s.dungeon.rooms.filter((r) => r.kind === 'secret' && r.visited).length + found : 0, spells: [...s.player.spells], relics: [...s.player.artifacts], guests: [...guests], curses: [...s.player.curses], bells, prizes, opened: s.dungeon.rooms.flatMap((r) => r.props).filter((q) => q.open).length, at: [s.room.id, Math.round(s.player.x), Math.round(s.player.y)],
      // What the game looked like when the bot stopped moving, to find out why.
      stuck: stuck > 8 || steps >= LIMIT ? { plan: s.room.plan, cleared: s.room.cleared, next: nextDoor(), keys: s.player.keys, pickups: s.pickups.map((k) => k.spot.kind), moving: s.transitioning, choice: !!s.choice, foes: s.enemies.map((e) => [e.kind, Math.round(e.x), Math.round(e.y), Math.round(e.hp)]) } : undefined });
    for (let i = 0; i < 80; i++) step();
  }
  return results;
}, options);
