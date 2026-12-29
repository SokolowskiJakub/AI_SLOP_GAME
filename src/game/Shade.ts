import Phaser from 'phaser';
import { DRESSED, scaleOf } from '../art/images';
import { POSE, runFrame, STEPS } from '../art/poses';
import { sfx } from '../core/sfx';
import { SHADE } from '../data/secrets';
import { schoolOf } from '../data/weapons';
import type { GameScene } from '../scenes/GameScene';
import { flash } from './Fx';
import { Foe } from './Foe';

const TINT = 0x5a4a8c, STRIDE = 34;

/** The hero's shadow from the mirror: the same clothes and the same weapon. Close weapons cut, the others shoot. */
export class Shade extends Foe {
  private walked = 0;
  private strafe = 1;
  private strafeT = 0;
  private dodgeT = 0;
  private dodgeWait = 0.8;
  private readonly near: boolean;

  constructor(g: GameScene, x: number, y: number) {
    super(g, 'shade', x, y, { hp: SHADE.hp + SHADE.perFloor * g.floor, radius: 7, xp: SHADE.xp, half: 4, weight: 0.6, tall: 8, top: 23, gore: 'violet', decal: 'scorch' }, DRESSED);
    this.near = schoolOf(g.player.weapon) === 'melee';
    this.cooldown = 0.7;
    g.fx.burst('violet', x, y - 10, 30);
  }

  get vulnerable(): boolean { return super.vulnerable && this.dodgeT <= 0; }

  protected think(dt: number, dist: number): void {
    const p = this.prey;
    this.dodgeWait -= dt;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      this.walk(dt, this.dir, SHADE.dodge.speed);
      return;
    }
    if (this.state !== 'windup') this.faceLeft = p.x < this.x;
    // It knows when the hero is about to strike, because it would do the same. The end of a rest counts too, or a steady rhythm of blows would never let it jump away.
    const ready = this.state === 'move' || (this.state === 'recover' && this.t < SHADE.dodge.rested);
    if (ready && dist < 48 && this.g.player.striking && this.dodgeWait <= 0) {
      this.dodgeWait = SHADE.dodge.wait;
      if (Math.random() < SHADE.dodge.chance) {
        this.dir = this.angleToPlayer() + Math.PI * (0.5 + Math.random() * 0.5) * (Math.random() < 0.5 ? 1 : -1);
        this.dodgeT = SHADE.dodge.time;
        sfx.dodge('foes');
        return;
      }
    }
    if (this.near) this.duel(dt, dist); else this.shoot(dt, dist);
  }

  private duel(dt: number, dist: number): void {
    const c = SHADE.melee, p = this.prey;
    if (this.state === 'move') {
      if (dist > c.reach - 6) this.chase(dt, SHADE.speed);
      if (dist < c.reach && this.cooldown <= 0 && this.g.canAttack()) { this.dir = this.angleToPlayer(); this.enter('windup', c.windup); sfx.warn(); }
    } else if (this.state === 'windup') {
      if (this.t > c.windup * 0.5) this.dir = this.angleToPlayer();
      if (this.t > 0) return;
      this.enter('strike', 0.14);
      this.kx += Math.cos(this.dir) * 170;
      this.ky += Math.sin(this.dir) * 170;
      this.g.fx.slash(this.x, this.cy, this.dir, false, (c.reach + 5) / 34.6);
      sfx.heavy('foes');
      const a = Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir);
      if (Math.hypot(p.x - this.x, p.cy - this.cy) < c.reach + 5 - p.slack && (Math.abs(a) < c.halfArc || dist < 8)) p.hurt(SHADE.damage, this.x, this.y, 'shade');
    } else if (this.t <= 0) this.rest(this.state === 'strike' ? c.recover : 0, 0.3);
  }

  private shoot(dt: number, dist: number): void {
    const c = SHADE.ranged, p = this.prey;
    if (this.state === 'move') {
      const sees = this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 3, true), to = Math.atan2(p.y - this.y, p.x - this.x);
      if ((this.strafeT -= dt) <= 0) { this.strafeT = 0.7 + Math.random(); if (Math.random() < 0.5) this.strafe *= -1; }
      if (!sees || dist > c.far) this.chase(dt, SHADE.speed);
      else if (this.walk(dt, to + (dist < c.near ? Math.PI + this.strafe * 0.5 : this.strafe * 1.57), SHADE.speed)) this.strafe *= -1;
      if (sees && this.cooldown <= 0 && this.g.canAttack()) { this.enter('windup', c.windup); sfx.warn(); }
    } else if (this.state === 'windup') {
      this.dir = this.angleToPlayer();
      this.faceLeft = Math.cos(this.dir) < 0;
      if (this.t > 0) return;
      this.enter('strike', 0.2);
      for (const turn of [-0.2, 0, 0.2]) {
        const a = this.dir + turn;
        this.g.shots.add({ x: this.x + Math.cos(a) * 10, y: this.cy + Math.sin(a) * 8, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, fromPlayer: false, by: 'shade', damage: SHADE.damage, pierce: false, knockback: 0 });
      }
      sfx.orb();
    } else if (this.t <= 0) this.rest(this.state === 'strike' ? c.recover : 0, c.cooldown);
  }

  /** A moment to breathe after an attack, then back to the fight. */
  private rest(time: number, cooldown: number): void {
    if (time) return this.enter('recover', time);
    this.cooldown = cooldown;
    this.enter('move', 0);
  }

  protected flinch(heavy: boolean): void {
    if (heavy && this.state !== 'strike' && this.reels(0.4)) { this.cooldown = 0.35; this.enter('recover', 0.4); }
  }

  protected draw(dt: number): void {
    const size = scaleOf(DRESSED), stance = this.state === 'windup' ? POSE.windup : this.state === 'strike' ? POSE.attack : POSE.stand, rolling = this.dodgeT > 0;
    this.walked = this.moving ? this.walked + (dt * SHADE.speed * STEPS) / STRIDE : 0;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : null);
    if (this.flashT <= 0) this.sprite.setTint(TINT);
    this.sprite.setPosition(this.x, this.y + 1).setFrame(`f${rolling ? POSE.roll : this.moving ? runFrame(stance, this.walked) : stance}`).setFlipX(this.faceLeft).setScale(size).setDepth(this.y).setAlpha(0.92);
    this.shadow.setPosition(this.x, this.y);
    if (Math.random() < dt * 14) this.g.fx.burst('violet', this.x, this.y - 8, 1);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.state === 'windup') {
      const q = 1 - Math.max(0, this.t) / (this.near ? SHADE.melee : SHADE.ranged).windup;
      if (this.near) this.cone(gfx, SHADE.melee.reach + 5, SHADE.melee.halfArc, q);
      else gfx.lineStyle(1, 0xff4a3a, 0.25 + q * 0.4).lineBetween(this.x, this.cy, this.x + Math.cos(this.dir) * 60, this.cy + Math.sin(this.dir) * 60);
    }
    this.healthBar(gfx, true);
  }
}
