import type Phaser from 'phaser';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Flyer } from './Flyer';

const C = ENEMIES.flyingbook;
/** Height at which the pages leave the book. */
const SPINE = 10;

/** Circles around the hero and throws a fan of pages with room between them. */
export class FlyingBook extends Flyer {
  private flapT = 0;

  protected act(dt: number, dist: number): void {
    const { speed, life } = C.pages;
    if (this.state === 'move' && (this.flapT -= dt) <= 0) { this.flapT = 1.1 + Math.random() * 1.4; sfx.bookflap(); }
    this.shoot(dt, dist, C, () => {
      for (const a of this.fan) this.g.shots.add({
        x: this.x + Math.cos(a) * 7, y: this.y - SPINE + Math.sin(a) * 5, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        fromPlayer: false, by: this.kind, damage: C.damage, pierce: false, knockback: 0, look: 'page', life,
      });
      this.g.fx.burst('paper', this.x, this.cy, 8);
      sfx.pagefan();
    });
  }

  private get fan(): number[] {
    const { count, spread } = C.pages;
    return Array.from({ length: count }, (_, i) => this.dir + (i - (count - 1) / 2) * spread);
  }

  protected angleToPlayer(): number { return Math.atan2(this.prey.cy - this.y + SPINE, this.prey.x - this.x); }
  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { this.rays(gfx, this.fan, 9, 64, q, this.y - SPINE); }
}
