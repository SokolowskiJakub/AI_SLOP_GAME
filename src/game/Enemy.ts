import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ENEMIES, HP_PER_DEPTH, VISION, type EnemyKind } from '../data/balance';
import { HP_PER_FLOOR } from '../data/floors';
import type { GameScene } from '../scenes/GameScene';
import { flash } from './Fx';
import { Foe, type FoeBody, type FoeState } from './Foe';
import { BILE } from './Hazards';

interface Look extends Pick<FoeBody, 'gore' | 'decal' | 'half' | 'weight' | 'top'> {
  /** Steps per second and width of the shadow. */
  rate: number;
  shadow: number;
}

const LOOK: Record<EnemyKind, Look> = {
  skeleton: { gore: 'bone', decal: 'bone', half: 4, weight: 1, top: 21, rate: 7, shadow: 1 },
  cultist: { gore: 'violet', decal: 'scorch', half: 4, weight: 1, top: 21, rate: 5, shadow: 1 },
  ghoul: { gore: 'ichor', decal: 'ichor', half: 6, weight: 0.35, top: 18, rate: 8, shadow: 1.5 },
  spitter: { gore: 'ichor', decal: 'ichor', half: 6, weight: 0.45, top: 23, rate: 5, shadow: 1.35 },
  knight: { gore: 'stone', decal: 'bone', half: 5, weight: 0.4, top: 23, rate: 6, shadow: 1.2 },
};

/** Poses in the drawings, in the order of the sheet; the last one is a stagger, a stun or a swollen belly. */
const POSE = { stand: 0, stepA: 1, stepB: 2, windup: 3, strike: 4, special: 5 };
const WALK = [POSE.stepA, POSE.stand, POSE.stepB, POSE.stand];

/** Regular enemies. */
export class Enemy extends Foe {
  private strafe = Math.random() < 0.5 ? 1 : -1;
  private strafeT = 0;
  private anim = Math.random() * 4;
  private struck = false;
  /** Thrown off balance by a hit. */
  private staggered = false;
  /** Health from before the latest hits; the bar catches up with a delay and shows how hard the hit was. */
  private barHp: number;
  private alert: Phaser.GameObjects.Image;

  constructor(g: GameScene, readonly kind: EnemyKind, x: number, y: number) {
    const { hp, radius, xp } = ENEMIES[kind], { shadow, rate: _, ...look } = LOOK[kind];
    super(g, kind, x, y, { hp: hp * (1 + HP_PER_DEPTH * Math.max(0, g.room.depth - 1) + HP_PER_FLOOR * g.floor), radius, xp, tall: 7, ...look });
    this.barHp = this.hp;
    this.cooldown = 0.5 + Math.random() * 0.8;
    this.shadow.setScale(shadow, 1);
    this.alert = g.add.image(x, y, 'alert').setDepth(9100).setVisible(false);
  }

  protected get weakness(): number { return this.kind === 'ghoul' && this.state === 'stun' ? ENEMIES.ghoul.stunnedDamage : 1; }

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.staggered = false;
    this.alert.setVisible(state === 'windup');
  }

  protected think(dt: number, dist: number): void {
    if (this.kind === 'knight') this.faceLeft = Math.cos(this.dir) < 0;
    else if (this.state !== 'strike' && this.state !== 'stun' && !(this.state === 'windup' && this.kind === 'ghoul')) this.faceLeft = this.g.player.x < this.x;
    this[this.kind](dt, dist);
  }

  private beginWindup(t: number): boolean {
    if (!this.g.canAttack()) return false;
    this.dir = this.angleToPlayer();
    this.enter('windup', t);
    return true;
  }

  private skeleton(dt: number, dist: number): void { this.duel(dt, dist, ENEMIES.skeleton); }

  private knight(dt: number, dist: number): void {
    const c = ENEMIES.knight;
    // The shield follows the hero slowly, so it can be walked around.
    if (this.state === 'move') this.dir += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir), -c.turn * dt, c.turn * dt);
    this.duel(dt, dist, c);
  }

  /** Close combat: walks up, winds up and slashes. */
  private duel(dt: number, dist: number, c: typeof ENEMIES.skeleton | typeof ENEMIES.knight): void {
    const p = this.g.player;
    switch (this.state) {
      case 'move':
        if (dist > c.attackRange - 4) this.chase(dt, c.speed);
        if (dist < c.attackRange && this.cooldown <= 0 && this.beginWindup(c.windup)) sfx.warn();
        break;
      case 'windup':
        // The first half of the swing still tracks the player, the second does not.
        if (this.t > c.windup * 0.5) this.dir = this.angleToPlayer();
        if (this.t <= 0) {
          this.enter('strike', 0.12);
          const lunge = this.kind === 'knight' ? 240 : 120;
          this.kx += Math.cos(this.dir) * lunge;
          this.ky += Math.sin(this.dir) * lunge;
          this.g.fx.slash(this.x, this.cy, this.dir, false, c.strikeRange / 34.6);
          if (this.kind === 'knight') sfx.heavy('foes'); else sfx.swing('foes');
          const a = Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir);
          if (Math.hypot(p.x - this.x, p.cy - this.cy) < c.strikeRange && (Math.abs(a) < c.halfArc || dist < 8)) p.hurt(c.damage, this.x, this.y);
        }
        break;
      case 'strike':
        if (this.t <= 0) this.enter('recover', c.recover);
        break;
      default:
        if (this.t <= 0) { this.cooldown = 0.25; this.enter('move', 0); }
    }
  }

  private cultist(dt: number, dist: number): void {
    const c = ENEMIES.cultist;
    this.shoot(dt, dist, c, () => {
      this.g.shoot({
        x: this.x + Math.cos(this.dir) * 9, y: this.cy + Math.sin(this.dir) * 9,
        vx: Math.cos(this.dir) * c.orbSpeed, vy: Math.sin(this.dir) * c.orbSpeed,
        fromPlayer: false, damage: c.damage, pierce: false, knockback: 0,
      });
    });
  }

  private spitter(dt: number, dist: number): void {
    const c = ENEMIES.spitter, p = this.g.player;
    this.shoot(dt, dist, c, () => {
      this.g.hazards.zone(p.x + Math.random() * 16 - 8, p.y - 3 + Math.random() * 12 - 6, c.spit, BILE);
      this.g.fx.burst('ichor', this.x + (this.faceLeft ? -11 : 11), this.y - 14, 12);
    });
  }

  /** Fighting from a distance: circles around the hero and attacks when it can see them. */
  private shoot(dt: number, dist: number, c: typeof ENEMIES.cultist | typeof ENEMIES.spitter, fire: () => void): void {
    const p = this.g.player;
    switch (this.state) {
      case 'move': {
        const sees = this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 3, true);
        const to = Math.atan2(p.y - this.y, p.x - this.x);
        this.strafeT -= dt;
        if (this.strafeT <= 0) { this.strafeT = 0.8 + Math.random() * 1.2; if (Math.random() < 0.5) this.strafe *= -1; }
        if (!sees || dist > c.farDistance) this.chase(dt, c.speed);
        else if (dist < c.nearDistance) {
          if (this.walk(dt, to + Math.PI + this.strafe * 0.5, c.speed * 1.15)) this.strafe *= -1;
        } else if (this.walk(dt, to + this.strafe * 1.57, c.speed * 0.6)) this.strafe *= -1;
        if (sees && this.cooldown <= 0 && this.beginWindup(c.windup)) sfx.warn();
        break;
      }
      case 'windup':
        this.dir = this.angleToPlayer();
        if (this.t <= 0) {
          fire();
          sfx.orb();
          this.cooldown = c.cooldown * (0.85 + Math.random() * 0.4);
          this.enter('recover', c.recover);
        }
        break;
      default:
        if (this.t <= 0) this.enter('move', 0);
    }
  }

  private ghoul(dt: number, dist: number): void {
    const c = ENEMIES.ghoul, p = this.g.player;
    switch (this.state) {
      case 'move':
        this.chase(dt, c.speed);
        if (dist < c.chargeDistance && this.cooldown <= 0 && this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 6) && this.beginWindup(c.windup)) sfx.growl();
        break;
      case 'windup':
        if (this.t > c.windup * 0.4) { this.dir = Math.atan2(p.y - this.y, p.x - this.x); this.faceLeft = p.x < this.x; }
        if (this.t <= 0) { this.struck = false; this.enter('strike', c.chargeTime); sfx.heavy('foes'); }
        break;
      case 'strike': {
        let wall = this.walk(dt, this.dir, c.chargeSpeed);
        // Barrels and crates do not stop a charge, they just break.
        if (wall && this.g.props.smashAt(this.x + Math.cos(this.dir) * 10, this.y - 3 + Math.sin(this.dir) * 8, 5)) wall = false;
        this.g.fx.burst('dust', this.x, this.y, 1);
        if (!this.struck && Math.hypot(p.x - this.x, p.cy - this.cy) < this.radius + 7) this.struck = p.hurt(c.damage, this.x, this.y);
        if (wall) {
          this.enter('stun', c.stun);
          this.kx = -Math.cos(this.dir) * 90;
          this.ky = -Math.sin(this.dir) * 90;
          sfx.slam();
          this.g.shake(0.004, 140);
          this.g.fx.burst('dust', this.x, this.y - 4, 14);
        } else if (this.t <= 0) this.enter('recover', c.recover);
        break;
      }
      default:
        if (this.state === 'stun' && Math.random() < dt * 9) this.g.fx.burst('spark', this.x + Math.random() * 14 - 7, this.y - 17, 1);
        if (this.t <= 0) { this.cooldown = 0.9 + Math.random() * 0.8; this.enter('move', 0); }
    }
  }

  /** Any hit interrupts a cultist, a heavy one also a skeleton and a spitter. Nothing but a wall stops a ghoul. */
  protected flinch(heavy: boolean): void {
    if (this.kind === 'ghoul' || this.kind === 'knight' || (this.kind === 'spitter' && !heavy) || (this.kind === 'skeleton' && !heavy && this.state !== 'move')) return;
    this.cooldown = Math.max(this.cooldown, 0.35);
    this.enter('recover', heavy ? 0.5 : 0.18);
    this.staggered = true;
  }

  /** The knight's shield is up while it walks. */
  private get guarding(): boolean { return this.kind === 'knight' && this.state === 'move' && !this.frozen; }

  hurt(damage: number, angle: number, knockback: number, heavy: boolean, sly = false): void {
    const c = ENEMIES.knight;
    if (this.dead || sly || !this.guarding || Math.cos(angle - this.dir) > -Math.cos(c.guardArc)) return super.hurt(damage, angle, knockback, heavy);
    sfx.block('foes');
    this.g.fx.burst('spark', this.x + Math.cos(this.dir) * 8, this.cy + Math.sin(this.dir) * 6, heavy ? 24 : 12);
    if (heavy) this.enter('stun', c.broken);
    super.hurt(damage * (heavy ? 0.6 : c.guarded), angle, knockback * 0.4, heavy);
  }

  protected die(angle: number): void {
    if (this.kind === 'spitter') {
      const { x, y, faceLeft } = this;
      const corpse = this.g.add.image(x, y + 1, 'spitter', `f${POSE.special}`).setOrigin(0.5, 1).setScale(this.sprite.scaleX, this.sprite.scaleY).setFlipX(faceLeft).setDepth(y);
      this.g.hazards.zone(x, y - 3, ENEMIES.spitter.burst, BILE, corpse);
    }
    super.die(angle);
  }

  destroy(): void {
    super.destroy();
    this.alert.destroy();
  }

  private get pose(): number {
    switch (this.state) {
      case 'windup': return POSE.windup;
      case 'strike': return this.kind === 'ghoul' && Math.floor(this.anim) % 2 ? POSE.stepA : POSE.strike;
      case 'stun': return POSE.special;
      case 'recover': return this.staggered ? POSE.special : this.t > 0.2 ? POSE.strike : POSE.stand;
      default: return this.moving ? WALK[Math.floor(this.anim) % 4] : POSE.stand;
    }
  }

  protected draw(dt: number): void {
    const charging = this.state === 'strike' && this.kind === 'ghoul';
    this.anim += dt * (this.moving ? LOOK[this.kind].rate * (charging ? 1.6 : 1) : 2);
    const pulse = this.state === 'windup' && this.t < 0.16;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : pulse ? 0xff6b5a : null);
    if (this.flashT <= 0 && !pulse && this.afflicted) this.sprite.setTint(this.burnT > 0 ? 0xffb27a : 0xb4ff8c);
    const shake = this.state === 'windup' ? Math.sin(this.t * 70) * 0.8 : 0, size = scaleOf(this.kind);
    // Steps are a small hop, standing still is breathing
    const hop = this.moving ? Math.abs(Math.sin(this.anim * 1.57)) * 1.2 : 0, breath = this.moving ? 0 : Math.sin(this.anim * 1.6) * 0.02;
    this.sprite.setPosition(this.x + shake, this.y + 1 - hop).setFrame(`f${this.pose}`).setFlipX(this.faceLeft).setDepth(this.y).setScale(size, size * (1 + breath))
      .setAngle(this.staggered ? (this.faceLeft ? 6 : -6) : 0);
    this.shadow.setPosition(this.x, this.y);
    this.alert.setPosition(this.x, this.y - this.body.top - 5);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    const away = Math.hypot(this.g.player.x - this.x, this.g.player.y - this.y);
    const glow = this.attacking || this.g.player.has('eye') ? 1 : Phaser.Math.Clamp((VISION.eyes * this.g.player.mods.vision - away) / 40, 0, 1);
    this.showEyes(this.state === 'stun' || this.flashT > 0 ? 0 : glow);
    if (this.state === 'windup' && this.kind !== 'cultist' && this.kind !== 'spitter') {
      const c = ENEMIES[this.kind], q = 1 - Math.max(0, this.t) / c.windup;
      if ('chargeSpeed' in c) this.lane(gfx, c.chargeSpeed * c.chargeTime, 7, q);
      else this.cone(gfx, c.strikeRange, c.halfArc, q);
    }
    // The covered side of a knight
    if (this.guarding && away < this.g.player.visionRadius) {
      const { guardArc } = ENEMIES.knight;
      gfx.lineStyle(1.5, 0x9fb6c8, 0.55).beginPath().arc(this.x, this.cy, 13, this.dir - guardArc * 0.8, this.dir + guardArc * 0.8).strokePath();
    }
    this.drawBar(gfx, away);
  }

  /** Health bar: always after a hit, then for as long as the wounded enemy is within sight. */
  private drawBar(gfx: Phaser.GameObjects.Graphics, away: number): void {
    if (this.barT <= 0 && (this.hp >= this.maxHp || away > this.g.player.visionRadius * 0.8)) return;
    if (this.barT < 2.2) this.barHp += (Math.max(0, this.hp) - this.barHp) * 0.12;
    const w = Math.round(Phaser.Math.Clamp(8 + this.maxHp * 0.24, 14, 34)), h = 2.5;
    const x = Math.round(this.x - w / 2), y = Math.round(this.y - this.body.top - 4);
    const len = (hp: number) => Phaser.Math.Clamp(Math.round((w * hp * 2) / this.maxHp) / 2, 0.5, w);
    gfx.fillStyle(0x07050b, 0.95).fillRect(x - 1, y - 1, w + 2, h + 2);
    gfx.fillStyle(0x4b5a6b, 1).fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
    gfx.fillStyle(0x1d1826, 1).fillRect(x, y, w, h);
    if (this.barHp > this.hp) gfx.fillStyle(0xffe9a3, 1).fillRect(x, y, len(this.barHp), h);
    gfx.fillStyle(0xc23a3a, 1).fillRect(x, y, len(this.hp), h);
    gfx.fillStyle(0xe8655a, 1).fillRect(x, y, len(this.hp), 0.5);
    gfx.fillStyle(0x7a1f2b, 1).fillRect(x, y + h - 0.5, len(this.hp), 0.5);
    // Coloured dots under the bar: fire, poison, ice
    const marks = [this.burnT > 0 && 0xff9a4a, this.poisonT > 0 && 0xa6c062, this.frozenT > 0 && 0x7fc4ff].filter((c) => c !== false);
    marks.forEach((c, i) => gfx.fillStyle(0x07050b, 0.95).fillRect(x - 1 + i * 3.5, y + h + 1, 3, 3).fillStyle(c, 1).fillRect(x - 0.5 + i * 3.5, y + h + 1.5, 2, 2));
  }
}
