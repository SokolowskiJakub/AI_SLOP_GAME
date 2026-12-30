import type Phaser from 'phaser';
import { inWater } from '../art/decay';
import type { PropKind } from '../data/props';
import type { GameScene } from '../scenes/GameScene';
import { FLOOR, TILE } from '../world/grid';

/** Seconds between two rings on the water under someone who walks. */
const STEP = 0.24;
const CRUMBLE = [2.5, 6] as const, GRAINS = 26;
const DROPS = 0.5, SPORES = 0.22, DUST = 0.3, FLIES = 0.35, FIREFLIES = 1.6, BUBBLES = 1.1, ASH = 0.22, CINDERS = 0.5;
/** What flies are after. */
const ROTTEN: readonly PropKind[] = ['eggs', 'cocoon', 'pod', 'boneheap'];

/** Small movement in every room: dust in the Crypts, spores, flies and fireflies in the Nests, rings and bubbles on the water under the Bell, ash and cinders in the Foundry. */
export class Ambience {
  private last = new WeakMap<object, { x: number; y: number; t: number }>();
  private wait = 0;
  private second = 0;
  private third = 0;
  private vault = 1.5;

  constructor(private g: GameScene) {}

  update(dt: number): void {
    this.wait -= dt;
    this.second -= dt;
    this.third -= dt;
    const x = (FLOOR.c0 + Math.random() * (FLOOR.c1 - FLOOR.c0 + 1)) * TILE, y = (FLOOR.r0 + Math.random() * (FLOOR.r1 - FLOOR.r0 + 1)) * TILE;
    if (this.g.room.kind === 'secret' && (this.vault -= dt) < 0) { this.vault = CRUMBLE[0] + Math.random() * (CRUMBLE[1] - CRUMBLE[0]); this.trickle(x, y); }
    if (this.g.floor === 0) {
      if (this.wait < 0) { this.wait = DUST; this.speck(x, y); }
      return;
    }
    if (this.g.floor === 1) {
      if (this.wait < 0) { this.wait = SPORES; this.spore(x, y); }
      if (this.second < 0) {
        this.second = FLIES;
        const food = this.g.props.spotsOf(ROTTEN);
        if (food.length) this.fly(food[Math.floor(Math.random() * food.length)]);
      }
      if (this.third < 0) { this.third = FIREFLIES; this.firefly(x, y); }
      return;
    }
    if (this.g.floor === 3) {
      if (this.wait < 0) { this.wait = ASH; this.speck(x, y, 0x9a8c82); }
      if (this.second < 0) { this.second = CINDERS; this.cinder(x, y); }
      return;
    }
    if (this.second < 0) { this.second = BUBBLES; if (inWater(x, y)) this.bubbles(x, y); }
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

  /** A spark carried up by hot air; it glows even in the dark. */
  private cinder(x: number, y: number): void {
    const dot = this.g.add.image(x, y, 'px').setDepth(9004).setTint(Math.random() < 0.5 ? 0xffa04a : 0xff6a2a).setBlendMode('ADD').setScale(0.5).setAlpha(0);
    this.g.tweens.add({ targets: dot, alpha: 0.7, duration: 350, yoyo: true, hold: 900 });
    this.fade(dot, { x: x + Math.random() * 24 - 12, y: y - 26 - Math.random() * 22, duration: 1600 });
  }

  /** Dust falls slowly from the vault, or ash. */
  private speck(x: number, y: number, tint = 0xc9bda4): void {
    const dot = this.g.add.image(x, y - 12, 'px').setDepth(8985).setTint(tint).setScale(0.5).setAlpha(0);
    this.g.tweens.add({ targets: dot, alpha: 0.5, duration: 1200, yoyo: true, hold: 800 });
    this.fade(dot, { x: x + Math.random() * 16 - 8, y: y + 8 + Math.random() * 10, duration: 3200 });
  }

  /** A thin stream of sand from a crack in the vault of a hidden room. */
  private trickle(x: number, y: number): void {
    for (let i = 0; i < GRAINS; i++) {
      const at = x + Math.random() * 3 - 1.5, dot = this.g.add.image(at, y - 86, 'px').setDepth(8985).setTint(i % 3 ? 0xb8a888 : 0x8a7c66).setScale(i % 4 ? 0.5 : 0.8).setAlpha(0);
      this.g.tweens.add({ targets: dot, alpha: 0.75, delay: i * 55, duration: 120 });
      this.fade(dot, { x: at + (i % 5) - 2, y: y + Math.random() * 4, delay: i * 55, duration: 620, ease: 'Quad.easeIn' });
    }
    this.g.time.delayedCall(600, () => { if (this.g.room.kind === 'secret') this.g.fx.burst('dust', x, y, 8); });
  }

  private fly({ x, y }: { x: number; y: number }): void {
    const dot = this.g.add.image(x, y, 'px').setDepth(8985).setTint(0x15120f).setScale(0.6), turn = Math.random() * 7, wide = 6 + Math.random() * 7, way = Math.random() < 0.5 ? -1 : 1;
    this.g.tweens.addCounter({
      from: 0, to: 1, duration: 1800 + Math.random() * 1400,
      onUpdate: (tween) => {
        const t = (tween.getValue() ?? 0) * 14 * way + turn;
        dot.setPosition(x + Math.cos(t) * wide + Math.sin(t * 2.7) * 2, y - 8 + Math.sin(t * 1.4) * wide * 0.6);
      },
      onComplete: () => dot.destroy(),
    });
  }

  /** A single dot that glows even in the dark; eyes of an enemy always come in pairs and do not go out. */
  private firefly(x: number, y: number): void {
    const dot = this.g.add.image(x, y, 'px').setDepth(9004).setTint(0xd6f06a).setBlendMode('ADD').setScale(0.5).setAlpha(0);
    const glow = this.g.add.image(x, y, 'glow').setDepth(9004).setTint(0x8fb83a).setBlendMode('ADD').setScale(0.1).setAlpha(0);
    const to = { x: x + Math.random() * 50 - 25, y: y + Math.random() * 36 - 18, duration: 4800, ease: 'Sine.easeInOut' };
    this.g.tweens.add({ targets: dot, alpha: 0.95, duration: 600, yoyo: true, repeat: 3 });
    this.g.tweens.add({ targets: glow, alpha: 0.4, duration: 600, yoyo: true, repeat: 3 });
    this.fade(dot, to);
    this.fade(glow, to);
  }

  /** Something breathes under the water. */
  private bubbles(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      const dot = this.g.add.image(x + Math.random() * 5 - 2.5, y + 3 - i, 'px').setDepth(4).setTint(0xa9d3e2).setScale(0.5).setAlpha(0);
      this.g.tweens.add({ targets: dot, alpha: 0.75, y: y - 3 - i, delay: i * 220, duration: 600, onComplete: () => { dot.destroy(); this.ripple(x, y - 3, 0.35); } });
    }
  }

  private fade(targets: Phaser.GameObjects.Image, how: object): void {
    this.g.tweens.add({ targets, ...how, onComplete: () => targets.destroy() });
  }
}
