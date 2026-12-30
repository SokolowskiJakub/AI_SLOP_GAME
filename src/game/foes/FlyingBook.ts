import Phaser from 'phaser';
import { scaleOf } from '../../art/images';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import * as signs from '../signs';
import { Flyer } from './Flyer';

const C = ENEMIES.flyingbook;
/** Height at which the pages leave the book. */
const SPINE = 10;

/** Circles around the hero and throws a fan of pages with room between them. */
export class FlyingBook extends Flyer {
  private flapT = 0;
  private pages = Array.from({ length: C.pages.count }, () => this.g.add.image(0, 0, 'page').setDepth(9004).setVisible(false));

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

  /** The pages have already worked loose: they stand in a fan in front of the book, and each points where it is going to fly. */
  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void {
    signs.shots(gfx, this.x, this.y - SPINE, this.fan, 20, 64, q, this.g.clock, { bead: false });
    this.pages.forEach((page, i) => {
      const a = this.fan[i], out = Phaser.Math.Clamp(q * 2.6 - i * 0.22, 0, 1), d = 4 + (i % 2 ? 9 : 14) * out * (2 - out), shiver = q > 0.55 ? Math.sin(this.g.clock * 55 + i * 2) * 0.6 : 0;
      page.setVisible(out > 0).setPosition(this.x + Math.cos(a) * d - Math.sin(a) * shiver, this.y - SPINE + Math.sin(a) * d + Math.cos(a) * shiver)
        .setRotation(a + (1 - out) * 2.4 + shiver * 0.08).setScale(scaleOf('page') * (0.4 + 0.24 * out)).setTint(q > 0.8 ? 0xffd2bc : 0xffffff);
    });
  }

  protected draw(dt: number): void {
    super.draw(dt);
    if (this.state !== 'windup') for (const page of this.pages) page.setVisible(false);
  }

  vanish(gone: boolean): void {
    super.vanish(gone);
    if (gone) for (const page of this.pages) page.setVisible(false);
  }

  destroy(): void {
    super.destroy();
    for (const page of this.pages) page.destroy();
  }
}
