import Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { sfx } from '../core/sfx';
import { ATTACKS, BOSS_INTRO, BOSS_PAUSE, SHELL, type BossAttack } from '../data/bosses';
import type { GameScene } from '../scenes/GameScene';
import { FLOOR, TILE } from '../world/grid';
import { Boss } from './Boss';
import { flash } from './Fx';
import { METAL } from './Hazards';
import type { Lighting } from './Lighting';

/** His drawings; the first four are steps. */
const POSE = { crouch: 4, flight: 5, slam: 6, heave: 7, reach: 8, pull: 9, spread: 10, clap: 11, strike: 12, kneel: 13, bare: 14, remains: 15 };
/** For each attack: the drawing of the wind-up, of the blow, and the one after it. */
const ACTS: Partial<Record<BossAttack | 'call', readonly [number, number, number]>> = {
  swing: [POSE.crouch, POSE.slam, POSE.heave], leap: [POSE.crouch, POSE.slam, POSE.heave], pour: [POSE.reach, POSE.pull, POSE.pull], mould: [POSE.spread, POSE.clap, POSE.clap], call: [POSE.strike, POSE.strike, 0],
};
const LEAP = ATTACKS.leap, POUR = ATTACKS.pour;
/** Height of the leap, half of a trough and the colour of its water. */
const HIGH = 52, TROUGH = { hw: 32, hh: 8 }, WATER = 0x7fc8ff;
/** The surface of the water in a trough: how far it lies above the floor and how far it reaches from the middle. Glints on it, and seconds between two wisps of mist. */
const SURFACE = { up: 16.5, half: 25, high: 2.6 }, GLINTS = 7, MIST: [number, number] = [0.9, 2.2];
/** Jets of steam when he falls into the water, and half of the foot of a jet and of a wisp of mist: all of them rise from the water, not from the wood. */
const JETS = 9, FOOT = { jet: 11, wisp: 9 }, WISP = { time: 2.4, climb: 1.5, alpha: 0.4 };
/** Pictures in the strip of a trough. */
const FULL = 0, BOILS = 1, DRY = 2;
/** Dead remains stay at least this far from the stairs. */
const ASIDE = 52;

interface Trough { x: number; y: number; image: Phaser.GameObjects.Image; /** Cold light around it. */ halo: Phaser.GameObjects.Image; /** Seconds until the next wisp of mist. */ mist: number; /** Seconds until there is water in it again. */ dry: number }

/**
 * The Bellfounder, who has melted into his own bell. His shell takes a part of every blow until he leaps into cold water:
 * then he kneels, and for a while the cracked shell lets through more than there was.
 */
export class Founder extends Boss {
  /** Where the leap ends, and the trough that waits there. */
  private aim: { x: number; y: number; trough: Trough | null } = { x: 0, y: 0, trough: null };
  private from = { x: 0, y: 0 };
  private kneels = 0;
  private cracked = 0;
  private troughs: Trough[];
  private glints: Phaser.GameObjects.Graphics;
  private wisps: { image: Phaser.GameObjects.Image; t: number; y: number; size: number }[] = [];
  private clock = 0;

  constructor(g: GameScene, x: number, y: number) {
    super(g, 'founder', x, y);
    this.troughs = g.props.imagesOf('trough').map((image) => ({
      x: image.x, y: image.y - TILE / 2, image, dry: 0, mist: Math.random() * MIST[1],
      halo: g.own(g.add.image(image.x, image.y - 8, 'glow').setTint(0x3f9fe0).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(132, 74).setDepth(4.9)),
    }));
    this.glints = g.own(g.add.graphics().setDepth((this.troughs[0]?.image.depth ?? 0) + 0.2));
    this.shadow.setScale(3, 2.1);
  }

  get fireproof(): boolean { return true; }
  protected get weakness(): number { return this.kneels > 0 || this.cracked > 0 || this.state === 'stun' ? SHELL.open : SHELL.armor; }
  /** In the air: from 0 to 1 and back. */
  private get up(): number { return this.leaping ? Math.sin(Math.PI * Phaser.Math.Clamp(1 - this.t / LEAP.time, 0, 1)) : 0; }
  private get leaping(): boolean { return this.state === 'strike' && this.attack === 'leap'; }
  get afloat(): boolean { return this.leaping; }

  protected get pause(): number { return Math.max(0.1, super.pause - BOSS_PAUSE.founder); }

  /** Without his shell he does not leap, and metal that still flows is not poured again. */
  protected options(dist: number): BossAttack[] {
    const all: BossAttack[] = dist < 54 ? ['swing', 'swing', 'leap', 'mould'] : ['pour', 'pour', 'leap', 'leap', 'mould'];
    return all.filter((a) => (a !== 'pour' || !this.g.foundry.flowing) && (a !== 'leap' || this.cracked <= 0));
  }

  /** In the air and in the water nothing moves him. */
  step(dx: number, dy: number): boolean { return this.leaping || this.kneels > 0 ? false : super.step(dx, dy); }

  protected begin(attack: BossAttack | 'call', windup: number): void {
    super.begin(attack, windup);
    if (attack === 'leap') this.aim = this.target();
  }

  protected cry(attack: BossAttack | 'call'): void {
    if (attack === 'call') sfx.foundercall(); else sfx.warn();
  }

  /** He leaps at the hero, but water next to them pulls him in: whoever stands by a full trough is as good as in it. */
  private target(): Founder['aim'] {
    const p = this.prey, away = (t: Trough) => Math.max(Math.abs(p.x - t.x) - TROUGH.hw, Math.abs(p.y - 3 - t.y) - TROUGH.hh);
    const [trough] = this.troughs.filter((t) => t.dry <= 0 && away(t) < LEAP.dip).sort((a, b) => away(a) - away(b));
    return trough ? { x: trough.x, y: trough.y + TROUGH.hh + 0.5, trough } : { x: p.x, y: p.y, trough: null };
  }

  protected think(dt: number, dist: number): void {
    if (this.kneels > 0) {
      this.kneels -= dt;
      this.t = Math.max(this.t, 0.05);
      if (Math.random() < dt * 12) this.g.fx.burst('dust', this.x + Math.random() * 40 - 20, this.y - 14, 1);
      if (this.kneels <= 0) this.breakShell();
      return;
    }
    if (this.cracked > 0) {
      this.cracked -= dt;
      if (Math.random() < dt * 7) this.g.fx.burst('metal', this.x + Math.random() * 20 - 10, this.cy, 1);
      if (this.cracked <= 0) { sfx.castheat(); this.g.fx.burst('metal', this.x, this.cy, 30); this.g.fx.nova(this.x, this.cy, 34, METAL); }
    }
    if (this.leaping) {
      const q = Phaser.Math.Clamp(1 - this.t / LEAP.time, 0, 1);
      this.x = this.from.x + (this.aim.x - this.from.x) * q;
      this.y = this.from.y + (this.aim.y - this.from.y) * q;
      if (this.t <= 0) this.land();
      return;
    }
    // In a rage a second leap follows the first, as long as he stands on dry ground
    if (this.state === 'recover' && this.attack === 'leap' && this.chain > 0 && this.t <= LEAP.recover * 0.45) { this.chain--; return this.begin('leap', LEAP.windup * 0.8); }
    // and a second mould the first one, for whoever has just walked out of it
    if (this.state === 'recover' && this.attack === 'mould' && this.chain > 0 && this.t <= 0) { this.chain--; return this.begin('mould', ATTACKS.mould.windup * 0.8); }
    super.think(dt, dist);
  }

  protected track(): void {
    super.track();
    if (this.attack === 'leap' && this.t > LEAP.windup * 0.35) this.aim = this.target();
  }

  protected release(): void {
    const p = this.prey, { foundry, hazards, fx } = this.g;
    switch (this.attack) {
      case 'leap':
        this.from = { x: this.x, y: this.y };
        this.faceLeft = this.aim.x < this.x;
        sfx.founderleap();
        fx.burst('dust', this.x, this.y, 20);
        return this.enter('strike', LEAP.time);
      case 'pour': {
        const last = FLOOR.c1 - 1, c = Phaser.Math.Clamp(Math.round(p.x / TILE) - 1, FLOOR.c0, last), lanes = [c];
        // It comes down in one more place too, on the side with more room, and in a rage in the two places beside the hero
        const side = c > (FLOOR.c0 + last) / 2 ? -1 : 1, more = this.raging ? [side, -side, side * 2] : [side];
        lanes.push(...more.map((at) => c + at * POUR.apart).filter((lane) => lane >= FLOOR.c0 && lane <= last).slice(0, this.raging ? 2 : 1));
        sfx.pour();
        lanes.forEach((lane, i) => foundry.pour(this.kind, lane, { warn: POUR.fall, hot: POUR.hot, crust: POUR.crust, damage: POUR.damage }, i && this.raging ? () => this.leaveSlag((lane + 1) * TILE) : undefined));
        return this.enter('recover', POUR.recover);
      }
      case 'mould':
        // Whoever still sits in the first one is not cast twice
        if (!hazards.holds) hazards.mould(this.kind, p.x, p.y);
        fx.burst('spark', this.x, this.cy, 12);
        return this.enter('recover', this.chain > 0 ? ATTACKS.mould.again : ATTACKS.mould.recover);
      case 'call':
        fx.nova(this.x, this.cy, 90, 0xffd08a);
        fx.burst('bronze', this.x, this.cy, 16);
        break;
      case 'swing':
        sfx.founderslam();
        fx.burst('stone', this.x + Math.cos(this.dir) * 30, this.y + Math.sin(this.dir) * 20, 10);
    }
    super.release();
  }

  /** Slag that has not run away in time gets up and does. */
  private leaveSlag(x: number): void {
    if (this.dead || this.g.enemies.length > 3) return;
    this.g.rise('apprentice', x, 128);
  }

  private land(): void {
    const { hazards, fx, props } = this.g, p = this.prey, { trough } = this.aim;
    sfx.founderslam();
    this.g.shake('slam');
    if (Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) < LEAP.radius - p.slack) p.hurt(LEAP.damage, this.x, this.y, this.kind);
    if (trough) return this.dip(trough);
    fx.burst('stone', this.x, this.y, 24);
    props.blast(this.x, this.y - 3, 20);
    const { quake } = LEAP, dir = Math.atan2(p.y - this.y, p.x - this.x);
    for (const turn of this.raging ? [-quake.apart, 0, quake.apart] : [0]) hazards.quake(this.kind, this.x, this.y - 3, dir + turn, { ...quake, halfArc: this.raging ? quake.rageArc : quake.halfArc });
    const from = { x: this.x, y: this.cy }, count = this.raging ? LEAP.rageCount : LEAP.count, turn = Math.random() * 6.28;
    for (let i = 0; i < count; i++) {
      const a = turn + (i / (count - 1)) * 6.28, far = LEAP.near + Math.random() * (LEAP.far - LEAP.near), [x, y] = i ? [this.x + Math.cos(a) * far, this.y + Math.sin(a) * far * 0.8] : [p.x, p.y - 3];
      if (!this.g.grid.solidAt(x, y)) hazards.zone(this.kind, x, y, LEAP.drops, METAL, { from });
    }
    this.enter('recover', LEAP.recover);
  }

  /** Red-hot bronze does not like cold water. */
  private dip(trough: Trough): void {
    this.chain = 0;
    trough.dry = SHELL.refill;
    trough.image.setFrame(`f${BOILS}`);
    this.kneels = SHELL.kneel;
    this.enter('stun', SHELL.kneel);
    sfx.quench();
    this.g.fx.burst('water', this.x, this.y - 14, 30);
    // The water boils away: jets from one end of the trough to the other
    for (let i = 0; i < JETS; i++) this.g.time.delayedCall(i * 120, () => {
      if (this.dead) return;
      const scale = 0.7 + Math.random() * 0.5, { x, y } = this.water(trough, ((i * 4) % JETS) / (JETS - 1), FOOT.jet * scale);
      this.g.fx.play('steam', x, y, 4, 0.95, { scale, originY: 1, flip: i % 2 > 0, depth: 8990 });
    });
  }

  /** He gets up without a part of his shell, next to the trough. */
  private breakShell(): void {
    const { fx } = this.g;
    this.cracked = SHELL.cracked;
    sfx.armorcrack();
    fx.burst('bronze', this.x, this.cy, 34);
    this.moveTo(this.x, this.y + 14);
    const shards = this.g.own(this.g.add.image(this.x, this.y + 3, 'founder-armor').setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(5));
    this.g.tweens.add({ targets: shards, alpha: 0, delay: SHELL.cracked * 1000, duration: 800, onComplete: () => shards.destroy() });
    this.cooldown = 0.5;
    this.enter('move', 0);
  }

  update(dt: number): void {
    for (const t of this.troughs) {
      if (t.dry <= 0) continue;
      const before = t.dry;
      t.dry -= dt;
      if (t.dry <= 0) { t.image.setFrame(`f${FULL}`); this.g.fx.burst('water', t.x, t.y - 10, 12); }
      else if (before > SHELL.refill - SHELL.kneel && t.dry <= SHELL.refill - SHELL.kneel) t.image.setFrame(`f${DRY}`);
    }
    this.shimmer(dt);
    super.update(dt);
  }

  /** A place on the water; q: from the left end to the right one, foot: half of what has to stay inside the rim. */
  private water({ x, image }: Trough, q: number, foot: number): { x: number; y: number } {
    const { up, half, high } = SURFACE;
    return { x: x + (q * 2 - 1) * (half - foot), y: image.y - up + (Math.random() * 2 - 1) * high * 0.6 };
  }

  /** Mist that comes off the water and melts away; its foot stays on the surface. */
  private wisp(trough: Trough): void {
    const { x, y } = this.water(trough, Math.random(), FOOT.wisp), image = this.g.add.image(x, y, 'steam', Math.random() < 0.35 ? 'f2' : 'f3');
    this.wisps.push({ t: 0, y, size: 0.42 + Math.random() * 0.2, image: this.g.own(image.setOrigin(0.5, 1).setAlpha(0).setFlipX(Math.random() < 0.5).setDepth(trough.image.depth + 0.3)) });
  }

  /** Water that is ready for him moves, shines and gives off mist, so that everybody can see which trough is full. */
  private shimmer(dt: number): void {
    this.clock += dt;
    this.glints.clear();
    const { up, half, high } = SURFACE, glow = this.g.foundry.flowing;
    this.wisps = this.wisps.filter((w) => {
      const q = (w.t += dt) / WISP.time;
      if (q >= 1) { w.image.destroy(); return false; }
      w.image.setAlpha(WISP.alpha * Math.sin(Math.PI * q)).setScale(((0.5 + 0.5 * q) * w.size) / DENSITY).y = w.y - WISP.climb * q;
      return true;
    });
    this.troughs.forEach((t, n) => {
      const full = t.dry <= 0, { x, y } = { x: t.x, y: t.image.y - up };
      t.halo.setAlpha(Phaser.Math.Linear(t.halo.alpha, full ? 0.34 + 0.1 * Math.sin(this.clock * 2 + n * 2) : 0.04, Math.min(1, dt * 4)));
      if (!full) return;
      for (let i = 0; i < GLINTS; i++) {
        // Each glint drifts along its own line, fades in and out, and some of them catch the light of the metal
        const q = (this.clock * (0.16 + i * 0.017) + i * 0.37 + n * 0.2) % 1, line = ((i * 5) % GLINTS) / (GLINTS - 1), wide = half - 3 + line * 3, long = 3 + ((i * 3) % 4), at = (((i * 0.61 + this.clock * 0.02 * (i % 2 ? 1 : -1)) % 1) + 1) % 1;
        this.glints.fillStyle(glow && i % 3 === 0 ? 0xffb45a : i % 2 ? 0xd8f4ff : 0x7fd0f4, 0.85 * Math.sin(Math.PI * q)).fillRect(Math.round((x - wide + at * (wide * 2 - long)) * 2) / 2, Math.round((y - high + line * high * 2) * 2) / 2, long, 0.5);
      }
      t.mist -= dt;
      if (t.mist > 0) return;
      t.mist = MIST[0] + Math.random() * (MIST[1] - MIST[0]);
      this.wisp(t);
    });
  }

  /** A blow to the whole shell rings and does less than it should. */
  hurt(damage: number, angle: number, knockback: number, heavy: boolean, sly = false, critical = false): void {
    if (this.weakness < 1 && this.vulnerable) this.g.fx.burst('spark', this.x, this.cy, heavy ? 8 : 4);
    super.hurt(damage, angle, knockback, heavy, sly, critical);
  }

  protected die(angle: number): void {
    const { x, y, faceLeft } = this, off = Math.hypot(x - 240, y - 128), push = off < ASIDE ? ASIDE / (off || 1) : 1;
    super.die(angle);
    const at = off ? { x: 240 + (x - 240) * push, y: 128 + (y - 128) * push } : { x: 240 - ASIDE, y };
    this.g.own(this.g.add.image(Phaser.Math.Clamp(at.x, 60, 420), Phaser.Math.Clamp(at.y, 60, 214), 'founder', `f${POSE.remains}`).setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(4.8).setFlipX(faceLeft));
    for (const t of this.troughs) t.image.setFrame(`f${FULL}`);
  }

  private get pose(): number {
    if (this.kneels > 0) return POSE.kneel;
    if (this.leaping) return POSE.flight;
    if (this.cracked > 0) return POSE.bare;
    const act = ACTS[this.attack];
    if (act && this.state === 'windup') return act[0];
    if (act && this.state === 'recover' && this.t > 0.12) return act[this.t > ATTACKS.swing.recover * 0.55 ? 1 : 2];
    if (this.state === 'stun') return POSE.heave;
    return this.moving ? Math.floor(this.anim) % 4 : 0;
  }

  protected draw(dt: number): void {
    const { x, y } = this, { up } = this, walks = this.moving && this.state === 'move';
    this.anim += dt * (walks ? 6.4 : 2);
    if (this.barHp > this.hp) this.barHp = Math.max(this.hp, this.barHp - dt * this.maxHp * 0.22);
    const shake = this.state === 'windup' ? Math.sin(this.t * 60) * 1.1 : 0, breath = walks ? 0 : Math.sin(this.anim) * 0.012;
    // His only drawing without the shell has no steps, so there he rolls from one foot to the other
    // and he strikes with his whole body
    const side = this.faceLeft ? -1 : 1, lean = this.state === 'windup' ? -5 : this.state === 'recover' && this.t > ATTACKS.swing.recover * 0.5 ? 9 : walks ? Math.sin(this.anim * 1.4) * 2.4 : 0;
    const roll = this.cracked > 0 ? lean * side : this.state === 'stun' && this.kneels <= 0 ? Math.sin(this.t * 13) * 4 : 0;
    this.sprite.setFrame(`f${this.pose}`).setPosition(x + shake, y + 2 - up * HIGH - (this.kneels > 0 ? 6 : 0)).setDepth(up > 0 ? 8980 : y).setFlipX(this.faceLeft).setScale((1 - breath) / DENSITY, (1 + breath) / DENSITY).setAngle(roll);
    this.shadow.setPosition(x, y).setScale(3 * (1 - up * 0.45), 2.1 * (1 - up * 0.45));
    const pulse = this.state === 'windup' && this.t < 0.16;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : pulse ? 0xff6b5a : null);
    if (this.flashT <= 0 && !pulse) {
      if (this.afflicted) this.sprite.setTint(this.pallor);
      else if (this.raging && !this.kneels) this.sprite.setTint(Math.sin(this.g.time.now / 130) > 0 ? 0xffc8a8 : 0xffffff);
    }
    const shown = this.state === 'intro' ? Phaser.Math.Clamp(1.3 - this.t / BOSS_INTRO, 0, 1) : 1;
    this.sprite.setAlpha(shown);
    this.shadow.setAlpha(this.kneels > 0 ? 0 : shown);
    this.showEyes(this.frozenT > 0 ? 0 : shown);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.attack === 'leap' && (this.state === 'windup' || this.leaping)) {
      const { x, y, trough } = this.aim, color = trough ? WATER : 0xff4a3a, q = this.leaping ? 1 - this.t / LEAP.time : 0, w = LEAP.radius * 2, h = w / 1.2, cy = trough ? trough.y : y - 2;
      gfx.fillStyle(color, 0.13).fillEllipse(x, cy, w, h).lineStyle(1.5, color, 0.55 + 0.4 * q).strokeEllipse(x, cy, w, h);
      if (q > 0) gfx.fillStyle(color, 0.28).fillEllipse(x, cy, w * q, h * q);
      return;
    }
    if (this.state !== 'windup') return;
    if (this.attack === 'swing') return super.drawOverlay(gfx);
    const q = Math.max(0, this.t) / 0.8;
    gfx.lineStyle(2, METAL, 0.8 * (1 - q * 0.6)).strokeCircle(this.x, this.cy, 16 + q * 34);
  }

  light(L: Lighting): void {
    super.light(L);
    for (const t of this.troughs) { L.add(t.x - 14, t.y - 6, 'small', t.dry > 0 ? 0.4 : 0.85); L.add(t.x + 14, t.y - 6, 'small', t.dry > 0 ? 0.4 : 0.85); }
  }
}
