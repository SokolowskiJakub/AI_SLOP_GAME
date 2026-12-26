import type Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import type { GameScene } from '../scenes/GameScene';
import type { Lighting } from './Lighting';

/** An expanding ring; hurts when its edge passes the hero. A well-timed dodge gets through it. */
interface Ring { x: number; y: number; r: number; wait: number; speed: number; max: number; damage: number; hit: boolean }
/** A circle on the floor: first a warning, then an eruption and sometimes a puddle. */
interface Zone { x: number; y: number; radius: number; age: number; delay: number; damage: number; linger: number; color: number;
  /** A corpse that swells until it bursts. */
  corpse?: Phaser.GameObjects.Image;
  puddle?: Phaser.GameObjects.Image }

/** Colour of bile puddles. */
export const BILE = 0xa6c062;
const EDGE = 6;

/** Dangerous spots on the floor left by bosses and spitters. */
export class Hazards {
  private rings: Ring[] = [];
  private zones: Zone[] = [];
  /** Puddles lie under the characters, warnings glow above the darkness. */
  private ground: Phaser.GameObjects.Graphics;

  constructor(private g: GameScene) {
    this.ground = g.add.graphics().setDepth(5);
  }

  get active(): readonly (Ring | Zone)[] { return [...this.rings, ...this.zones]; }

  clear(): void {
    for (const z of this.zones) { z.corpse?.destroy(); z.puddle?.destroy(); }
    this.rings = [];
    this.zones = [];
    this.ground.clear();
  }

  ring(x: number, y: number, { speed, max, damage }: { speed: number; max: number; damage: number }, wait = 0): void {
    this.rings.push({ x, y, r: 0, wait, speed, max, damage, hit: false });
  }

  zone(x: number, y: number, { radius, delay, damage, linger = 0 }: { radius: number; delay: number; damage: number; linger?: number }, color: number, corpse?: Phaser.GameObjects.Image): void {
    this.zones.push({ x, y, radius, delay, damage, linger, color, corpse, age: 0 });
  }

  update(dt: number): void {
    const p = this.g.player;
    for (const r of this.rings) {
      if (r.wait > 0) {
        r.wait -= dt;
        if (r.wait > 0) continue;
        sfx.toll();
        this.g.shake(0.005, 200);
        this.g.fx.burst('ember', r.x, r.y, 24);
      }
      r.r += r.speed * dt;
      if (!r.hit && Math.abs(Math.hypot(p.x - r.x, p.y - 3 - r.y) - r.r) < EDGE) r.hit = p.hurt(r.damage, r.x, r.y);
    }
    this.rings = this.rings.filter((r) => r.r < r.max);
    for (const z of this.zones) {
      const before = z.age;
      z.age += dt;
      const inside = Math.hypot(p.x - z.x, p.y - 3 - z.y) < z.radius + 2;
      if (before < z.delay && z.age >= z.delay) {
        z.corpse?.destroy();
        sfx.blast();
        this.g.fx.burst(z.color === BILE ? 'ichor' : 'violet', z.x, z.y, z.corpse ? 40 : 18);
        this.g.shake(0.003, 90);
        if (inside) p.hurt(z.damage, z.x, z.y);
        if (z.linger) z.puddle = this.g.add.image(z.x, z.y, 'puddle').setDepth(5).setAlpha(0);
        if (z.color === BILE) this.g.leaveDecal({ x: z.x, y: z.y, kind: 'ichor', seed: Math.floor(Math.random() * 1e9) });
      } else if (z.age > z.delay && inside && z.age < z.delay + z.linger - 0.3) p.hurt(z.damage, z.x, z.y);
    }
    this.zones = this.zones.filter((z) => {
      if (z.age < z.delay + z.linger) return true;
      z.puddle?.destroy();
      return false;
    });
  }

  draw(over: Phaser.GameObjects.Graphics, time: number): void {
    this.ground.clear();
    for (const z of this.zones) {
      const left = z.delay + z.linger - z.age;
      if (z.age >= z.delay) {
        const q = Math.min(1, left / 0.6, (z.age - z.delay) / 0.12);
        this.ground.fillStyle(z.color, 0.22 * q).fillCircle(z.x, z.y, z.radius);
        this.ground.lineStyle(1, z.color, 0.7 * q).strokeCircle(z.x, z.y, z.radius);
        z.puddle?.setAlpha(q).setDisplaySize(z.radius * 2 * (0.7 + 0.3 * q), z.radius * 1.35 * (0.7 + 0.3 * q));
        for (let i = 0; i < 3; i++) {
          const a = time * 0.9 + i * 2.1 + z.x, b = (time * 1.7 + i * 0.33) % 1;
          this.ground.lineStyle(1, 0xffffff, 0.35 * q * (1 - b)).strokeCircle(z.x + Math.cos(a) * z.radius * 0.5, z.y + Math.sin(a) * z.radius * 0.45, 1 + b * 3);
        }
        continue;
      }
      const q = z.age / z.delay;
      z.corpse?.setScale(scaleOf(z.corpse.texture.key) * (1 + q * 0.3 + Math.sin(time * 40) * 0.04 * q)).setTint(Math.sin(time * 28) > 0.3 ? 0xf4ff9a : 0xffffff);
      over.fillStyle(z.color, 0.14).fillCircle(z.x, z.y, z.radius);
      over.fillStyle(z.color, 0.3).fillCircle(z.x, z.y, z.radius * q);
      over.lineStyle(1.5, z.color, 0.6 + 0.4 * q).strokeCircle(z.x, z.y, z.radius);
    }
    for (const r of this.rings) {
      if (r.wait > 0) continue;
      const fade = Math.min(1, (r.max - r.r) / 60);
      over.lineStyle(7, 0xd0702f, 0.28 * fade).strokeCircle(r.x, r.y, r.r);
      over.lineStyle(2, 0xffe9a3, 0.95 * fade).strokeCircle(r.x, r.y, r.r);
    }
  }

  light(L: Lighting): void {
    for (const z of this.zones) if (z.age >= z.delay) L.add(z.x, z.y, 'small', 0.75);
  }
}
