import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ENEMIES, HP_PER_DEPTH, VISION, type EnemyKind } from '../data/balance';
import { HP_PER_FLOOR } from '../data/floors';
import type { GameScene } from '../scenes/GameScene';
import { flash } from './Fx';
import { Foe, type FoeBody, type FoeState } from './Foe';

/** eyes: eye columns counted from the left edge of a drawing of width w, height above the feet and colour. They glow in the dark too. */
interface Look extends Pick<FoeBody, 'gore' | 'decal' | 'half' | 'weight'> {
  rate: number;
  eyes: { w: number; cols: [number, number]; up: number; h: number; color: number };
}

const LOOK: Record<EnemyKind, Look> = {
  skeleton: { gore: 'bone', decal: 'bone', half: 4, weight: 1, rate: 7, eyes: { w: 16, cols: [7, 10], up: 11, h: 1, color: 0xff4a3a } },
  cultist: { gore: 'violet', decal: 'scorch', half: 4, weight: 1, rate: 5, eyes: { w: 16, cols: [7, 10], up: 11, h: 2, color: 0x5fe0c4 } },
  ghoul: { gore: 'ichor', decal: 'ichor', half: 6, weight: 0.35, rate: 8, eyes: { w: 22, cols: [15, 18], up: 9, h: 1, color: 0xff4a3a } },
};

/** Regular enemies: skeleton, cultist and ghoul. */
export class Enemy extends Foe {
  private strafe = Math.random() < 0.5 ? 1 : -1;
  private strafeT = 0;
  private anim = Math.random() * 4;
  private frame = 0;
  private struck = false;
  /** Health from before the latest hits; the bar catches up with a delay and shows how hard the hit was. */
  private barHp: number;
  private alert: Phaser.GameObjects.Image;

  constructor(g: GameScene, readonly kind: EnemyKind, x: number, y: number) {
    const { hp, radius, xp } = ENEMIES[kind], { gore, decal, half, weight } = LOOK[kind];
    super(g, kind, x, y, { hp: hp * (1 + HP_PER_DEPTH * Math.max(0, g.room.depth - 1) + HP_PER_FLOOR * g.floor), radius, xp, half, weight, gore, decal, tall: 7 });
    this.barHp = this.hp;
    this.cooldown = 0.5 + Math.random() * 0.8;
    this.shadow.setScale(kind === 'ghoul' ? 1.3 : 1, 1);
    this.sprite.setFrame('f0');
    this.alert = g.add.image(x, y - 22, 'alert').setDepth(9100).setVisible(false);
  }

  protected get weakness(): number { return this.kind === 'ghoul' && this.state === 'stun' ? ENEMIES.ghoul.stunnedDamage : 1; }

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.alert.setVisible(state === 'windup');
  }

  protected think(dt: number, dist: number): void {
    if (this.state !== 'strike' && this.state !== 'stun' && !(this.state === 'windup' && this.kind === 'ghoul')) this.faceLeft = this.g.player.x < this.x;
    if (this.kind === 'skeleton') this.skeleton(dt, dist);
    else if (this.kind === 'cultist') this.cultist(dt, dist);
    else this.ghoul(dt, dist);
  }

  private beginWindup(t: number): boolean {
    if (!this.g.canAttack()) return false;
    this.dir = this.angleToPlayer();
    this.enter('windup', t);
    return true;
  }

  private skeleton(dt: number, dist: number): void {
    const c = ENEMIES.skeleton, p = this.g.player;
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
          this.kx += Math.cos(this.dir) * 120;
          this.ky += Math.sin(this.dir) * 120;
          this.g.fx.slash(this.x, this.cy, this.dir, false, 0.78);
          sfx.swing();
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
    const c = ENEMIES.cultist, p = this.g.player;
    switch (this.state) {
      case 'move': {
        const sees = this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 3);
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
          this.g.shoot({
            x: this.x + Math.cos(this.dir) * 9, y: this.cy + Math.sin(this.dir) * 9,
            vx: Math.cos(this.dir) * c.orbSpeed, vy: Math.sin(this.dir) * c.orbSpeed,
            fromPlayer: false, damage: c.damage, pierce: false, knockback: 0,
          });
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
        if (this.t <= 0) { this.struck = false; this.enter('strike', c.chargeTime); sfx.heavy(); }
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

  /** Any hit interrupts a cultist, a heavy one also a skeleton. Nothing but a wall stops a ghoul. */
  protected flinch(heavy: boolean): void {
    if (this.kind !== 'cultist' && !(this.kind === 'skeleton' && (heavy || this.state === 'move'))) return;
    this.cooldown = Math.max(this.cooldown, 0.35);
    this.enter('recover', heavy ? 0.5 : 0.18);
  }

  destroy(): void {
    super.destroy();
    this.alert.destroy();
  }

  protected draw(dt: number): void {
    const charging = this.state === 'strike' && this.kind === 'ghoul';
    if (this.moving) this.anim += dt * LOOK[this.kind].rate * (charging ? 2.4 : 1);
    else this.anim += dt * 2;
    const frame = this.frame = this.moving ? 2 + (Math.floor(this.anim) % 4) : Math.floor(this.anim) % 2;
    const pulse = this.state === 'windup' && this.t < 0.16;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : pulse ? 0xff6b5a : null);
    if (this.flashT <= 0 && !pulse && this.afflicted) this.sprite.setTint(this.burnT > 0 ? 0xffb27a : 0xb4ff8c);
    const shake = this.state === 'windup' ? Math.sin(this.t * 70) * 0.8 : 0;
    this.sprite.setPosition(this.x + shake, this.y + 1).setFrame(`f${frame}`).setFlipX(this.faceLeft).setDepth(this.y)
      .setAngle(this.state === 'stun' ? Math.sin(this.t * 14) * 7 : 0);
    this.shadow.setPosition(this.x, this.y);
    this.alert.setPosition(this.x, this.y - 23);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    const away = Math.hypot(this.g.player.x - this.x, this.g.player.y - this.y);
    const glow = this.attacking ? 1 : this.g.player.has('eye') ? 1 : Phaser.Math.Clamp((VISION.eyes * this.g.player.mods.vision - away) / 40, 0, 1);
    if (this.state !== 'stun' && glow > 0) {
      const { w, cols, up, h, color } = LOOK[this.kind].eyes;
      const bob = this.frame === 1 ? 1 : this.frame === 3 || this.frame === 5 ? -1 : 0;
      gfx.fillStyle(color, 0.95 * glow);
      for (const c of cols) gfx.fillRect(this.sprite.x - w / 2 + (this.faceLeft ? w - 1 - c : c), this.y - up + bob, 1, h);
    }
    if (this.state === 'windup' && this.kind !== 'cultist') {
      const q = 1 - Math.max(0, this.t) / ENEMIES[this.kind].windup;
      if (this.kind === 'skeleton') this.cone(gfx, ENEMIES.skeleton.strikeRange, ENEMIES.skeleton.halfArc, q);
      else this.lane(gfx, ENEMIES.ghoul.chargeSpeed * ENEMIES.ghoul.chargeTime, 7, q);
    }
    this.drawBar(gfx, away);
  }

  /** Health bar: always after a hit, then for as long as the wounded enemy is within sight. */
  private drawBar(gfx: Phaser.GameObjects.Graphics, away: number): void {
    if (this.barT <= 0 && (this.hp >= this.maxHp || away > this.g.player.visionRadius * 0.8)) return;
    if (this.barT < 2.2) this.barHp += (Math.max(0, this.hp) - this.barHp) * 0.12;
    const w = Math.round(Phaser.Math.Clamp(8 + this.maxHp * 0.24, 14, 34)), h = 2.5;
    const x = Math.round(this.x - w / 2), y = Math.round(this.y - 23);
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
