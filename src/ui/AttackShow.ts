import Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { WEAPONS, type WeaponId } from '../data/weapons';

/** Seconds of the wind-up pose and of the attack pose; the hand of the Dancer stays empty until the chakram is back. */
export const WIND_UP = 0.32;
export const strikeTime = (id: WeaponId): number => (id === 'chakram' ? 1.05 : id === 'tome' ? 0.6 : 0.42);

/** Shows on the hero selection screen what the weapon does, with the drawings used in the game. */
export class AttackShow {
  private root: Phaser.GameObjects.Container;
  private orbs: Phaser.GameObjects.Image[] = [];
  private sent = 0; private sentQ = 0;

  /** x, y: the feet of the hero; k: screen pixels per world pixel. */
  constructor(private scene: Phaser.Scene, private x: number, private y: number, private k: number, depth: number) {
    this.root = scene.add.container(0, 0).setDepth(depth);
  }

  /** Height of the weapon in the drawings. */
  private get hand(): number { return this.y - 15 * this.k; }

  private image(key: string, x: number, y: number, frame?: string): Phaser.GameObjects.Image {
    const image = this.scene.add.image(x, y, key, frame);
    this.root.add(image);
    return image;
  }

  /** The hero steps forward: whatever belonged to the previous one disappears. */
  clear(id: WeaponId | null): void {
    this.root.getAll().forEach((o) => this.scene.tweens.killTweensOf(o));
    this.root.removeAll(true);
    this.orbs = id === 'orbs' ? Array.from({ length: WEAPONS.orbs.count }, () => this.image('star-orb', this.x, this.hand).setScale(this.k / DENSITY)) : [];
    this.sentQ = 0;
  }

  private strip(key: string, x: number, y: number, sx: number, sy = sx): Phaser.GameObjects.Image {
    const image = this.image(key, x, y, 'f0').setScale(sx, sy).setAlpha(0.95);
    this.scene.tweens.addCounter({ from: 0, to: 3, duration: 210, onUpdate: (t) => { if (image.active) image.setFrame(`f${Math.min(2, Math.floor(t.getValue() ?? 0))}`); }, onComplete: () => image.destroy() });
    return image;
  }

  private shot(key: string, distance: number, duration: number, scale: number, lift = 0): void {
    const image = this.image(key, this.x + 13 * this.k, this.hand - lift).setScale(scale);
    this.scene.tweens.add({ targets: image, x: image.x + distance, duration, onComplete: () => image.destroy() });
    this.scene.tweens.add({ targets: image, alpha: 0, delay: duration * 0.7, duration: duration * 0.3 });
  }

  /** One attack to the right; turn counts them, because cuts go up and down by turns. */
  strike(id: WeaponId, turn: number): void {
    const { x, k, hand } = this, w = WEAPONS[id];
    switch (w.kind) {
      case 'melee':
        if ('thrust' in w) this.strip('thrust', x + 6 * k, hand, (k * w.range) / 56, k).setOrigin(0, 0.5);
        else this.strip(id === 'axe' ? 'slash-wide' : id === 'daggers' ? 'slash-small' : 'slash', x + 2 * k, hand, (k * (w.range + 1)) / 42).setFlipY(turn % 2 > 0);
        break;
      case 'bow': this.shot('arrow', 56 * k, 330, k / DENSITY); break;
      case 'crossbow': this.shot('bolt', 56 * k, 240, k / DENSITY, 3.5 * k); break;
      case 'staff': this.shot(turn % w.every === w.every - 1 ? 'shot-surge' : 'shot-bolt', 50 * k, 620, k * 0.9); break;
      case 'chakram': {
        const disc = this.image('chakram', x + 10 * k, hand).setScale(k / DENSITY), half = (strikeTime(id) * 1000) / 2;
        this.scene.tweens.add({ targets: disc, x: x + 52 * k, duration: half, ease: 'Quad.easeOut', yoyo: true, onComplete: () => disc.destroy() });
        this.scene.tweens.add({ targets: disc, angle: 1100, duration: half * 2 });
        break;
      }
      case 'tome': {
        const rx = x + 36 * k, ry = this.y - 2 * k, rune = this.image('floor-rune', rx, ry).setScale(k / DENSITY).setAlpha(0);
        this.scene.tweens.add({ targets: rune, alpha: 1, duration: 260, hold: 420, onComplete: () => { rune.destroy(); this.blast(rx, ry - 4 * k); } });
        break;
      }
      case 'orbs': this.sent = turn % this.orbs.length; this.sentQ = 1;
    }
  }

  private blast(x: number, y: number): void {
    for (const [tint, scale] of [[0x9a5fe0, 5], [0xffffff, 2.4]] as const) {
      const flash = this.image('glow', x, y).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(scale * 0.4);
      this.scene.tweens.add({ targets: flash, scale, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    }
  }

  /** t: time in seconds. Orbs circle all the time, and a sent one makes a wider turn. */
  update(t: number, dt: number): void {
    const { radius, spin, range } = WEAPONS.orbs;
    this.sentQ = Math.max(0, this.sentQ - dt / 0.9);
    this.orbs.forEach((orb, i) => {
      const a = t * spin * 0.7 + (i * Math.PI * 2) / this.orbs.length, far = i === this.sent ? Math.sin(this.sentQ * Math.PI) : 0;
      const r = radius * 0.8 + (range * 0.5 - radius) * far;
      orb.setPosition(this.x + Math.cos(a) * r * this.k, this.hand + Math.sin(a) * r * this.k * 0.45);
    });
  }
}
