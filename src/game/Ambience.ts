import type Phaser from 'phaser';
import { inWater } from '../art/decay';
import type { GameScene } from '../scenes/GameScene';
import { FLOOR, TILE } from '../world/grid';

/** Seconds between two rings on the water under someone who walks. */
const STEP = 0.24;
const DROPS = 0.5;
const SPORES = 0.22;

/** Small movement in the rooms of the lower floors: glowing spores in the Nests, rings on the water under the Bell. */
export class Ambience {
  private last = new WeakMap<object, { x: number; y: number; t: number }>();
  private wait = 0;

  constructor(private g: GameScene) {}

  update(dt: number): void {
    if (this.g.floor === 0) return;
    this.wait -= dt;
    const x = (FLOOR.c0 + Math.random() * (FLOOR.c1 - FLOOR.c0 + 1)) * TILE, y = (FLOOR.r0 + Math.random() * (FLOOR.r1 - FLOOR.r0 + 1)) * TILE;
    if (this.g.floor === 1) {
      if (this.wait < 0) { this.wait = SPORES; this.spore(x, y); }
      return;
    }
    // Water drips from the ceiling
    if (this.wait < 0) { this.wait = DROPS; if (inWater(x, y)) this.ripple(x, y, 0.7); }
    for (const who of [this.g.player, ...this.g.enemies]) {
      const p = this.last.get(who);
      if (!p) { this.last.set(who, { x: who.x, y: who.y, t: 0 }); continue; }
      p.t += dt;
      if (p.t < STEP || Math.hypot(who.x - p.x, who.y - p.y) < 5) continue;
      Object.assign(p, { x: who.x, y: who.y, t: 0 });
      if (!who.dead && inWater(who.x, who.y)) this.ripple(who.x, who.y, 1);
    }
  }

  private ripple(x: number, y: number, size: number): void {
    const ring = this.g.add.image(x, y, 'ripple').setDepth(4).setScale(0.3 * size).setAlpha(0.8);
    this.fade(ring, { scale: size, alpha: 0, duration: 620 });
  }

  /** Under the darkness, so it shows only in the light. */
  private spore(x: number, y: number): void {
    const dot = this.g.add.image(x, y, 'px').setDepth(8985).setTint(Math.random() < 0.5 ? 0xb6e86a : 0x7fae4a).setScale(0.5).setAlpha(0);
    this.g.tweens.add({ targets: dot, alpha: 0.8, duration: 900, yoyo: true, hold: 900 });
    this.fade(dot, { x: x + Math.random() * 30 - 15, y: y - 14 - Math.random() * 14, duration: 2700 });
  }

  private fade(targets: Phaser.GameObjects.Image, how: object): void {
    this.g.tweens.add({ targets, ...how, onComplete: () => targets.destroy() });
  }
}
