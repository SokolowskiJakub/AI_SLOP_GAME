import type Phaser from 'phaser';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';
import { HUSH } from '../Hazards';
import * as signs from '../signs';

/** Puts a finger to her lips and lays a circle of silence where the hero stands. */
export class Librarian extends Enemy {
  protected act(dt: number, dist: number): void {
    const c = ENEMIES.librarian, p = this.prey;
    this.shoot(dt, dist, c, () => {
      this.g.hazards.hush(this.kind, p.x, p.y - 3, c.hush, c.damage);
      sfx.hush();
    });
  }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { signs.gather(gfx, this.x, this.cy - 6, 22, q, HUSH, 6); }
}
