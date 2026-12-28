import type Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ENEMIES } from '../data/balance';
import type { Culprit } from '../data/culprits';
import { FORM } from '../data/transformations';
import type { GameScene } from '../scenes/GameScene';
import { Gaze } from './Gaze';
import type { Lighting } from './Lighting';

/** An expanding ring; hurts when its edge passes the hero. A well-timed dodge gets through it. */
interface Ring { by: Culprit; x: number; y: number; r: number; wait: number; speed: number; max: number; damage: number; hit: boolean }
/** A circle on the floor: first a warning, then an eruption and sometimes a puddle. */
interface Zone { by: Culprit; x: number; y: number; radius: number; age: number; delay: number; damage: number; linger: number; color: number;
  /** A corpse that swells until it bursts. */
  corpse?: Phaser.GameObjects.Image;
  /** The floor breaking open. */
  crack?: Phaser.GameObjects.Image;
  glob?: Glob;
  puddle?: Phaser.GameObjects.Image }
/** A blob of bile on its way from a mouth to the floor, and its shadow. */
interface Glob { x: number; y: number; arc: number; image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image }

/** A web on the floor. */
interface Web { x: number; y: number; age: number; image: Phaser.GameObjects.Image }

/** Fire left behind by a dodge; it does not care whom it burns. */
interface Flame { x: number; y: number; age: number; image: Phaser.GameObjects.Image }

/** Colour of bile puddles. */
export const BILE = 0xa6c062;
/** Colour of rifts in the floor. */
export const RIFT = 0xc79bf0;
const EDGE = 6;
/** Radius of the drawn crack in world pixels, and how long it stays after the eruption. */
const CRACK = 19, HEAL = 500;
/** Frames per second of the bile: in flight and bubbling on the floor. */
const WOBBLE = 11, BUBBLE = 3.5;

/** Dangerous spots on the floor left by bosses and enemies. */
export class Hazards {
  private rings: Ring[] = [];
  private zones: Zone[] = [];
  webs: Web[] = [];
  flames: Flame[] = [];
  /** The eye of the last arena while it is open. */
  gaze: Gaze | null = null;
  /** Puddles lie under the characters, warnings glow above the darkness. */
  private ground: Phaser.GameObjects.Graphics;

  constructor(private g: GameScene) {
    this.ground = g.add.graphics().setDepth(5);
  }

  get active(): readonly (Ring | Zone)[] { return [...this.rings, ...this.zones]; }

  clear(): void {
    for (const z of this.zones) { z.corpse?.destroy(); z.crack?.destroy(); z.puddle?.destroy(); this.drop(z); }
    this.gaze?.destroy();
    this.gaze = null;
    for (const w of this.webs) w.image.destroy();
    for (const f of this.flames) f.image.destroy();
    this.webs = [];
    this.flames = [];
    this.rings = [];
    this.zones = [];
    this.ground.clear();
  }

  /** by: who gets the blame when it hurts the hero, here and below. */
  ring(by: Culprit, x: number, y: number, { speed, max, damage }: { speed: number; max: number; damage: number }, wait = 0): void {
    this.rings.push({ by, x, y, r: 0, wait, speed, max, damage, hit: false });
  }

  /** The Sleeper's Gaze: time: how long the eye opens; rays: how many beams come out of it. */
  openEye(time: number, rays: number): void {
    this.gaze?.destroy();
    this.gaze = new Gaze(this.g, time, rays);
  }

  /** crack: the floor breaks open there and crystals shoot out; corpse: something that swells and bursts there; from: the mouth that spits the bile, which then flies there in an arc. */
  zone(by: Culprit, x: number, y: number, { radius, delay, damage, linger = 0 }: { radius: number; delay: number; damage: number; linger?: number }, color: number, { corpse, from, crack }: { corpse?: Phaser.GameObjects.Image; from?: { x: number; y: number }; crack?: boolean } = {}): void {
    const z: Zone = { by, x, y, radius, delay, damage, linger, color, corpse, age: 0 };
    if (from) z.glob = {
      ...from, arc: 18 + Math.hypot(x - from.x, y - from.y) * 0.22,
      image: this.g.add.image(from.x, from.y, 'bile-glob', 'f0').setDepth(9004).setScale((scaleOf('bile-glob') * radius) / 18),
      shadow: this.g.add.image(from.x, from.y, 'item-shadow').setDepth(6),
    };
    if (crack) z.crack = this.g.add.image(x, y, 'rift-crack', 'f0').setDepth(5).setScale((scaleOf('rift-crack') * radius) / CRACK).setFlipX(Math.random() < 0.5).setFlipY(Math.random() < 0.5);
    this.zones.push(z);
  }

  /** A web opens where the ball landed. */
  web(x: number, y: number): void {
    sfx.web();
    this.webs.push({ x, y, age: 0, image: this.g.add.image(x, y, 'web-net', 'f0').setDepth(5).setScale(scaleOf('web-net')) });
  }

  /** Fire Trail: a flame on the floor. The hero has a moment to step away from it. */
  flame(x: number, y: number): void {
    this.flames.push({ x, y, age: Math.random() * -0.1, image: this.g.add.image(x, y + 2, 'flame', 'f0').setOrigin(0.5, 1).setDepth(y).setScale(0.5).setFlipX(Math.random() < 0.5) });
  }

  private updateFlames(dt: number): void {
    const { trailTime, trailRadius, trailHurt, trailArm } = FORM, p = this.g.player;
    // The floor is seen at an angle, so distances along it are shorter up and down
    const inside = (f: Flame, x: number, y: number, radius: number) => Math.hypot(x - f.x, (y - 2 - f.y) * 1.4) < trailRadius + radius;
    this.flames = this.flames.filter((f) => {
      f.age += dt;
      const left = trailTime - f.age;
      if (left <= 0) { f.image.destroy(); return false; }
      f.image.setFrame(`f${Math.floor(f.age * 10 + f.x) & 3}`).setScale(0.5 * Math.min(1, 0.4 + left * 1.5, 0.4 + f.age * 5)).setAlpha(Math.min(1, left * 3));
      for (const e of this.g.enemies) if (e.vulnerable && inside(f, e.x, e.y, e.radius * 0.6)) e.ignite();
      if (f.age > trailArm && !p.dead && !p.has('ironBoots') && inside(f, p.x, p.y, 0)) p.hurt(trailHurt, f.x, f.y, 'trail');
      if (Math.random() < dt * 2) this.g.fx.burst('ember', f.x, f.y - 6, 1);
      return true;
    });
  }

  private updateWebs(dt: number): void {
    const { radius, linger } = ENEMIES.weaver.web, p = this.g.player;
    this.webs = this.webs.filter((w) => {
      w.age += dt;
      const inside = !p.dead && Math.hypot(p.x - w.x, (p.y - 2 - w.y) * 1.5) < radius, torn = inside && p.dodging && w.age > 0.1;
      if (torn) { sfx.web(); this.g.fx.burst('bone', w.x, w.y, 14); }
      else if (inside) p.snare(0.12);
      if (!torn && w.age < linger) {
        w.image.setFrame(`f${Math.min(2, Math.floor(w.age / 0.07))}`).setAlpha(Math.min(1, (linger - w.age) / 0.6));
        return true;
      }
      w.image.destroy();
      return false;
    });
  }

  private drop(z: Zone): void {
    z.glob?.image.destroy();
    z.glob?.shadow.destroy();
    delete z.glob;
  }

  /** q: share of the way, from 0 to 1. The blob turns the way it flies and drips behind. */
  private fly(z: Zone, { x, y, arc, image, shadow }: Glob, q: number): void {
    const at = (k: number) => [x + (z.x - x) * k, y + (z.y - y) * k - 4 * arc * k * (1 - k)];
    const [gx, gy] = at(q), [nx, ny] = at(q + 0.02);
    image.setPosition(gx, gy).setRotation(Math.atan2(ny - gy, nx - gx)).setFrame(`f${Math.floor(z.age * WOBBLE) % 4}`);
    shadow.setPosition(gx, y + 13 + (z.y - y - 13) * q).setScale(0.45 + 0.45 * Math.abs(2 * q - 1)).setAlpha(0.45 + 0.4 * q);
    if (Math.random() < 0.3) this.g.fx.burst('ichor', gx, gy, 1);
  }

  /** Crystals shoot out of the crack, which then closes. */
  private erupt(z: Zone, crack: Phaser.GameObjects.Image): void {
    const y = z.y + z.radius * 0.5;
    this.g.fx.play('rift-burst', z.x, y, 4, 0.36, { scale: z.radius / CRACK, originY: 1, depth: 9002, flip: Math.random() < 0.5 });
    this.g.tweens.add({ targets: crack.setFrame('f3'), alpha: 0, duration: HEAL, onComplete: () => crack.destroy() });
    delete z.crack;
  }

  update(dt: number): void {
    const p = this.g.player;
    this.updateWebs(dt);
    this.updateFlames(dt);
    if (this.gaze && !this.gaze.update(dt)) { this.gaze.destroy(); this.gaze = null; }
    for (const r of this.rings) {
      if (r.wait > 0) {
        r.wait -= dt;
        if (r.wait > 0) continue;
        sfx.toll();
        this.g.shake(0.005, 200);
        this.g.fx.burst('ember', r.x, r.y, 24);
      }
      r.r += r.speed * dt;
      if (!r.hit && Math.abs(Math.hypot(p.x - r.x, p.y - 3 - r.y) - r.r) < EDGE) r.hit = p.hurt(r.damage, r.x, r.y, r.by);
    }
    this.rings = this.rings.filter((r) => r.r < r.max);
    for (const z of this.zones) {
      const before = z.age;
      z.age += dt;
      if (z.glob && z.age < z.delay) this.fly(z, z.glob, z.age / z.delay);
      const inside = Math.hypot(p.x - z.x, p.y - 3 - z.y) < z.radius + 2;
      if (before < z.delay && z.age >= z.delay) {
        z.corpse?.destroy();
        this.drop(z);
        if (z.crack) sfx.rift(); else sfx.blast();
        if (z.crack) this.erupt(z, z.crack);
        if (z.color === BILE) this.g.fx.play('bile-splash', z.x, z.y + z.radius * 0.45, 4, 0.34, { scale: (z.radius * 2.3) / 44, originY: 1, depth: z.y + z.radius * 0.45 });
        this.g.fx.burst(z.color === BILE ? 'ichor' : 'violet', z.x, z.y, z.corpse ? 40 : 18);
        this.g.shake(0.003, 90);
        if (inside) p.hurt(z.damage, z.x, z.y, z.by);
        if (z.linger) z.puddle = this.g.add.image(z.x, z.y, 'bile-puddle', 'f0').setDepth(5).setAlpha(0).setFlipX(Math.random() < 0.5);
        if (z.color === BILE) this.g.leaveDecal({ x: z.x, y: z.y, kind: 'ichor', seed: Math.floor(Math.random() * 1e9) });
      } else if (z.age > z.delay && inside && z.age < z.delay + z.linger - 0.3 && !p.has('ironBoots')) p.hurt(z.damage, z.x, z.y, z.by);
    }
    this.zones = this.zones.filter((z) => {
      if (z.age < z.delay + z.linger) return true;
      z.puddle?.destroy();
      return false;
    });
  }

  draw(over: Phaser.GameObjects.Graphics, time: number): void {
    this.ground.clear();
    this.gaze?.draw(over, time);
    for (const z of this.zones) {
      const left = z.delay + z.linger - z.age;
      if (z.age >= z.delay) {
        const q = Math.min(1, left / 0.6, (z.age - z.delay) / 0.12);
        this.ground.fillStyle(z.color, 0.22 * q).fillCircle(z.x, z.y, z.radius);
        this.ground.lineStyle(1, z.color, 0.7 * q).strokeCircle(z.x, z.y, z.radius);
        z.puddle?.setFrame(`f${Math.floor(z.age * BUBBLE) % 2}`).setAlpha(q * 0.92).setDisplaySize(z.radius * 2.1 * (0.6 + 0.4 * q), z.radius * 1.4 * (0.6 + 0.4 * q));
        for (let i = 0; i < 3; i++) {
          const a = time * 0.9 + i * 2.1 + z.x, b = (time * 1.7 + i * 0.33) % 1;
          this.ground.lineStyle(1, 0xffffff, 0.35 * q * (1 - b)).strokeCircle(z.x + Math.cos(a) * z.radius * 0.5, z.y + Math.sin(a) * z.radius * 0.45, 1 + b * 3);
        }
        continue;
      }
      const q = z.age / z.delay;
      z.corpse?.setScale(scaleOf(z.corpse.texture.key) * (1 + q * 0.3 + Math.sin(time * 40) * 0.04 * q)).setTint(Math.sin(time * 28) > 0.3 ? 0xf4ff9a : 0xffffff);
      z.crack?.setFrame(`f${Math.min(2, Math.floor(q * 3.4))}`);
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
    for (const z of this.zones) if (z.age >= z.delay || z.crack) L.add(z.x, z.y, 'small', 0.75);
    this.gaze?.light(L);
    for (const w of this.webs) L.add(w.x, w.y, 'small', 0.35);
    for (const f of this.flames) L.add(f.x, f.y - 4, 'small', 0.8);
  }
}
