import type Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { sfx } from '../core/sfx';
import { ATTACKS } from '../data/bosses';
import type { Culprit } from '../data/culprits';
import type { GameScene } from '../scenes/GameScene';
import type { Lighting } from './Lighting';

const C = ATTACKS.mould;
/** How far apart the halves begin, in world pixels, how wide one of them is and how long the empty mould stands before it falls apart. */
const APART = 58, HALF = 21, EMPTY = 0.35, CLAY = 0xe8b48a;

/** Two halves of a mould that close around the hero. From inside one can only strike until it breaks. */
export class Mould {
  private age = 0;
  /** Strokes the hero had made when it closed; null when it caught nobody. */
  private count: number | null = null;
  private struck = 0;
  private shut = false;
  private readonly halves: Phaser.GameObjects.Image[];
  private whole?: Phaser.GameObjects.Image;

  constructor(private g: GameScene, private by: Culprit, readonly x: number, readonly y: number) {
    this.halves = ['mould-left', 'mould-right'].map((key) => g.add.image(x, y + 7, key).setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(y + 8).setAlpha(0));
  }

  /** Whether the hero is inside. */
  get caught(): boolean { return this.count !== null; }

  /** Tells whether it still stands. */
  update(dt: number): boolean {
    this.age += dt;
    if (!this.shut) {
      const q = Math.min(1, this.age / C.delay), gap = APART * (1 - q * q * q);
      this.halves.forEach((half, i) => half.setX(this.x + (i ? 1 : -1) * (gap + HALF / 2 - 1)).setAlpha(Math.min(1, q * 4)));
      if (q >= 1) this.close();
      return true;
    }
    if (!this.caught) { if (this.age < C.delay + EMPTY) return true; this.crack(); return false; }
    const p = this.g.player, left = C.delay + C.hold - this.age, strokes = p.knocks - this.count!;
    if (p.dead) return true;
    if (strokes > this.struck) {
      this.struck = strokes;
      sfx.block('foes');
      this.g.fx.burst('clay', this.x, this.y - 14, 10);
    }
    if (this.struck >= C.strokes || left <= 0) {
      p.shelter(0);
      if (this.struck < C.strokes) { this.g.fx.burst('metal', this.x, this.y - 12, 30); p.hurt(C.damage, this.x, this.y - 1, this.by); }
      this.crack();
      return false;
    }
    p.tow(this.x - p.x, this.y - p.y);
    p.hold(0.1);
    p.shelter(0.12);
    this.whole!.setX(this.x + (Math.random() - 0.5) * (this.struck ? 1.6 : 0.6));
    if (Math.random() < dt * 9) this.g.fx.burst('metal', this.x, this.y - 28, 1);
    return true;
  }

  private close(): void {
    const { player: p, fx } = this.g;
    this.shut = true;
    for (const half of this.halves) half.setVisible(false);
    this.whole = this.g.add.image(this.x, this.y + 7, 'mould-shut').setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(this.y + 8);
    sfx.mouldshut();
    this.g.shake('thud');
    fx.burst('dust', this.x, this.y, 18);
    if (p.dead || p.dodging || p.flying || Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) > C.radius) return;
    this.count = p.knocks;
    this.g.explainMould();
  }

  private crack(): void {
    sfx.mouldbreak();
    this.g.fx.burst('clay', this.x, this.y - 12, 26);
    const rubble = this.g.own(this.g.add.image(this.x, this.y + 5, 'mould-broken').setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(5));
    this.g.tweens.add({ targets: rubble, alpha: 0, delay: 1800, duration: 900, onComplete: () => rubble.destroy() });
    this.destroy();
  }

  destroy(): void {
    for (const half of this.halves) half.destroy();
    this.whole?.destroy();
  }

  draw(over: Phaser.GameObjects.Graphics): void {
    if (this.shut) {
      if (!this.caught) return;
      // What is left of the time, over the mould
      const q = Math.max(0, C.delay + C.hold - this.age) / C.hold;
      over.fillStyle(0x07050b, 0.85).fillRect(this.x - 13, this.y - 42, 26, 4).fillStyle(0xff9a3a, 1).fillRect(this.x - 12, this.y - 41, 24 * q, 2);
      return;
    }
    const q = Math.min(1, this.age / C.delay), w = C.radius * 2, h = w / 1.2;
    over.fillStyle(CLAY, 0.14).fillEllipse(this.x, this.y, w, h).fillStyle(CLAY, 0.28).fillEllipse(this.x, this.y, w * q, h * q);
    over.lineStyle(1.5, CLAY, 0.6 + 0.4 * q).strokeEllipse(this.x, this.y, w, h);
  }

  light(L: Lighting): void { L.add(this.x, this.y - 12, this.caught ? 'torch' : 'small', 0.85); }
}
