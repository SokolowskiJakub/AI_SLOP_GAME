import type Phaser from 'phaser';
import type { Player } from '../game/Player';

/** The first heart, the usual space between two of them and the most room for all, with the most hearts the hero can have. */
const X = 38, Y = 31, GAP = 48, ROOM = 392, MOST = 15;
/** Where they stand closer than this, they are a little smaller, so that each one can still be told apart. */
const CLOSE = { gap: 36, scale: 0.84 };

/** Hearts with the armor on them. Whatever is lost falls apart in its place, and what is healed comes down on it. */
export class Hearts {
  private images: Phaser.GameObjects.Image[];
  private player: Player | null = null;
  private hp = 0;
  private armor = 0;

  constructor(private scene: Phaser.Scene) {
    this.images = Array.from({ length: MOST }, () => scene.add.image(0, Y, 'ui-heart-2-0').setVisible(false));
  }

  update(p: Player, now: number): void {
    // Armor may stand alone, when the hero has given away the last heart
    const count = Math.ceil(Math.max(p.maxHp, p.armor) / 2), gap = Math.min(GAP, ROOM / Math.max(1, count - 1)), size = gap < CLOSE.gap ? CLOSE.scale : 1;
    this.images.forEach((image, i) => {
      const hp = half(p.hp, i), beat = p.hp <= 3 && hp > 0 ? Math.sin(now / 110) * 0.1 : 0;
      image.setVisible(i < count).setX(X + i * gap).setTexture(`ui-heart-${hp}-${half(p.armor, i)}`).setScale(size + beat);
    });
    if (this.player === p) {
      for (let i = 0; i < count; i++) {
        const hp = half(p.hp, i) - half(this.hp, i), x = X + i * gap;
        if (half(p.armor, i) < half(this.armor, i)) this.burst(x, 'ui-armor-burst');
        if (hp < 0) this.burst(x, 'ui-heart-burst');
        if (hp > 0) this.heal(x);
      }
    }
    this.player = p;
    this.hp = p.hp;
    this.armor = p.armor;
  }

  private burst(x: number, key: string): void {
    const image = this.scene.add.image(x, Y, key).setScale(0.7);
    this.scene.tweens.add({ targets: image, scale: 1.3, y: Y + 14, alpha: { from: 1, to: 0 }, duration: 420, ease: 'Quad.out', onComplete: () => image.destroy() });
  }

  private heal(x: number): void {
    const image = this.scene.add.image(x, Y - 26, 'ui-heal').setAlpha(0);
    this.scene.tweens.chain({ targets: image, onComplete: () => image.destroy(), tweens: [{ alpha: 1, y: Y, duration: 260, ease: 'Quad.in' }, { alpha: 0, scale: 1.9, duration: 260 }] });
  }
}

/** How much of the heart with this number is full, in halves. */
const half = (all: number, i: number): number => Math.max(0, Math.min(2, Math.ceil(all - i * 2)));
