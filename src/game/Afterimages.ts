import type Phaser from 'phaser';
import { POSE } from '../art/poses';
import type { GameScene } from '../scenes/GameScene';

/** Where an attack comes from: the hero, or an afterimage that stays behind and repeats it. */
export interface Stand { readonly x: number; readonly cy: number; readonly aim: number }

interface Afterimage { t: number; act: () => void; image: Phaser.GameObjects.Image }

/** Echo: copies of the hero that wait for a moment, attack in the same way and fade. */
export class Afterimages {
  private list: Afterimage[] = [];

  constructor(private g: GameScene) {}

  /** src: the hero's picture, copied as it is now. */
  add(src: Phaser.GameObjects.Image, from: Stand, delay: number, act: (from: Stand) => void): void {
    const { x, cy, aim } = from;
    const image = this.g.add.image(src.x, src.y, src.texture.key, `f${POSE.windup}`)
      .setOrigin(src.originX, src.originY).setFlipX(Math.cos(aim) < 0).setScale(src.scaleX, src.scaleY).setRotation(src.rotation).setDepth(src.depth - 0.5)
      .setTint(0x5fe0c4).setAlpha(0.4);
    this.list.push({ t: delay, act: () => act({ x, cy, aim }), image });
  }

  update(dt: number): void {
    for (const a of [...this.list]) {
      a.t -= dt;
      if (a.t > 0) continue;
      this.list = this.list.filter((q) => q !== a);
      a.image.setFrame(`f${POSE.attack}`).setAlpha(0.65);
      this.g.tweens.add({ targets: a.image, alpha: 0, duration: 260, onComplete: () => a.image.destroy() });
      a.act();
    }
  }

  clear(): void {
    this.list.forEach((a) => a.image.destroy());
    this.list = [];
  }
}
