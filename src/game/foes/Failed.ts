import Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { heading } from '../../world/grid';
import { Enemy } from '../Enemy';
import type { FoeState } from '../Foe';

/** Without arms: runs up and strikes with its head. */
export class Armless extends Enemy {
  get fireproof(): boolean { return true; }
  protected act(dt: number, dist: number): void { this.leaper(dt, dist, ENEMIES.armless, 0.3); }
}

const C = ENEMIES.headless;

/** Without a head: walks to where it last heard the hero, with its arms in front of it, and does not let go of what it catches. */
export class Headless extends Enemy {
  /** Places where the hero has been, the oldest first. */
  private steps: { x: number; y: number; at: number }[] = [];
  private age = 0;
  private grip: number | null = null;

  get fireproof(): boolean { return true; }

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.grip = null;
  }

  protected act(dt: number, dist: number): void {
    const p = this.prey, { player } = this.g;
    this.age += dt;
    this.steps.push({ x: p.x, y: p.y, at: this.age });
    while (this.steps.length > 1 && this.steps[1].at <= this.age - C.late) this.steps.shift();
    switch (this.state) {
      case 'move': {
        const [to] = this.steps, far = Math.hypot(to.x - this.x, to.y - this.y);
        if (far > 3) this.walk(dt, heading(this.g.grid, this.g.flow, this.x, this.y - 3, to.x, to.y - 3, this.body.half), Math.min(C.speed, far / dt));
        if (this.moving) this.faceLeft = to.x < this.x;
        if (dist < C.reach && this.cooldown <= 0 && this.beginWindup(C.windup)) sfx.warn();
        break;
      }
      case 'windup':
        if (this.t > 0) break;
        this.enter('strike', 0.2);
        sfx.heavy('foes');
        if (Math.hypot(p.x - this.x, p.cy - this.cy) > C.reach - p.slack || Math.abs(Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir)) > 1.2 || !p.hurt(C.damage, this.x, this.y, this.kind) || p !== player) break;
        this.grip = player.shakes;
        this.t = C.hold;
        break;
      case 'strike':
        if (this.grip !== null) {
          if (player.dead || player.shakes !== this.grip) return this.enter('recover', C.recover);
          // It holds the hero at arm's length
          const a = Math.atan2(player.y - this.y, player.x - this.x);
          player.tow((this.x + Math.cos(a) * 12 - player.x) * Math.min(1, dt * 14), (this.y + Math.sin(a) * 10 - player.y) * Math.min(1, dt * 14));
          player.hold(0.1);
        }
        if (this.t <= 0) this.enter('recover', C.recover);
        break;
      default:
        if (this.t <= 0) { this.cooldown = C.cooldown; this.enter('move', 0); }
    }
  }

  protected get pose(): number { return this.grip !== null ? POSE.strike : super.pose; }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { this.cone(gfx, C.reach, 1.2, q); }
}
