import Phaser from 'phaser';
import { scaleOf } from '../../art/images';
import { sfx } from '../../core/sfx';
import { ENEMIES, type EnemyKind } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import { Enemy } from '../Enemy';

const C = ENEMIES.boneroller;
/** How far in front of the beetle the ball rolls, and how close it lets the hero come. */
const AHEAD = 12, SHY = 62;

/** Pushes a ball of bones in front of it and rolls it at the hero. Without a ball it keeps away and, once the last one has broken, gathers a new one. */
export class BoneRoller extends Enemy {
  /** How much of the ball is ready. */
  private made = 1;
  private turn = 0;
  private ball: Phaser.GameObjects.Image;

  constructor(g: GameScene, kind: EnemyKind, x: number, y: number) {
    super(g, kind, x, y);
    this.ball = g.add.image(x, y, 'boneball').setVisible(false);
  }

  protected act(dt: number, dist: number): void {
    const p = this.prey;
    if (this.state !== 'stun' && !this.staggered && this.state !== 'windup' && !this.g.hazards.balls.some((b) => b.owner === this)) this.made = Math.min(1, this.made + dt / C.making);
    switch (this.state) {
      case 'move': {
        const { x, y } = this, sees = this.g.grid.lineClear(x, y - 3, p.x, p.y - 3, 6);
        if (!sees || dist > C.range * 0.85) this.chase(dt, C.speed);
        else if (dist < SHY || this.made < 1) { if (this.walk(dt, Math.atan2(y - p.y, x - p.x) + this.strafe * (dist < SHY ? 0.5 : 1.3), C.speed)) this.strafe *= -1; }
        if (this.made >= 1 && sees && dist < C.range && this.cooldown <= 0 && this.beginWindup(C.windup)) sfx.warn();
        break;
      }
      case 'windup':
        // The way of the ball is settled a moment before it starts
        if (this.t > C.windup * 0.35) this.dir = Math.atan2(p.y - this.y, p.x - this.x);
        if (this.t <= 0) this.push();
        break;
      default:
        if (this.t <= 0) this.enter('move', 0);
    }
  }

  private push(): void {
    const cos = Math.cos(this.dir), sin = Math.sin(this.dir), clear = this.g.grid.lineClear(this.x, this.y - 3, this.x + cos * AHEAD, this.y - 3 + sin * AHEAD, 6);
    this.made = 0;
    this.g.hazards.roll(this.x + (clear ? cos * AHEAD : 0), this.y + (clear ? sin * AHEAD : 0), this.dir, this);
    this.enter('recover', C.recover);
  }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { this.lane(gfx, C.range * 0.75, C.ball.radius, q); }

  protected draw(dt: number): void {
    super.draw(dt);
    if (this.moving) this.turn += dt * 5 * (this.faceLeft ? -1 : 1);
    const size = 0.35 + 0.65 * this.made, windup = this.state === 'windup', x = this.x + (this.faceLeft ? -1 : 1) * (AHEAD + (windup ? -3 : 0));
    this.ball.setVisible(this.made > 0.08 && this.state !== 'stun').setScale(scaleOf('boneball') * size).setRotation(this.turn).setPosition(x, this.y - 8 * size).setDepth(this.y + 0.2).setTint(this.flashT > 0 ? 0xffffff : 0xe8dccb);
  }

  protected die(angle: number): void {
    if (this.made > 0.5) this.g.litter('bone-rubble', this.x + (this.faceLeft ? -AHEAD : AHEAD), this.y + 2, 5);
    super.die(angle);
  }

  vanish(gone: boolean): void {
    super.vanish(gone);
    if (gone) this.ball.setVisible(false);
  }

  destroy(): void {
    super.destroy();
    this.ball.destroy();
  }
}
