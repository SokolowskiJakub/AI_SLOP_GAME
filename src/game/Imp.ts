import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { ART } from '../data/artifacts';
import type { GameScene } from '../scenes/GameScene';
import { Orbs } from './arms';
import type { Player } from './Player';

const SPEED = 190;

/** The Helpful Imp: floats behind the hero and shoots at the nearest enemy. Always confident, sometimes wrong. With the Star Orbs it takes itself for one of them. */
export class Imp {
  private image: Phaser.GameObjects.Image;
  private x: number;
  private y: number;
  private wait = ART.impEvery;
  private clock = 0;

  constructor(private g: GameScene, private p: Player) {
    this.x = p.x;
    this.y = p.cy;
    this.image = g.add.image(p.x, p.cy, 'imp').setScale(scaleOf('imp') * 0.62);
  }

  update(dt: number): void {
    const { g, p } = this, back = Math.cos(p.aim) < 0 ? 1 : -1;
    this.clock += dt;
    // Far away means that the hero has just entered another room.
    const far = Math.hypot(p.x - this.x, p.cy - this.y) > 90, k = far ? 1 : Math.min(1, dt * 5);
    const orbit = p.arm instanceof Orbs ? p.arm.gap : null, pull = far ? 1 : Math.min(1, dt * 16);
    this.x += orbit ? (orbit.x - this.x) * pull : (p.x + back * 15 - this.x) * k;
    this.y += orbit ? (orbit.y - this.y) * pull : (p.cy - 9 - this.y) * k;
    if (orbit) g.shots.parryAt(this.x, this.y, 9);
    this.wait -= dt * p.pace;
    const target = this.wait <= 0 ? this.nearest() : undefined;
    if (target) {
      this.wait = ART.impEvery;
      const wrong = Math.random() < ART.impWrong, a = Math.atan2(target.cy - this.y, target.x - this.x) + (wrong ? Math.PI * (0.6 + Math.random() * 0.8) : 0);
      g.shots.add({ x: this.x, y: this.y, vx: Math.cos(a) * SPEED, vy: Math.sin(a) * SPEED, fromPlayer: true, damage: ART.impDamage * p.skill, pierce: false, knockback: 20, look: 'shot-bolt', life: 1.2 });
      this.image.setFlipX(target.x < this.x);
    }
    this.image.setPosition(this.x, this.y + Math.sin(this.clock * 4) * 2).setDepth(orbit ? p.y + (this.y - p.cy) * 0.5 : p.y + 0.6);
  }

  private nearest() {
    const { g, x, y } = this, away = (e: { x: number; cy: number }) => Math.hypot(e.x - x, e.cy - y);
    return g.enemies.filter((e) => !e.dead && e.vulnerable && !e.asleep && away(e) < ART.impRange && g.grid.lineClear(x, y, e.x, e.cy, 2, true)).sort((a, b) => away(a) - away(b))[0];
  }

  destroy(): void { this.image.destroy(); }
}
