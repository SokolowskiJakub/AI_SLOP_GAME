import Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';

const C = ENEMIES.mourner;
/** The closer she is, the further her hands are from her face. */
const FAR = 90, NEAR = 55;

/** A statue that moves only behind the hero's back, or for a moment after a blow. */
export class Mourner extends Enemy {
  /** The side she was turned to when the hero looked at her. */
  private side = false;
  private roused = 0;
  private stepT = 0;

  /** The hero looks at her. In the dark nobody sees anything. */
  private get watched(): boolean {
    const p = this.g.player, dx = this.x - p.x, dy = this.cy - p.cy;
    return this.roused <= 0 && Math.hypot(dx, dy) < p.visionRadius && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - p.aim)) < C.gaze;
  }

  protected act(dt: number, dist: number): void {
    this.roused -= dt;
    if (this.watched && (this.state === 'move' || this.state === 'windup')) {
      this.faceLeft = this.side;
      if (this.state === 'windup') { this.cooldown = C.cooldown; this.enter('move', 0); }
      return;
    }
    const was = this.state;
    this.duel(dt, dist, C);
    this.side = this.faceLeft;
    if (was === 'move' && this.state === 'windup') sfx.stonecry();
    if (!this.moving || (this.stepT -= dt) > 0) return;
    this.stepT = 0.28;
    sfx.stonestep();
    this.g.fx.burst('dust', this.x, this.y, 3);
  }

  hurt(damage: number, angle: number, knockback: number, heavy: boolean, sly?: boolean, critical?: boolean): void {
    this.roused = C.roused;
    super.hurt(damage, angle, knockback, heavy, sly, critical);
  }

  protected get pose(): number {
    if (this.state !== 'move') return super.pose;
    const away = Math.hypot(this.prey.x - this.x, this.prey.y - this.y);
    return away > FAR ? POSE.stand : away > NEAR ? POSE.stepA : POSE.stepB;
  }
}
