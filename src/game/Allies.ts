import type Phaser from 'phaser';
import { DENSITY, scaleOf } from '../art/images';
import { beatOf, FOE_POSE as POSE, STEPS, walkFrame, walksUpright } from '../art/poses';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import type { EnemyKind } from '../data/balance';
import { THRALL, WITCH } from '../data/bargains';
import type { GameScene } from '../scenes/GameScene';
import { heading } from '../world/grid';
import { Enemy } from './Enemy';
import type { Foe, Prey } from './Foe';

/** Those who fight for the hero, and the straw man who takes blows instead. Enemies take no notice of any but the last one. */

/** An enemy that anybody may attack: awake, above the floor and still alive. */
const isOpen = (e: Foe): boolean => !e.dead && e.vulnerable && !e.asleep;

/** A corpse that has got up, or somebody charmed for a while. Looks like the enemy it was. */
export class Thrall {
  private image: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private wait = 0.4;
  private windup = 0;
  private lash = 0;
  private anim = 0;
  private left = false;
  private moving = false;

  /** owner: the charmed enemy, who gets its body back afterwards. */
  constructor(private g: GameScene, readonly kind: EnemyKind, public x: number, public y: number, public time: number, readonly owner?: Enemy) {
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.image = g.add.image(x, y, kind, 'f0').setOrigin(0.5, 1).setScale(scaleOf(kind)).setTint(owner ? 0xff9fc8 : 0x9ff0b0);
  }

  update(dt: number): void {
    const { g } = this, hero = g.player, d = (e: Foe) => Math.hypot(e.x - this.x, e.cy - this.y + 8);
    this.time -= dt;
    this.wait -= dt;
    this.moving = false;
    const foe = g.enemies.filter((e) => isOpen(e) && d(e) < THRALL.sight).sort((a, b) => d(a) - d(b))[0];
    if (this.lash > 0) this.lash -= dt;
    else if (this.windup > 0) { if ((this.windup -= dt) <= 0) this.strike(foe); }
    else if (foe && d(foe) < THRALL.reach + foe.radius) {
      this.left = foe.x < this.x;
      if (this.wait <= 0) { this.windup = 0.3; this.wait = THRALL.every; }
    } else if (foe && g.grid.lineClear(this.x, this.y - 3, foe.x, foe.y - 3, 5)) this.walk(dt, Math.atan2(foe.y - this.y, foe.x - this.x));
    else if (Math.hypot(hero.x - this.x, hero.y - this.y) > 30) this.walk(dt, heading(g.grid, g.flow, this.x, this.y - 3, hero.x, hero.y - 3, 5));
    this.draw(dt);
  }

  private walk(dt: number, angle: number): void {
    const b = { x: this.x, y: this.y - 3 };
    this.g.grid.move(b, Math.cos(angle) * THRALL.speed * dt, Math.sin(angle) * THRALL.speed * dt, 5, 3);
    this.x = b.x;
    this.y = b.y + 3;
    this.moving = true;
    if (Math.abs(Math.cos(angle)) > 0.2) this.left = Math.cos(angle) < 0;
  }

  private strike(foe?: Foe): void {
    this.lash = 0.18;
    if (!foe) return;
    const { g, x, y } = this, a = Math.atan2(foe.cy - y + 8, foe.x - x);
    if (Math.hypot(foe.x - x, foe.cy - y + 8) > THRALL.reach + foe.radius + 8) return;
    g.fx.slash(x, y - 8, a, this.left, 0.7, 'slash-small');
    foe.hurt(THRALL.damage + THRALL.perFloor * g.floor, a, THRALL.knockback, false);
  }

  private draw(dt: number): void {
    this.anim += dt * 8;
    const { kind, image } = this, steps = walksUpright(kind);
    const frame = this.windup > 0 ? POSE.windup : this.lash > 0 ? POSE.strike : !this.moving ? POSE.stand : steps ? walkFrame(this.anim * (STEPS / 4)) : beatOf(kind)[Math.floor(this.anim) % 4];
    image.setFrame(`f${frame}`).setPosition(this.x, this.y + 1).setDepth(this.y).setFlipX(this.left);
    // The charm wears off: it comes to its senses little by little
    if (this.owner && this.time < 1) image.setAlpha(Math.sin(this.time * 30) > 0 ? 1 : 0.6);
    this.shadow.setPosition(this.x, this.y);
    if (Math.random() < dt * 3) this.g.fx.burst(this.owner ? 'blood' : 'soul', this.x, this.y - 18, 1);
  }

  destroy(): void {
    this.image.destroy();
    this.shadow.destroy();
  }
}

/** Frames of the Frog Prince: sitting, with a full mouth, two of a leap. */
const FROG = { sit: 0, full: 1, leap: 2 };
const HOP = { far: 30, time: 0.34, wait: 0.16, high: 12, lost: 150 };

/** Hops behind the hero and every now and then swallows somebody whole. */
export class Frog {
  private image: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private tongue: Phaser.GameObjects.Graphics;
  private hop = { t: 0, x0: 0, y0: 0, x1: 0, y1: 0 };
  private rest = 0;
  /** Seconds until it is hungry again, and how long its mouth stays full. */
  hunger = 3;
  private full = 0;
  private bite: { foe: Foe; t: number } | null = null;

  constructor(private g: GameScene, public x: number, public y: number) {
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6).setScale(0.8);
    this.image = g.add.image(x, y, 'prince', 'f0').setOrigin(0.5, 1).setScale(1 / DENSITY);
    this.tongue = g.add.graphics().setDepth(9041);
  }

  join(x: number, y: number): void {
    Object.assign(this, { x, y, bite: null, rest: 0.4 });
    this.hop.t = 0;
    this.tongue.clear();
  }

  update(dt: number): void {
    const { g, hop } = this, hero = g.player, away = Math.hypot(hero.x - this.x, hero.y - this.y);
    this.hunger -= dt;
    this.full -= dt;
    this.rest -= dt;
    let high = 0;
    this.tongue.clear();
    if (this.bite) this.swallow(dt);
    else if (hop.t > 0) {
      hop.t -= dt;
      const q = 1 - Math.max(0, hop.t) / HOP.time;
      this.x = hop.x0 + (hop.x1 - hop.x0) * q;
      this.y = hop.y0 + (hop.y1 - hop.y0) * q;
      high = Math.sin(q * Math.PI) * HOP.high;
      if (hop.t <= 0) { this.rest = HOP.wait; g.fx.burst('dust', this.x, this.y, 2); }
    } else if (away > HOP.lost) { g.fx.burst('ichor', this.x, this.y - 5, 8); this.join(hero.x, hero.y); }
    else if (this.hunger <= 0 && this.prey()) { this.bite = { foe: this.prey()!, t: 0 }; sfx.frog(); }
    else if (away > 24 && this.rest <= 0) this.leap(heading(g.grid, g.flow, this.x, this.y - 3, hero.x, hero.y - 3, 4), Math.min(HOP.far, away - 14));
    this.image.setPosition(this.x, this.y + 1 - high).setDepth(this.y)
      .setFrame(`f${this.bite || this.full > 0 ? FROG.full : hop.t > 0 ? FROG.leap + (hop.t < HOP.time / 2 ? 1 : 0) : FROG.sit}`);
    this.shadow.setPosition(this.x, this.y);
  }

  private leap(angle: number, far: number): void {
    const b = { x: this.x, y: this.y - 3 };
    this.g.grid.move(b, Math.cos(angle) * far, Math.sin(angle) * far, 4, 3);
    this.hop = { t: HOP.time, x0: this.x, y0: this.y, x1: b.x, y1: b.y + 3 };
    if (Math.abs(b.x - this.x) > 2) this.image.setFlipX(b.x < this.x);
  }

  /** The weakest enemy in reach. Bosses, shadows and living chests do not fit into its mouth. */
  private prey(): Foe | undefined {
    return this.g.enemies.filter((e) => e instanceof Enemy && e.kind !== 'mimic' && isOpen(e) && Math.hypot(e.x - this.x, e.cy - this.y) < WITCH.frogReach).sort((a, b) => a.hp - b.hp)[0];
  }

  private swallow(dt: number): void {
    const bite = this.bite!, { foe } = bite, mouth = { x: this.x, y: this.y - 7 };
    bite.t += dt;
    if (foe.dead || !this.g.enemies.includes(foe)) { this.bite = null; return; }
    this.image.setFlipX(foe.x < this.x);
    const q = Math.min(1, bite.t / 0.14);
    this.tongue.lineStyle(2.5, 0xd9607c, 1).lineBetween(mouth.x, mouth.y, mouth.x + (foe.x - mouth.x) * q, mouth.y + (foe.cy - mouth.y) * q);
    if (bite.t < 0.22) return;
    this.bite = null;
    this.hunger = WITCH.frogEvery;
    this.full = 1.6;
    foe.drain(foe.hp, '#a6e06a', 'ichor');
  }

  destroy(): void {
    this.image.destroy();
    this.shadow.destroy();
    this.tongue.destroy();
  }
}

/** Frames of the Tame Mimic: three steps and a wide open lid. */
const MIMIC = { steps: 3, bite: 3 }, MIMIC_LOST = 160;

/** A chest that has decided that the hero is its family. Whoever it bites to death leaves a coin. */
export class TameMimic {
  private image: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private wait = 0.5;
  private jaws = 0;
  private anim = 0;

  constructor(private g: GameScene, public x: number, public y: number) {
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.image = g.add.image(x, y, 'tame-mimic', 'f0').setOrigin(0.5, 1).setScale(scaleOf('tame-mimic'));
  }

  join(x: number, y: number): void { Object.assign(this, { x: x + 14, y: y + 4, wait: 0.5, jaws: 0 }); }

  update(dt: number): void {
    const { g } = this, hero = g.player, d = (e: Foe) => Math.hypot(e.x - this.x, e.cy - this.y + 6), away = Math.hypot(hero.x - this.x, hero.y - this.y);
    this.wait -= dt;
    this.jaws -= dt;
    let moved = false;
    const foe = g.enemies.filter((e) => isOpen(e) && d(e) < THRALL.sight).sort((a, b) => d(a) - d(b))[0];
    if (away > MIMIC_LOST) { g.fx.burst('dust', this.x, this.y - 5, 10); this.join(hero.x, hero.y); }
    else if (this.jaws > 0) { /* it chews */ }
    else if (foe && d(foe) < foe.radius + 14) {
      this.image.setFlipX(foe.x < this.x);
      if (this.wait <= 0) this.bite(foe);
    } else if (foe && g.grid.lineClear(this.x, this.y - 3, foe.x, foe.y - 3, 5)) moved = this.walk(dt, Math.atan2(foe.y - this.y, foe.x - this.x));
    else if (away > 26) moved = this.walk(dt, heading(g.grid, g.flow, this.x, this.y - 3, hero.x, hero.y - 3, 5));
    this.anim = moved ? this.anim + dt * 9 : 0;
    this.image.setFrame(`f${this.jaws > 0 ? MIMIC.bite : Math.floor(this.anim) % MIMIC.steps}`).setPosition(this.x, this.y + 1 - (moved ? Math.abs(Math.sin(this.anim * 1.6)) * 2 : 0)).setDepth(this.y);
    this.shadow.setPosition(this.x, this.y);
  }

  private walk(dt: number, angle: number): boolean {
    const b = { x: this.x, y: this.y - 3 };
    this.g.grid.move(b, Math.cos(angle) * ART.mimicSpeed * dt, Math.sin(angle) * ART.mimicSpeed * dt, 5, 3);
    this.x = b.x;
    this.y = b.y + 3;
    if (Math.abs(Math.cos(angle)) > 0.2) this.image.setFlipX(Math.cos(angle) < 0);
    return true;
  }

  private bite(foe: Foe): void {
    const { g } = this;
    this.wait = ART.mimicEvery;
    this.jaws = 0.25;
    sfx.mimicbite();
    foe.hurt(ART.mimicDamage + ART.mimicPerFloor * g.floor, Math.atan2(foe.cy - this.y + 6, foe.x - this.x), 60, false);
    if (foe.dead) g.dropLoose('silver', foe.x, foe.y);
  }

  destroy(): void {
    this.image.destroy();
    this.shadow.destroy();
  }
}

/** Blows it can take before it falls apart. */
const STRAW_BLOWS = 3;

/** Left where the hero was hit. Enemies are not very bright. */
export class StrawMan implements Prey {
  readonly slack = 0;
  private image: Phaser.GameObjects.Image;
  private blows = STRAW_BLOWS;
  private shaken = 0;

  constructor(private g: GameScene, readonly x: number, readonly y: number, private time: number) {
    this.image = g.add.image(x, y + 1, 'straw').setOrigin(0.5, 1).setScale(scaleOf('straw') * 1.15).setDepth(y);
  }

  get cy(): number { return this.y - 7; }
  get standing(): boolean { return this.time > 0 && this.blows > 0; }

  hurt(): boolean {
    if (this.shaken > 0) return false;
    this.blows--;
    this.shaken = 0.35;
    sfx.smash('foes');
    this.g.fx.burst('wood', this.x, this.cy, 10);
    return true;
  }

  update(dt: number): void {
    this.time -= dt;
    this.shaken -= dt;
    this.image.setAngle(this.shaken > 0 ? Math.sin(this.shaken * 60) * 12 : Math.sin(this.g.clock * 2) * 2);
  }

  destroy(): void {
    this.g.fx.burst('wood', this.x, this.cy, 18);
    this.image.destroy();
  }
}
