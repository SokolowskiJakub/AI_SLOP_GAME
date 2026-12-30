import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ART, canSell, type ArtifactId } from '../data/artifacts';
import type { Culprit } from '../data/culprits';
import type { SpellId } from '../data/spells';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { Dungeon } from '../world/dungeon';
import { FLOOR, TILE } from '../world/grid';
import { TameMimic } from './Allies';
import { Enemy } from './Enemy';
import type { Foe } from './Foe';
import type { Lighting } from './Lighting';

interface Fly { x: number; y: number; image: Phaser.GameObjects.Image }
interface Peel { x: number; y: number; image: Phaser.GameObjects.Image }
interface Board { e: Foe; age: number; image: Phaser.GameObjects.Image }
interface Ball { x: number; y: number; roll: number; image: Phaser.GameObjects.Image; chain: Phaser.GameObjects.Graphics; hits: Map<Foe, number> }
interface Hat { x: number; y: number; target: Foe | null; image: Phaser.GameObjects.Image }

/** How close the hero has to stand to dig, and how far from the counter a deal can be made. */
const DIG_REACH = 20, COUNTER = { x: 40, y: 46 };
const FLY_ORBIT = 17;

/**
 * Artifacts of the second shelf: whatever has to remember something, follows the hero or lies on the floor.
 * What only changes a number is in the player or in data/artifacts.ts.
 */
export class Trinkets {
  private fighting = false;
  /** Waves of this fight that have already been called, and how many of the first one have come. */
  private waves = 0; private arrivals = 0;
  /** Half hearts waiting in the Bottle. */
  bottled = 0;
  /** The floors on which the hero has used the Loyalty Card and the Regenerate Button. */
  private bargainOn = -1; private regeneratedOn = -1;
  /** The ghost has already repeated a spell in this fight. */
  private echoed = false;
  /** This fight has been paid for. */
  private premium = false;
  /** Hits taken from every kind of enemy. */
  private lessons: Partial<Record<Culprit, number>> = {};
  /** Seconds of running in this fight and before it, collected in the wheel of the hamster. */
  private wheel = 0;
  /** Seconds of running without a break, and the moment in which one blow of the spurs hurts everybody it reaches. */
  private runT = 0; private spurT = 0;
  private gloveT = 0; private fearT = 0; private lidT = 0; private peelT = 0; private hatT = 1;
  private flies: Fly[] = [];
  private peels: Peel[] = [];
  private boards: Board[] = [];
  /** Where the next wave comes out. */
  private omens: Phaser.GameObjects.Image[] = [];
  private ball: Ball | null = null;
  private mimic: TameMimic | null = null;
  private hat: Hat | null = null;
  private clock = 0;

  constructor(private g: GameScene) {}

  /** What has to be remembered from one room to the next. */
  save() {
    const { bottled, bargainOn, regeneratedOn, lessons, wheel } = this;
    return { bottled, bargainOn, regeneratedOn, lessons, wheel };
  }

  load(saved: ReturnType<Trinkets['save']>): void { Object.assign(this, saved); }

  // --- What the rest of the game asks about ----------------------------------

  /** How many times faster the hero runs because of what happens now. */
  get haste(): number {
    const p = this.g.player;
    return (p.has('coffee') && this.g.room.cleared ? 1 + ART.coffeeRun : 1) * (this.fearT > 0 ? 1 + ART.trousersRun : 1);
  }
  /** The runes on the glove still glow. */
  get glowing(): boolean { return this.gloveT > 0; }
  /** The hat is in the air and not on the head. */
  get hatAway(): boolean { return this.hat !== null; }
  /** The first purchase on this floor is still to be made. */
  get bargain(): boolean { return this.g.player.has('loyalty') && this.bargainOn !== this.g.floor; }
  /** The Regenerate Button works once on every floor. */
  get canRegenerate(): boolean { return this.g.player.has('regenerate') && this.regeneratedOn !== this.g.floor; }

  bought(): void { this.bargainOn = this.g.floor; }
  regenerated(): void { this.regeneratedOn = this.g.floor; }

  /** What is added to the damage of a hit on this enemy. */
  power(e: Foe): number {
    const p = this.g.player;
    return (this.premium ? ART.premiumPower : 0) + (p.has('retort') ? e.states * ART.retortStep : 0)
      + (p.has('trainingData') ? Math.min(ART.trainingMost, (this.lessons[e.kind] ?? 0) * ART.trainingStep) : 0);
  }

  /** Spurs: whether this blow has a run behind it. Everybody hit by the same swing feels it. */
  spurred(): boolean {
    if (this.spurT > 0) return true;
    if (this.runT < ART.spursTime || !this.g.player.has('spurs')) return false;
    this.runT = 0;
    this.spurT = 0.12;
    return true;
  }

  /** Pot Lid: whether it takes this blow. */
  covers(fromX: number, fromY: number): boolean {
    const p = this.g.player, dx = fromX - p.x, dy = fromY - p.cy;
    if (!p.has('potLid') || this.lidT > 0 || Math.hypot(dx, dy) < 4 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - p.aim)) < ART.lidAngle) return false;
    this.lidT = ART.lidEvery;
    sfx.potlid();
    this.g.fx.burst('spark', p.x + Math.sign(dx) * 6, p.cy, 14);
    return true;
  }

  // --- What happens in the game ----------------------------------------------

  /** The hero has walked into a room. */
  enter(x: number, y: number): void {
    this.sweep();
    this.fighting = this.echoed = false;
    this.waves = this.arrivals = 0;
    this.runT = 0;
    this.mimic?.join(x, y);
    if (this.ball) Object.assign(this.ball, { x, y });
    this.recall();
    this.lay();
  }

  /** Removes everything that lasts only as long as a fight. */
  private sweep(): void {
    for (const { image } of [...this.flies, ...this.peels, ...this.boards]) image.destroy();
    this.omens.forEach((o) => o.destroy());
    this.flies = [];
    this.peels = [];
    this.boards = [];
    this.omens = [];
  }

  /** The hat is back on the head at once. */
  private recall(): void {
    this.hat?.image.destroy();
    this.hat = null;
  }

  private begins(): void {
    const { g } = this, p = g.player;
    this.fighting = true;
    if (!p.has('premium')) return;
    this.premium = p.coins >= ART.premiumFee;
    if (!this.premium) { g.teach(T.hints.premium); return; }
    p.coins -= ART.premiumFee;
    g.fx.gain(p.x, p.y - 28, -ART.premiumFee, 'coin', '#e8a93c');
    sfx.coin();
  }

  fightEnds(): void {
    for (const { x, y } of this.flies) this.g.fx.burst('spark', x, y, 4);
    this.sweep();
    this.fighting = this.premium = false;
  }

  /** A wave has been called; the first one is the beginning of the fight. */
  waveCalled(): void {
    this.waves++;
    this.omens.forEach((o) => o.destroy());
    this.omens = [];
  }

  /** Crystal Ball: faint circles where the next wave will come out. */
  foresee(spots: { x: number; y: number }[]): void {
    const { g } = this;
    this.omens = spots.map(({ x, y }) => g.add.image(x, y - 1, 'rune').setDepth(9002).setTint(0x8fd8ff).setScale(0.8).setAlpha(0));
  }

  /** Somebody has just stepped out of a circle. */
  arrived(e: Enemy): void {
    const { g } = this, p = g.player;
    if (p.has('crystalBall')) e.daze(ART.ballDaze);
    if (!p.has('captcha') || this.waves !== 1 || this.arrivals++ % ART.captchaEvery) return;
    e.daze(ART.captchaTime);
    this.boards.push({ e, age: 0, image: g.add.image(e.x, e.y, 'captcha-board', 'f0').setOrigin(0.5, 1).setScale(scaleOf('captcha-board')).setDepth(9012) });
    sfx.captcha();
  }

  /** The hero has just begun a dodge. */
  dodged(): void {
    const { g } = this, p = g.player;
    if (!p.has('banana') || this.peelT > 0 || g.room.cleared || p.flying) return;
    this.peelT = ART.peelEvery;
    if (this.peels.length >= ART.peelsMost) this.peels.shift()!.image.destroy();
    this.peels.push({ x: p.x, y: p.y, image: g.add.image(p.x, p.y + 1, 'banana').setOrigin(0.5, 1).setScale(scaleOf('banana') * 0.75).setDepth(5.5) });
  }

  /** Ring of Echoes: with the staff a ghost repeats the first spell of every fight. There is no way to go back twice, so it waits for something else than Ctrl+Z. */
  echoes(id: SpellId): boolean {
    const p = this.g.player;
    if (this.echoed || id === 'undo' || p.weapon !== 'staff' || !p.has('echo')) return false;
    return this.echoed = true;
  }

  /** A spell has been cast. */
  spell(): void { if (this.g.player.has('runeGlove')) this.gloveT = ART.gloveTime; }

  /** The hero has lost health or armor. */
  wounded(by: Culprit): void {
    const p = this.g.player;
    if (p.has('trousers')) this.fearT = ART.trousersTime;
    if (!p.has('trainingData')) return;
    const known = this.lessons[by] ?? 0;
    this.lessons[by] = known + 1;
    if (known * ART.trainingStep < ART.trainingMost) this.g.fx.gain(p.x, p.y - 34, 1, 'trainingData', '#8fd8ff');
  }

  /** The hero, or somebody on their side, has killed an enemy. */
  killed(e: Foe): void {
    const { g } = this;
    if (!g.player.has('fireflies') || g.room.cleared || this.flies.length >= ART.firefliesMost || Math.random() >= ART.fireflyChance) return;
    this.flies.push({ x: e.x, y: e.cy, image: g.add.image(e.x, e.cy, 'firefly', 'f0').setScale(scaleOf('firefly')).setDepth(9011) });
  }

  /** Full health: the Bottle takes what it can hold. Gives back how much it took. */
  fill(halves: number): number {
    if (!this.g.player.has('bottle')) return 0;
    const taken = Math.min(halves, ART.bottleHolds - this.bottled);
    this.bottled += taken;
    if (taken) { sfx.pickup(); this.g.fx.gain(this.g.player.x, this.g.player.y - 28, taken, 'bottle', '#f0776a'); }
    return taken;
  }
  get thirsty(): boolean { return this.g.player.has('bottle') && this.bottled < ART.bottleHolds; }

  // --- Half a Treasure Map ---------------------------------------------------

  /** Chooses the room with the X; the spot in it is chosen when the hero walks in. */
  bury({ rooms }: Dungeon): void {
    const { g } = this;
    if (!g.player.has('treasureMap') || rooms.some((r) => r.treasure)) return;
    const fields = rooms.filter((r) => r.kind === 'fight' && r !== g.room && r.theme !== 'grimoire'), fresh = fields.filter((r) => !r.visited), from = fresh.length ? fresh : fields;
    if (from.length) g.luck('treasure', g.dungeon.seed).pick(from).treasure = { x: 0, y: 0, dug: false };
  }

  /** Draws the X, or the hole that is left of it. */
  private lay(): void {
    const { g } = this, { treasure } = g.room;
    if (!treasure) return;
    if (!treasure.x) {
      const luck = g.luck('treasure'), spots = Array.from({ length: 30 }, () => ({ x: luck.int(FLOOR.c0 + 2, FLOOR.c1 - 2) * TILE + 8, y: luck.int(FLOOR.r0 + 2, FLOOR.r1 - 2) * TILE + 8 }));
      Object.assign(treasure, spots.find((s) => g.canStand(s.x, s.y) && !g.grid.boxHits(s.x, s.y - 3, 9, 6)) ?? g.footingNear(240, 150));
    }
    this.mark();
  }
  private mark(): void {
    const { g } = this, { x, y, dug } = g.room.treasure!, key = dug ? 'dug-hole' : 'treasure-x';
    g.own(g.add.image(x, y, key).setScale(scaleOf(key)).setDepth(4));
  }

  /** What the key of using things does here. */
  get prompt(): { x: number; y: number; text: string } | null {
    const { g } = this, p = g.player, { treasure } = g.room;
    if (!g.room.cleared || !treasure || treasure.dug || Math.hypot(treasure.x - p.x, treasure.y - p.y) > DIG_REACH) return null;
    return { x: treasure.x, y: treasure.y + 8, text: T.dig };
  }

  dig(): void {
    const { g } = this, treasure = g.room.treasure!, { x, y } = treasure, luck = g.luck('treasure');
    treasure.dug = true;
    sfx.dig();
    g.fx.burst('dust', x, y, 30);
    g.fx.burst('stone', x, y, 16);
    this.mark();
    if (luck.chance(ART.treasureArtifact)) g.giveArtifact(x, y + 14);
    else g.dropRich(ART.treasureDraws, x, y, luck);
  }

  // --- Pawn Ticket -------------------------------------------------------------

  /** The newest things that the keeper of the shop would buy. */
  get pawnable(): ArtifactId[] {
    const p = this.g.player;
    return p.has('pawnTicket') ? [...p.artifacts].filter(canSell).reverse() : [];
  }

  /** Whether the hero stands at the counter; x and y: the keeper behind it. */
  atCounter(x: number, y: number): boolean {
    const p = this.g.player;
    return Math.abs(p.x - x) < COUNTER.x && p.y > y && p.y - y < COUNTER.y;
  }

  // --- Every frame ---------------------------------------------------------------

  update(dt: number): void {
    const { g } = this, p = g.player, fight = !g.room.cleared && g.enemies.some((e) => !e.asleep && !e.dead);
    this.clock += dt;
    if (p.dead) { this.recall(); return; }
    if (fight && !this.fighting) this.begins();
    this.gloveT -= dt;
    this.fearT -= dt;
    this.lidT -= dt;
    this.peelT -= dt;
    this.spurT -= dt;
    this.drink();
    this.run(dt, fight);
    this.shine(dt);
    this.slide();
    this.puzzle(dt);
    this.omens.forEach((o, i) => o.setAlpha(0.3 + Math.sin(this.clock * 4 + i) * 0.14).setAngle(this.clock * 20));
    this.drag(dt);
    if (p.has('tameMimic')) (this.mimic ??= new TameMimic(g, p.x, p.y)).update(dt);
    else if (this.mimic) { this.mimic.destroy(); this.mimic = null; }
    this.throwHat(dt);
  }

  /** The last heart: time to open the bottle. */
  private drink(): void {
    const { g, bottled } = this, p = g.player;
    if (!bottled || p.hp > ART.bottleAt || p.hp >= p.maxHp || !p.has('bottle')) return;
    this.bottled = 0;
    p.heal(bottled);
    sfx.bottleheart();
    g.fx.burst('blood', p.x, p.cy, 16);
    g.fx.nova(p.x, p.cy, 34, 0xf0776a);
    g.events.emit('hint', T.hints.bottle);
  }

  private run(dt: number, fight: boolean): void {
    const { g } = this, p = g.player;
    if (p.idle) { this.runT = 0; return; }
    this.runT += dt;
    if (p.has('spurs') && this.runT >= ART.spursTime && Math.random() < dt * 24) g.fx.burst('spark', p.x - 3 + Math.random() * 6, p.y, 1);
    if (!fight || !p.has('hamster') || (this.wheel += dt) < ART.hamsterRun) return;
    this.wheel = 0;
    p.chargeSpells();
    g.fx.burst('soul', p.x, p.cy, 14);
  }

  /** Fireflies circle the hero, and one of them flies into every shot that comes too close. */
  private shine(dt: number): void {
    const { g } = this, p = g.player;
    this.flies.forEach((f, i) => {
      const a = this.clock * 2.6 + (i / this.flies.length) * Math.PI * 2, k = Math.min(1, dt * 7);
      f.x += (p.x + Math.cos(a) * FLY_ORBIT - f.x) * k;
      f.y += (p.cy + Math.sin(a) * FLY_ORBIT * 0.7 - f.y) * k;
      f.image.setPosition(f.x, f.y + Math.sin(this.clock * 9 + i) * 1.5).setFrame(`f${Math.floor(this.clock * 14 + i) % 2}`).setFlipX(Math.sin(a) > 0);
    });
    for (const s of g.shots.list) {
      if (!this.flies.length) return;
      if (s.fromPlayer || s.dead || Math.hypot(s.x - p.x, s.y - p.cy) > ART.fireflyReach) continue;
      const f = this.flies.pop()!;
      f.image.destroy();
      s.dead = true;
      g.fx.zap(f.x, f.y, s.x, s.y);
      g.fx.burst('spark', s.x, s.y, 14);
      sfx.parry();
    }
  }

  /** Whoever steps on a peel falls over, and the peel is gone. */
  private slide(): void {
    const { g } = this;
    this.peels = this.peels.filter((peel) => {
      const e = g.enemies.find((o) => !o.dead && o.vulnerable && !o.afloat && !o.asleep && !o.frozen && Math.hypot(o.x - peel.x, o.y - peel.y) < o.radius + 5);
      if (!e) return true;
      e.daze(ART.peelStun, ART.peelBoss);
      sfx.slip();
      g.fx.burst('dust', peel.x, peel.y, 10);
      peel.image.destroy();
      return false;
    });
  }

  /** The board over the head of an enemy who has to prove something: one picture after another, and a tick at the end. */
  private puzzle(dt: number): void {
    this.boards = this.boards.filter((b) => {
      const { e, image } = b;
      b.age += dt;
      if (e.dead || b.age > ART.captchaTime || e.state !== 'stun') { image.destroy(); return false; }
      image.setPosition(e.x, e.y - e.body.top - 7 + Math.sin(b.age * 5)).setFrame(`f${Math.min(3, Math.floor((b.age / ART.captchaTime) * 4.4))}`);
      return true;
    });
  }

  /** Ball and Chain: the ball is dragged behind and hurts whoever it rolls over. */
  private drag(dt: number): void {
    const { g } = this, p = g.player;
    if (!p.has('ironBall')) {
      if (this.ball) { this.ball.image.destroy(); this.ball.chain.destroy(); this.ball = null; }
      return;
    }
    const b = this.ball ??= {
      x: p.x, y: p.y, roll: 0, hits: new Map(), chain: g.add.graphics().setDepth(5.8),
      image: g.add.image(p.x, p.y, 'iron-ball', 'f0').setScale(scaleOf('iron-ball')),
    };
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), pull = d - ART.chainLength, x0 = b.x, y0 = b.y;
    if (d > ART.chainLength * 4) Object.assign(b, { x: p.x, y: p.y });
    else if (pull > 0) {
      const at = { x: b.x, y: b.y - 3 };
      g.grid.move(at, (dx / d) * pull, (dy / d) * pull, 3, 2, true);
      Object.assign(b, { x: at.x, y: at.y + 3 });
    }
    const moved = Math.hypot(b.x - x0, b.y - y0);
    b.roll += (b.x < x0 ? -moved : moved) / 7;
    b.image.setPosition(b.x, b.y - 4).setDepth(b.y).setFrame(`f${((Math.floor(b.roll) % 4) + 4) % 4}`);
    b.chain.clear();
    for (let i = 1; i < 7; i++) {
      const q = i / 7, sag = Math.sin(q * Math.PI) * Math.max(0, -pull) * 0.25;
      b.chain.fillStyle(0x14101c, 1).fillCircle(p.x - dx * q, p.y - 2 - dy * q + sag, 1.7).fillStyle(0x7d8798, 1).fillCircle(p.x - dx * q, p.y - 2.3 - dy * q + sag, 1);
    }
    for (const [e, t] of b.hits) if (t <= dt) b.hits.delete(e); else b.hits.set(e, t - dt);
    if (moved < dt * 22) return;
    for (const e of g.enemiesNear(b.x, b.y - 4, 7)) {
      if (!e.vulnerable || b.hits.has(e)) continue;
      b.hits.set(e, ART.chainAgain);
      sfx.ironball();
      e.hurt(ART.chainDamage, Math.atan2(b.y - y0, b.x - x0), 90, false);
    }
  }

  /** Throwing Hat: leaves the head for the nearest enemy and comes back. */
  private throwHat(dt: number): void {
    const { g } = this, p = g.player, brim = p.y - 21;
    this.hatT -= dt;
    if (!this.hat) {
      if (!p.has('throwingHat') || this.hatT > 0 || g.room.cleared) return;
      const target = g.enemiesNear(p.x, p.cy, ART.hatRange).find((e) => e.vulnerable && !e.asleep);
      if (!target) return;
      this.hat = { x: p.x, y: brim, target, image: g.add.image(p.x, brim, 'throwingHat').setScale(scaleOf('throwingHat')).setDepth(9011) };
      sfx.hatspin();
    }
    const h = this.hat, { target } = h;
    if (target && (target.dead || !g.enemies.includes(target))) h.target = null;
    const to = h.target ? { x: h.target.x, y: h.target.cy } : { x: p.x, y: brim }, dx = to.x - h.x, dy = to.y - h.y, d = Math.hypot(dx, dy), step = ART.hatSpeed * dt;
    h.x += (dx / (d || 1)) * Math.min(d, step);
    h.y += (dy / (d || 1)) * Math.min(d, step);
    // It spins around its own axis, so it gets narrow and wide again
    h.image.setPosition(h.x, h.y).setScale(scaleOf('throwingHat') * Math.cos(this.clock * 26), scaleOf('throwingHat')).setAngle(Math.sin(this.clock * 11) * 14);
    if (d > step + (h.target ? h.target.radius : 2)) return;
    if (h.target) {
      h.target.hurt(ART.hatDamage, Math.atan2(dy, dx), 70, false);
      h.target = null;
    } else {
      this.recall();
      this.hatT = ART.hatEvery;
    }
  }

  light(L: Lighting): void {
    for (const { x, y } of this.flies) L.add(x, y, 'small', 0.8);
    for (const { x, y } of this.omens) L.add(x, y, 'small', 0.35);
    for (const { image } of this.boards) L.add(image.x, image.y - 6, 'small', 0.8);
    if (this.hat) L.add(this.hat.x, this.hat.y, 'small', 0.7);
    if (this.mimic) L.add(this.mimic.x, this.mimic.y - 6, 'small', 0.6);
    if (this.ball) L.add(this.ball.x, this.ball.y - 4, 'small', 0.4);
    const { treasure } = this.g.room;
    if (treasure && !treasure.dug) L.add(treasure.x, treasure.y, 'small', 0.9);
  }
}
