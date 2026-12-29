import type Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { CLERIC, WITCH } from '../data/bargains';
import type { Culprit } from '../data/culprits';
import { CURSE } from '../data/curses';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import { Frog, StrawMan, Thrall } from './Allies';
import { Enemy } from './Enemy';
import type { Foe, Prey } from './Foe';
import type { Lighting } from './Lighting';

interface Debt { damage: number; x: number; y: number; by: Culprit; t: number }
interface Light { x: number; y: number; image: Phaser.GameObjects.Image }

/**
 * What the Witch sold, what the Cleric gave and what the curses take. Everything here has to remember something during a fight;
 * what only changes a number is in the player or in the lists in data/.
 */
export class Pacts {
  /** Seconds since the first enemy of this fight showed up; below zero nobody has yet. */
  private since = -1;
  /** Health lost in this fight, and whether anything has touched the hero, armor included. */
  wounds = 0;
  private scratched = false;
  private prayed = false;
  /** Halves of a half heart that the Book of Penance still owes. */
  private owed = 0;
  private count = { kills: 0, abyss: 0, kiss: 0, fire: 0, fights: 0 };
  /** Hearts of the Poisoned Apple that have not been taken back yet. */
  private bites = WITCH.appleHearts / WITCH.appleBite;
  private bellT = 0;
  /** Moment of Silence: how long the hero has been standing, and how long the calm lasts after the first step. */
  private stillT = 0;
  private calmT = 0;
  private debts: Debt[] = [];
  private lights: Light[] = [];
  private whirls: { x: number; y: number; t: number }[] = [];
  /** Last words of the slain that have not been spoken yet. */
  private words: { x: number; y: number; t: number; by: Culprit }[] = [];
  private thralls: Thrall[] = [];
  private straw: StrawMan | null = null;
  private frog: Frog | null = null;

  constructor(private g: GameScene) {}

  /** What has to be remembered from one room to the next. */
  save() {
    const { owed, count, bites, bellT, debts } = this;
    return { owed, count, bites, bellT, debts };
  }

  load(saved: ReturnType<Pacts['save']>): void {
    Object.assign(this, { ...saved, count: { ...this.count, ...saved.count } });
  }

  /** Whoever the enemies are after now. */
  get prey(): Prey { return this.straw ?? this.g.player; }
  /** Nobody sees the hero yet. */
  get veiled(): boolean { return this.g.player.has('veil') && this.since >= 0 && this.since < CLERIC.veilTime; }
  /** The next hit does no harm. */
  get serene(): boolean { return this.calmT > 0; }
  /** Share of the time left before the nearest borrowed hit, or null. */
  get due(): number | null { return this.debts.length ? Math.max(0, Math.min(...this.debts.map((d) => d.t))) / WITCH.borrowTime : null; }
  private get hour(): boolean { return this.g.player.has('hour') && this.since >= 0 && this.since < WITCH.hourTime; }

  /** The hero has walked into a room. */
  enter(x: number, y: number): void {
    this.since = -1;
    this.wounds = 0;
    this.sweep();
    this.frog?.join(x, y);
  }

  /** Removes everything that lasts only as long as a fight. */
  private sweep(): void {
    for (const t of this.thralls) { t.owner?.destroy(); t.destroy(); }
    for (const l of this.lights) l.image.destroy();
    this.straw?.destroy();
    this.thralls = [];
    this.lights = [];
    this.whirls = [];
    this.words = [];
    this.straw = null;
  }

  fightEnds(): void {
    const p = this.g.player, { fights } = this.count;
    this.sweep();
    if (p.has('rosary') && !this.scratched) this.mend(CLERIC.rosaryHeal);
    if (p.has('penance')) {
      this.owed += this.wounds * CLERIC.penance;
      const whole = Math.floor(this.owed);
      this.owed -= whole;
      this.mend(whole);
    }
    if (p.has('pilgrim')) p.mods.damage += CLERIC.pilgrimStep;
    if (p.has('apple') && this.bites > 0 && (this.count.fights = fights + 1) % WITCH.appleEvery === 0) {
      this.bites--;
      p.loseHearts(WITCH.appleBite);
      sfx.curse();
      this.g.fx.burst('ichor', p.x, p.cy, 20);
      this.g.events.emit('hint', T.hints.apple);
    }
    this.since = -1;
    this.wounds = 0;
  }

  /** Health that comes back after a fight, with a sign that it did. */
  private mend(halves: number): void {
    const p = this.g.player;
    if (halves <= 0 || p.hp >= p.maxHp) return;
    p.heal(halves);
    sfx.pickup();
    this.g.fx.burst('soul', p.x, p.cy, 16);
  }

  update(dt: number): void {
    const { g } = this, p = g.player, fighting = !g.room.cleared && g.enemies.length > 0 && !g.enemies.every((e) => e.asleep);
    if (fighting && this.since < 0) { this.since = 0; this.wounds = 0; this.scratched = this.prayed = false; }
    else if (this.since >= 0) this.since += dt;
    if (p.has('altarbell') && fighting && (this.bellT += dt) >= CLERIC.bellEvery) this.ring();
    this.stand(dt);
    this.collect(dt);
    this.speak(dt);
    this.spin(dt);
    this.straw?.update(dt);
    if (this.straw && !this.straw.standing) { this.straw.destroy(); this.straw = null; }
    if (p.has('frog')) (this.frog ??= new Frog(g, p.x, p.y)).update(dt);
    for (const t of this.thralls) t.update(dt);
    this.release(this.thralls.filter((t) => t.time <= 0));
  }

  /** The bell of the altar stuns everybody who hears it. */
  private ring(): void {
    const { g } = this;
    this.bellT = 0;
    sfx.toll('hero');
    g.fx.nova(g.player.x, g.player.cy, 260, 0xffe9a3);
    for (const e of g.enemies) e.daze(CLERIC.bellStun);
  }

  /** Moment of Silence: a hero who stands still gathers calm, and it fades soon after the first step. */
  private stand(dt: number): void {
    const p = this.g.player;
    if (!p.has('stillness')) return;
    this.stillT = p.idle ? this.stillT + dt : 0;
    if (this.stillT < CLERIC.stillTime) { this.calmT -= dt; return; }
    if (this.calmT <= 0) sfx.ready();
    this.calmT = CLERIC.stillLeft;
  }

  /** The calm takes one hit. */
  spendCalm(): void { this.stillT = this.calmT = 0; }

  /** A spell has been cast. */
  spell(): void {
    const p = this.g.player;
    if (!p.has('prayer') || this.prayed) return;
    this.prayed = true;
    this.mend(CLERIC.prayerHeal);
  }

  /** What is added to the damage of a hit on this enemy. */
  power(e: Foe): number {
    const p = this.g.player;
    return (this.hour ? WITCH.hourPower : 0) + (p.has('firstword') && e.fresh ? CLERIC.firstPower : 0) + (p.has('giantbone') && e === this.g.boss ? WITCH.bonePower : 0);
  }

  /** The hero has hit somebody. */
  struck(e: Foe, damage: number): void {
    const { g, count } = this, p = g.player;
    e.fresh = false;
    if (p.has('doll')) for (const twin of g.enemies) if (twin !== e && twin.kind === e.kind && !twin.dead && twin.vulnerable) twin.drain(damage * WITCH.dollShare, '#f08cb4', 'blood');
    if (p.has('witchfire') && ++count.fire % WITCH.fireEvery === 0 && !e.dead) e.ignite();
    if (p.has('abyss') && ++count.abyss % WITCH.abyssEvery === 0) { this.whirls.push({ x: e.x, y: e.cy, t: WITCH.abyssTime }); sfx.rift('spells'); }
    if (p.has('kiss') && ++count.kiss >= WITCH.kissEvery && e instanceof Enemy && e.kind !== 'mimic' && !e.dead && e.vulnerable && g.enemies.some((o) => o !== e && !o.dead)) {
      count.kiss = 0;
      this.charm(e);
    }
  }

  private charm(e: Enemy): void {
    const { g } = this;
    g.enemies = g.enemies.filter((o) => o !== e);
    e.vanish(true);
    this.thralls.push(new Thrall(g, e.kind, e.x, e.y, WITCH.kissTime, e));
    g.fx.nova(e.x, e.cy, 30, 0xff7fb0);
    g.fx.burst('blood', e.x, e.cy - 6, 14);
    sfx.witchlaugh('hero');
  }

  /** The charm is over, and a raised corpse falls down again. */
  private release(over: Thrall[]): void {
    for (const t of over) {
      const { owner, x, y } = t;
      if (owner) {
        Object.assign(owner, { x, y });
        owner.vanish(false);
        owner.daze(0.6);
        this.g.enemies.push(owner);
      } else this.g.fx.burst('bone', x, y - 8, 16);
      t.destroy();
    }
    if (over.length) this.thralls = this.thralls.filter((t) => !over.includes(t));
  }

  /** Nobody is left to fight but the charmed ones: they come to their senses. Tells whether there was anybody. */
  wakeCharmed(): boolean {
    const charmed = this.thralls.filter((t) => t.owner);
    this.release(charmed);
    return charmed.length > 0;
  }

  /** The hero, or somebody on their side, has killed an enemy. */
  killed(e: Foe): void {
    const { g } = this, p = g.player, { x, y } = e, regular = e instanceof Enemy && e.kind !== 'mimic' ? e : null;
    if (this.debts.length) { this.debts = []; g.fx.burst('soul', p.x, p.cy, 20); }
    // Servants that crumble to dust after their boss leave nothing behind
    if (g.room.cleared || (g.room.kind === 'final' && !g.boss)) return;
    if (p.has('gravelight')) this.lights.push({ x, y, image: g.add.image(x, y + 1, 'gravelight').setOrigin(0.5, 1).setScale(scaleOf('gravelight') * 0.6).setDepth(y - 1) });
    if (p.cursed('lastword')) this.words.push({ x, y: e.cy, t: CURSE.wordTime, by: e.kind });
    if (!regular || regular.risen) return;
    if (p.has('needle') && ++this.count.kills % WITCH.needleEvery === 0) {
      this.thralls.push(new Thrall(g, regular.kind, x, y, Infinity));
      g.fx.burst('soul', x, y - 8, 24);
      sfx.spirits('hero');
    } else if (p.cursed('restless') && Math.random() < 1 / CURSE.restlessEvery) g.riseAgain(regular.kind, x, y);
  }

  /** Orbs gather over the bodies, then fly at the hero. */
  private speak(dt: number): void {
    const { g } = this, p = g.player;
    this.words = this.words.filter((w) => {
      w.t -= dt;
      if (Math.random() < dt * 40) g.fx.burst('violet', w.x, w.y, 1);
      if (w.t > 0) return true;
      const a = Math.atan2(p.cy - w.y, p.x - w.x);
      g.shots.add({ x: w.x, y: w.y, vx: Math.cos(a) * CURSE.wordSpeed, vy: Math.sin(a) * CURSE.wordSpeed, fromPlayer: false, by: w.by, damage: CURSE.wordDamage, pierce: false, knockback: 0 });
      sfx.orb();
      return false;
    });
  }

  /** Bottled Abyss: everybody around slides towards the middle. Nothing moves a boss. */
  private spin(dt: number): void {
    const { g } = this;
    this.whirls = this.whirls.filter((w) => (w.t -= dt) > 0);
    for (const w of this.whirls) for (const e of g.enemies) {
      const dx = w.x - e.x, dy = w.y - e.cy, d = Math.hypot(dx, dy);
      if (e !== g.boss && !e.dead && e.vulnerable && d < WITCH.abyssReach && d > 5) e.step((dx / d) * WITCH.abyssPull * dt, (dy / d) * WITCH.abyssPull * dt);
    }
  }

  /** Borrowed Time: puts a hit off. False when nobody lends the hero any time. */
  borrow(damage: number, x: number, y: number, by: Culprit): boolean {
    if (!this.g.player.has('borrowed')) return false;
    this.debts.push({ damage, x, y, by, t: WITCH.borrowTime });
    return true;
  }

  private collect(dt: number): void {
    const due = this.debts.filter((d) => (d.t -= dt) <= 0);
    if (!due.length) return;
    this.debts = this.debts.filter((d) => d.t > 0);
    for (const { damage, x, y, by } of due) if (!this.g.player.dead) this.g.player.suffer(damage, x, y, by);
  }

  /** The hero has lost health or armor. */
  wounded(lost: number, x: number, y: number, by: Culprit): void {
    const { g } = this, p = g.player;
    this.wounds += lost;
    this.scratched = true;
    if (p.has('venom')) {
      const [e] = g.enemies.filter((o) => o.kind === by && !o.dead && o.vulnerable).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      e?.drain(e === g.boss ? WITCH.venomBoss : e.hp * WITCH.venomShare, '#8fd86a', 'ichor');
    }
    if (p.has('straw') && !p.dead && !g.room.cleared) {
      this.straw?.destroy();
      this.straw = new StrawMan(g, p.x, p.y, WITCH.strawTime);
    }
    if (p.cursed('purse') && p.coins) {
      const coins = Math.min(p.coins, CURSE.purseCoins);
      p.coins -= coins;
      g.fx.gain(p.x, p.y - 28, -coins, 'coin', '#e8655a');
    }
    if (p.cursed('scatter')) {
      const charged = p.spells.flatMap((id, i) => (id && p.spellCharge[i] > 0 ? [i] : []));
      if (charged.length) { p.spellCharge[charged[Math.floor(Math.random() * charged.length)]]--; g.fx.burst('violet', p.x, p.cy - 8, 8); }
    }
  }

  /** How fast time goes for this enemy: slower near a grave light, faster for the last one in the room. */
  pace(e: Foe): number {
    const { g, lights } = this, alone = g.player.cursed('laststand') && g.lastOne && e !== g.boss;
    if (alone && Math.random() < 0.15) g.fx.burst('ember', e.x, e.y - 4, 1);
    return (alone ? CURSE.lastPace : 1) * (lights.some((l) => Math.hypot(l.x - e.x, l.y - e.y) < CLERIC.lightReach) ? CLERIC.lightSlow : 1);
  }

  light(L: Lighting, time: number): void {
    for (const { x, y } of this.lights) L.add(x, y - 5, 'torch', 0.62 + Math.sin(time * 8 + x) * 0.05);
    for (const { x, y } of this.words) L.add(x, y, 'small', 0.8);
    for (const { x, y } of this.thralls) L.add(x, y - 8, 'small', 0.6);
    if (this.straw) L.add(this.straw.x, this.straw.cy, 'small', 0.8);
  }

  draw(gfx: Phaser.GameObjects.Graphics, time: number): void {
    const { g } = this, p = g.player;
    for (const w of this.whirls) {
      const q = Math.min(1, w.t * 3, (WITCH.abyssTime - w.t) * 5);
      gfx.fillStyle(0x120a1e, 0.75 * q).fillEllipse(w.x, w.y + 4, 26 * q, 16 * q);
      for (let i = 0; i < 4; i++) {
        const r = (WITCH.abyssReach * 0.55 * (1 - ((time * 0.9 + i / 4) % 1)) + 6) * q, a = time * 7 + i * 1.6;
        gfx.lineStyle(1.5, i % 2 ? 0xc79bf0 : 0x7a49ad, 0.75 * q).beginPath().arc(w.x, w.y + 4, r, a, a + 2.1).strokePath();
      }
    }
    if (p.dead) return;
    if (this.serene) gfx.lineStyle(1, 0xffe9a3, 0.45 + Math.sin(time * 4) * 0.2).strokeEllipse(p.x, p.cy, 26, 28);
    if (this.hour) gfx.lineStyle(1.5, 0xd63442, 0.8).beginPath().arc(p.x, p.y - 1, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - this.since / WITCH.hourTime)).strokePath();
    const { due } = this;
    if (due !== null) gfx.lineStyle(2.5, 0x07050b, 0.9).strokeCircle(p.x, p.y - 34, 5).lineStyle(1.5, 0xff6a5a, 1).beginPath().arc(p.x, p.y - 34, 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * due).strokePath();
  }
}

