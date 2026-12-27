import Phaser from 'phaser';

export interface EmberArea {
  /** Where sparks appear: left edge, width and the bottom. */
  x: number; w: number; y: number;
  /** At the start they are spread over this height above the bottom. */
  spread: number;
  /** Slowest and fastest rise in pixels per second, shortest and longest life in seconds. */
  speed: [number, number]; life: [number, number];
  /** Sides of the smallest and the largest spark in pixels. */
  size: [number, number];
}

interface Ember { image: Phaser.GameObjects.Image; x: number; y: number; v: number; phase: number; life: number }

const between = ([a, b]: [number, number]): number => a + Math.random() * (b - a);

/** Glowing sparks that float up and fade. */
export class Embers {
  readonly root: Phaser.GameObjects.Container;
  private all: Ember[];

  constructor(scene: Phaser.Scene, count: number, private area: EmberArea) {
    this.all = Array.from({ length: count }, () => {
      const ember: Ember = { image: scene.add.image(0, 0, 'px').setTint(0xf0803a).setBlendMode(Phaser.BlendModes.ADD), x: 0, y: 0, v: 0, phase: 0, life: 0 };
      this.kindle(ember, Math.random());
      return ember;
    });
    this.root = scene.add.container(0, 0, this.all.map((e) => e.image));
  }

  private kindle(e: Ember, age = 0): void {
    const { x, w, y, spread, speed, life, size } = this.area;
    e.x = x + Math.random() * w;
    e.y = y - age * spread;
    e.v = between(speed);
    e.phase = Math.random() * 6.28;
    e.life = between(life);
    const side = Math.round(between(size) / 2) * 2;
    e.image.setDisplaySize(side, side);
  }

  /** t: time in seconds since the start of the scene, dt: since the last frame. */
  update(t: number, dt: number): void {
    for (const e of this.all) {
      e.life -= dt;
      e.y -= e.v * dt;
      e.x += Math.sin(t * 1.4 + e.phase) * 14 * dt;
      if (e.life <= 0 || e.y < 0) this.kindle(e);
      e.image.setPosition(e.x, e.y).setAlpha(Math.min(1, e.life) * (0.45 + 0.4 * Math.sin(t * 5 + e.phase)));
    }
  }
}
