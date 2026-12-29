import type Phaser from 'phaser';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';

/** Puts a finger to her lips and lays a circle of silence where the hero stands. */
export class Librarian extends Enemy {
  protected act(dt: number, dist: number): void {
    const c = ENEMIES.librarian, p = this.prey;
    this.shoot(dt, dist, c, () => {
      this.g.hazards.hush(this.kind, p.x, p.y - 3, c.hush, c.damage);
      sfx.hush();
    });
  }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { gfx.lineStyle(1.5, 0xb9f0cf, 0.3 + q * 0.5).strokeCircle(this.x, this.cy - 6, 15 - q * 9); }
}
