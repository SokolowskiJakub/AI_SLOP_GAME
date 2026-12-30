import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { CLERIC } from '../data/bargains';
import { ATTACKS, BOSS_CALLS, BOSS_INTRO, BOSS_PAUSE, BOSS_RAGE, BOSSES, type BossAttack, type BossId } from '../data/bosses';
import { SPELLS } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';
import { flash, READY } from './Fx';
import { Foe, type FoeBody } from './Foe';
import { BILE, METAL, RIFT } from './Hazards';
import * as signs from './signs';

const FLESH: Record<BossId, Pick<FoeBody, 'gore' | 'decal'>> = {
  ringer: { gore: 'bone', decal: 'scorch' },
  matron: { gore: 'ichor', decal: 'ichor' },
  sleeper: { gore: 'violet', decal: 'scorch' },
  founder: { gore: 'bronze', decal: 'scorch' },
};
/** How far the warning before a wave reaches; the wave itself crosses the whole arena. */
const WAVE_SIGN = 72;
/** The light of what each of them can do, and of what is left when they are gone. */
const POWER: Record<BossId, number> = { ringer: 0xb48cff, matron: BILE, sleeper: RIFT, founder: METAL };
/** Height of the drawings above the feet. */
const TOP: Record<BossId, number> = { ringer: 36, matron: 30, sleeper: 44, founder: 50 };

/** The boss of a floor. Each has its own set of attacks and goes into a rage below half health. */
export class Boss extends Foe {
  protected attack: BossAttack | 'call' = 'swing';
  protected calls = [...BOSS_CALLS];
  protected anim = 0;
  protected struck = false;
  /** Charges or strokes of the bell left in the series. */
  protected chain = 0;
  /** Clock of consecutive orbs and rifts during an attack. */
  protected beat = 0; protected shots = 0; protected spin = 0;
  private strafe = 1;
  /** Seconds of a spell that began before the boss did. */
  private dizzy = 0;

  constructor(g: GameScene, readonly kind: BossId, x: number, y: number) {
    const { hp, radius, xp, tall } = BOSSES[kind];
    super(g, kind, x, y, { hp, radius, xp, tall, top: TOP[kind], half: 7, weight: 0.05, ...FLESH[kind] });
    this.shadow.setScale(2.4, 1.9).setAlpha(0);
    this.sprite.setAlpha(0);
    this.enter('intro', BOSS_INTRO);
    this.cooldown = 0.5;
  }

  get vulnerable(): boolean { return !this.dead && this.state !== 'intro'; }
  get raging(): boolean { return this.hp < this.maxHp * BOSS_RAGE; }
  protected get weakness(): number { return this.state === 'stun' ? ATTACKS.charge.stunnedDamage : 1; }

  /** Frost holds a boss for less time than regular enemies. */
  freeze(time: number): void { if (this.state !== 'intro') super.freeze(time * SPELLS.frost.boss); }

  /** The bell of the altar only reaches a boss between attacks, and for a shorter time; a spell always does. What comes during the entrance waits for its end. */
  daze(_time: number, boss?: number): void {
    if (this.state === 'intro') this.dizzy = Math.max(this.dizzy, boss ?? 0);
    else if (boss !== undefined || this.state === 'move' || this.state === 'recover') super.daze(boss ?? CLERIC.bellBoss);
  }

  protected think(dt: number, dist: number): void {
    const p = this.prey;
    if (this.state !== 'strike' && this.state !== 'stun' && this.state !== 'intro') this.faceLeft = p.x < this.x;
    switch (this.state) {
      case 'intro':
        if (this.t > 0) break;
        this.enter('move', 0);
        sfx.roar();
        this.g.shake('thud');
        // Frost cast during the entrance waits for the boss, as it does for the next wave
        if (this.g.frostLeft > 0) this.freeze(this.g.frostLeft);
        if (this.dizzy > 0) this.daze(0, this.dizzy);
        break;
      case 'move':
        this.roam(dt, dist);
        if (this.cooldown <= 0) this.choose(dist);
        break;
      case 'windup':
        this.track();
        if (this.t <= 0) this.release();
        break;
      case 'strike':
        this.strike(dt);
        break;
      default:
        if (this.state === 'stun' && Math.random() < dt * 14) this.g.fx.burst('spark', this.x + Math.random() * 24 - 12, this.cy - 14, 1);
        if (this.t > 0) break;
        // Every wave is announced: the boss does nothing else between two strokes of the bell
        if (this.attack === 'toll' && this.chain > 0) { this.chain--; return this.begin('toll', ATTACKS.toll.windup); }
        this.cooldown = this.pause;
        this.enter('move', 0);
    }
  }

  /** Movement between attacks. */
  protected roam(dt: number, dist: number): void {
    const p = this.prey, { speed } = BOSSES[this.kind], fast = speed * (this.raging ? 1.2 : 1);
    if (this.kind !== 'sleeper') { if (dist > 26) this.chase(dt, fast); return; }
    // The Sleeper circles at a safe distance.
    const to = Math.atan2(p.y - this.y, p.x - this.x), turn = dist < 80 ? Math.PI - this.strafe * 0.6 : dist > 130 ? 0 : this.strafe * 1.5;
    if (this.walk(dt, to + turn, fast)) this.strafe *= -1;
  }

  /** Attacks that make sense at this distance; repeating a name raises its chance. */
  protected options(dist: number): BossAttack[] {
    return this.kind === 'ringer' ? (dist < 56 ? ['swing', 'swing', 'toll'] : ['toll', 'fan', 'fan'])
      : this.kind === 'matron' ? (dist < 44 ? ['swing', 'charge'] : ['charge', 'charge', 'spit'])
      : ['spiral', 'rift', 'rift', 'gaze'];
  }

  protected get pause(): number { return (this.raging ? BOSS_PAUSE.rage : BOSS_PAUSE.calm) + Math.random() * BOSS_PAUSE.more; }

  protected choose(dist: number): void {
    const left = this.hp / this.maxHp;
    if (this.calls.length && left < this.calls[0]) {
      this.calls.shift();
      return this.begin('call', 0.8);
    }
    const options = this.options(dist), fresh = options.filter((a) => a !== this.attack);
    const attack = Phaser.Utils.Array.GetRandom(fresh.length ? fresh : options);
    this.chain = (attack === 'charge' || attack === 'toll' || attack === 'leap' || attack === 'mould') && this.raging ? 1 : 0;
    this.begin(attack, ATTACKS[attack].windup * (this.raging ? 0.85 : 1));
  }

  protected begin(attack: BossAttack | 'call', windup: number): void {
    this.attack = attack;
    this.dir = this.angleToPlayer();
    this.enter('windup', windup);
    if (attack === 'gaze') return this.g.hazards.openEye(windup, this.raging ? 2 : 1);
    this.cry(attack);
  }

  /** What is heard at the beginning of an attack. */
  protected cry(attack: BossAttack | 'call'): void {
    if (attack === 'charge' || attack === 'call') sfx.roar(); else if (attack === 'toll') sfx.chime(); else sfx.warn();
  }

  /** The start of the wind-up still tracks the hero, the end does not, so it can be escaped. */
  protected track(): void {
    const windup = this.attack === 'call' ? 0.8 : ATTACKS[this.attack].windup;
    if (this.attack === 'fan' || this.t > windup * 0.45) this.dir = this.angleToPlayer();
  }

  protected release(): void {
    const p = this.prey, rage = this.raging;
    this.struck = false;
    this.beat = this.shots = 0;
    switch (this.attack) {
      case 'call':
        this.g.callHelpers(!this.calls.length);
        this.enter('recover', 0.6);
        break;
      case 'swing': {
        const c = ATTACKS.swing;
        this.kx += Math.cos(this.dir) * 150;
        this.ky += Math.sin(this.dir) * 150;
        this.g.fx.slash(this.x, this.cy, this.dir, false, c.range / 33, 'slash-wide');
        sfx.heavy('foes');
        const off = Math.abs(Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir)), d = Math.hypot(p.x - this.x, p.cy - this.cy);
        if (d < c.range - p.slack && (off < c.halfArc || d < this.radius + 4)) p.hurt(c.damage, this.x, this.y, this.kind);
        this.enter('recover', c.recover);
        break;
      }
      case 'toll': {
        const c = ATTACKS.toll;
        this.g.hazards.ring(this.kind, this.x, this.y - 3, c, 0.001);
        this.enter('recover', this.chain ? c.gap - c.windup : c.recover);
        break;
      }
      case 'fan': {
        const c = ATTACKS.fan;
        for (const angle of this.paths('fan')) this.orb(angle, c.speed, c.damage);
        sfx.orb();
        this.enter('recover', c.recover);
        break;
      }
      case 'spit': {
        const c = ATTACKS.spit, n = rage ? c.rageGlobs : c.globs, from = { x: this.x + (this.faceLeft ? -16 : 16), y: this.cy - 4 };
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.28, d = i ? 30 + Math.random() * 40 : 0;
          this.g.hazards.zone(this.kind, p.x + Math.cos(a) * d, p.y - 3 + Math.sin(a) * d * 0.8, c, BILE, { from });
        }
        this.g.fx.play('bile-spray', from.x, from.y, 2, 0.18, { flip: this.faceLeft, angle: -0.5, originX: 0, scale: 1.4 });
        this.g.fx.burst('ichor', from.x, from.y, 18);
        sfx.orb();
        this.enter('recover', c.recover);
        break;
      }
      case 'charge': this.enter('strike', ATTACKS.charge.time); sfx.heavy('foes'); break;
      case 'spiral': this.spin = this.dir; this.enter('strike', ATTACKS.spiral.time); break;
      case 'rift': this.enter('strike', 9); break;
      // The eye does most of the work, and the Sleeper stands open to attacks
      case 'gaze': this.enter('strike', ATTACKS.gaze.time); break;
    }
  }

  protected strike(dt: number): void {
    const p = this.prey, rage = this.raging;
    this.beat -= dt;
    if (this.attack === 'charge') {
      const c = ATTACKS.charge, wall = this.walk(dt, this.dir, c.speed);
      this.g.fx.burst('dust', this.x, this.y, 2);
      const ahead = { x: this.x + Math.cos(this.dir) * 14, y: this.y - 3 + Math.sin(this.dir) * 12 };
      // Barrels and jars break on the way; a rock crumbles but stops the charge.
      if (wall && this.g.props.smashAt(ahead.x, ahead.y, 8)) return;
      if (!this.struck && Math.hypot(p.x - this.x, p.cy - this.cy) < this.radius + 7 - p.slack) this.struck = p.hurt(c.damage, this.x, this.y, this.kind);
      if (wall) this.crash(ahead);
      else if (this.t <= 0) this.enter('recover', c.recover);
      return;
    }
    if (this.attack === 'spiral') {
      const c = ATTACKS.spiral, arms = rage ? c.rageArms : c.arms;
      if (this.beat <= 0) {
        this.beat = c.every;
        this.spin += c.turn;
        for (let i = 0; i < arms; i++) this.orb(this.spin + (i * Math.PI * 2) / arms, c.speed, c.damage);
        if (this.shots++ % 3 === 0) sfx.orb();
      }
      if (this.t <= 0) this.finishSpell(c.recover);
      return;
    }
    if (this.attack === 'gaze') {
      const c = ATTACKS.gaze;
      if (this.beat <= 0) {
        this.beat = c.every;
        if (this.shots++) { this.orb(this.angleToPlayer(), c.speed, 1); sfx.orb(); }
      }
      if (this.t <= 0) this.finishSpell(c.recover);
      return;
    }
    const c = ATTACKS.rift;
    if (this.beat <= 0) {
      this.beat = c.every;
      this.g.hazards.zone(this.kind, p.x, p.y - 3, c, RIFT, { crack: true });
      sfx.warn();
      if (++this.shots >= (rage ? c.rageCount : c.count)) this.finishSpell(c.recover);
    }
  }

  private crash(at: { x: number; y: number }): void {
    this.kx = -Math.cos(this.dir) * 900;
    this.ky = -Math.sin(this.dir) * 900;
    this.kx *= this.body.weight; this.ky *= this.body.weight;
    this.g.props.blast(at.x, at.y, 14, true);
    this.g.fx.burst('stone', at.x, at.y, 20);
    this.g.shake('slam');
    sfx.slam();
    if (this.chain-- > 0) return this.begin('charge', 0.5);
    this.enter('stun', ATTACKS.charge.stun);
  }

  /** After a spell the Sleeper usually vanishes and appears somewhere else. */
  private finishSpell(recover: number): void {
    this.enter('recover', recover);
    if (this.kind !== 'sleeper' || Math.random() < 0.3) return;
    const p = this.prey;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, d = 85 + Math.random() * 60, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (this.g.grid.boxHits(x, y - 3, 12, 8) || !this.g.reachable(x, y)) continue;
      this.g.fx.burst('violet', this.x, this.cy, 26);
      this.x = x;
      this.y = y;
      this.g.fx.burst('violet', x, y - this.body.tall, 26);
      this.g.fx.nova(x, y - this.body.tall, 40, 0x7a49ad);
      sfx.blink('foes');
      return;
    }
  }

  /** Directions in which orbs are about to fly. */
  private paths(attack: 'fan' | 'spiral'): number[] {
    const { fan, spiral } = ATTACKS, count = attack === 'fan' ? (this.raging ? fan.rageOrbs : fan.orbs) : this.raging ? spiral.rageArms : spiral.arms;
    return Array.from({ length: count }, (_, i) => this.dir + (attack === 'fan' ? (i / (count - 1) - 0.5) * fan.spread : (i * Math.PI * 2) / count));
  }

  private orb(angle: number, speed: number, damage: number): void {
    this.g.shots.add({
      x: this.x + Math.cos(angle) * 12, y: this.cy + Math.sin(angle) * 12, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      fromPlayer: false, by: this.kind, damage, pierce: false, knockback: 0,
    });
  }

  protected die(angle: number): void {
    const { x, cy } = this;
    super.die(angle);
    for (const kind of [this.body.gore, 'ember', 'soul', 'spark'] as const) this.g.fx.burst(kind, x, cy, 40);
    this.g.fx.demise(x, cy, POWER[this.kind]);
    this.g.freeze(0.28);
    this.g.shake('collapse');
    if (this.kind === 'founder') sfx.founderdie(); else sfx.bossdown();
    this.g.onBossDead();
  }

  protected draw(dt: number): void {
    const { x, y } = this, still = this.state === 'windup' || this.state === 'intro';
    this.anim += dt * (this.state === 'strike' && this.attack === 'charge' ? 20 : this.moving ? 7 : 2.4);
    if (this.barHp > this.hp) this.barHp = Math.max(this.hp, this.barHp - dt * this.maxHp * 0.22);
    const size = scaleOf(this.kind), floats = this.kind === 'sleeper';
    // Breathing and steps are a slight stretch; before a hit the figure crouches.
    const crouch = still && this.state === 'windup' ? 0.07 : 0, squash = Math.sin(this.anim) * (this.moving ? 0.045 : 0.02) - crouch;
    const hop = floats ? 5 + Math.sin(this.anim * 0.8) * 2.5 : this.moving ? Math.abs(Math.sin(this.anim)) * 1.6 : 0;
    const shake = this.state === 'windup' ? Math.sin(this.t * 60) * 1.1 : 0;
    // Poses: standing, wind-up, attack, stunned
    const pose = this.state === 'windup' ? 1 : this.state === 'stun' ? 3 : this.state === 'strike' || (this.state === 'recover' && this.t > 0.25) ? 2 : 0;
    this.sprite.setFrame(`f${pose}`).setPosition(x + shake, y + 2 - hop).setDepth(y).setFlipX(this.faceLeft).setScale(size * (1 - squash), size * (1 + squash))
      .setAngle(this.state === 'stun' ? Math.sin(this.t * 13) * 5 : this.moving && !floats ? Math.sin(this.anim) * 1.6 : 0);
    this.shadow.setPosition(x, y);
    const pulse = this.state === 'windup' && this.t < 0.16;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : pulse ? READY : null);
    if (this.flashT <= 0 && !pulse) {
      if (this.afflicted) this.sprite.setTint(this.pallor);
      else if (this.raging) this.sprite.setTint(Math.sin(this.g.time.now / 130) > 0 ? 0xffc0b0 : 0xffffff);
    }
    const shown = this.state === 'intro' ? Phaser.Math.Clamp(1.3 - this.t / BOSS_INTRO, 0, 1) : 1;
    this.sprite.setAlpha(shown);
    this.shadow.setAlpha(shown);
    this.showEyes(this.frozenT > 0 ? 0 : shown);
  }

  /** Every kind of attack has a warning of its own: a slice, a strip, dashes for orbs and rings for a wave. */
  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.state !== 'windup') return;
    const { attack } = this, ready = attack === 'call' ? 0 : 1 - Math.max(0, this.t) / ATTACKS[attack].windup;
    if (attack === 'swing') this.cone(gfx, ATTACKS.swing.range, ATTACKS.swing.halfArc, ready);
    else if (attack === 'charge') this.lane(gfx, 190, 12, ready);
    else if (attack === 'toll') this.wave(gfx, WAVE_SIGN, ready);
    else if (attack === 'fan' || attack === 'spiral') signs.shots(gfx, this.x, this.cy, this.paths(attack), 24, 78, ready, this.g.clock);
    else signs.gather(gfx, this.x, this.cy, 48, 1 - Math.max(0, this.t) / 0.8, POWER[this.kind], 14);
  }
}
