import Phaser from 'phaser';
import { DENSITY, scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ATTACKS } from '../data/bosses';
import type { GameScene } from '../scenes/GameScene';
import type { Lighting } from './Lighting';

/** The middle of the arena, where the eye is carved in the floor. */
const EYE = { x: 240, y: 128 };
/** Seconds the eye needs to shut, and how long a drawing of the beam and of its end is shown. */
const SHUT = 0.5, FRAME = 0.07;
/** How far the iris may look to the side, across and down. */
const LOOK = { x: 11, y: 5 };
const VIOLET = 0xc79bf0;

interface Ray { angle: number; length: number; pieces: Phaser.GameObjects.Image[]; end: Phaser.GameObjects.Image }

/**
 * The Gaze of the Sleeper: the eye in the floor opens and a beam sweeps the room from it.
 * Statues and everything else that stops arrows gives cover. The beam moves as fast as a hero running halfway to the wall,
 * so it can be outrun close to the eye, waited out behind a statue or dodged through.
 */
export class Gaze {
  readonly x = EYE.x;
  readonly y = EYE.y;
  readonly rays: Ray[] = [];
  /** 1 clockwise, -1 the other way. */
  readonly sign: number;
  private age = 0;
  private lit = false;
  private hush?: () => void;
  private eye: Phaser.GameObjects.Image;
  private iris: Phaser.GameObjects.Image;

  /** open: how long the eye opens; the first ray starts behind the hero's back, seen from the side it is going to come from. */
  constructor(private g: GameScene, private open: number, count: number) {
    const c = ATTACKS.gaze, p = g.player;
    this.sign = Math.random() < 0.5 ? 1 : -1;
    const start = Math.atan2(p.y - 3 - EYE.y, p.x - EYE.x) - this.sign * c.lead;
    this.eye = g.add.image(EYE.x, EYE.y, 'gaze-eye', 'f0').setScale(scaleOf('gaze-eye')).setDepth(3).setAlpha(0);
    this.iris = g.add.image(EYE.x, EYE.y, 'gaze-iris').setScale(scaleOf('gaze-iris')).setDepth(4).setAlpha(0);
    for (let i = 0; i < count; i++)
      this.rays.push({ angle: start + (i * Math.PI * 2) / count, length: 0, pieces: [], end: g.add.image(0, 0, 'gaze-hit', 'f0').setScale(scaleOf('gaze-hit')).setDepth(9004).setVisible(false) });
    sfx.gaze();
  }

  /** Whether the beam burns now. */
  get burning(): boolean { return this.age >= this.open && this.age < this.open + ATTACKS.gaze.time; }

  /** False when the eye has shut. */
  update(dt: number): boolean {
    const c = ATTACKS.gaze, p = this.g.player;
    this.age += dt;
    for (const ray of this.rays) {
      if (this.burning) ray.angle += this.sign * c.turn * (this.rays.length > 1 ? c.rageTurn : 1) * dt;
      ray.length = this.reach(ray.angle);
    }
    if (this.burning) {
      if (!this.lit) { this.lit = true; this.hush = sfx.gazeBeam(); this.g.shake(0.006, 260); this.g.fx.burst('violet', EYE.x, EYE.y, 40); }
      const dx = p.x - EYE.x, dy = p.y - 3 - EYE.y;
      const caught = Math.hypot(dx, dy * 1.5) < c.eye || this.rays.some(({ angle, length }) => {
        const along = dx * Math.cos(angle) + dy * Math.sin(angle);
        return along > 0 && along < length + 2 && Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) < c.half + 2;
      });
      if (caught && !p.dead) p.hurt(c.damage, EYE.x, EYE.y, 'sleeper');
      for (const { angle, length } of this.rays) if (Math.random() < dt * 22) this.g.fx.burst(Math.random() < 0.5 ? 'violet' : 'stone', EYE.x + Math.cos(angle) * length, EYE.y + Math.sin(angle) * length, 2);
    }
    return this.age < this.open + c.time + SHUT;
  }

  /** Distance from the eye to the first thing that stops the beam. */
  private reach(angle: number): number {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    let d = 0;
    while (d < 400 && !this.g.grid.stopsShot(EYE.x + cos * d, EYE.y + sin * d)) d += 2;
    return d;
  }

  draw(over: Phaser.GameObjects.Graphics, time: number): void {
    const c = ATTACKS.gaze, { burning, age, open } = this, shutting = Math.max(0, age - open - c.time) / SHUT;
    // Shut, half open, wide open, and back again
    const wide = age < open ? Math.floor((age / open) * 3) : shutting ? Math.floor((1 - shutting) * 2.99) : 2;
    this.eye.setFrame(`f${Math.min(2, wide)}`).setAlpha(Math.min(1, age * 5, (1 - shutting) * 3));
    const { angle } = this.rays[0], two = this.rays.length > 1;
    // With two beams there is no single place to look at, so the iris trembles in the middle.
    this.iris.setAlpha(wide >= 2 && !shutting ? 1 : 0).setPosition(EYE.x + (two ? Math.sin(time * 50) * 0.7 : Math.cos(angle) * LOOK.x), EYE.y + (two ? 0 : Math.sin(angle) * LOOK.y));
    for (const ray of this.rays) {
      if (burning) this.drawRay(ray, time);
      else {
        for (const o of [...ray.pieces, ray.end]) o.setVisible(false);
        if (age < open) this.drawWarning(over, ray, age / open);
      }
    }
  }

  /** Where the beam will start and which way it will go. */
  private drawWarning(over: Phaser.GameObjects.Graphics, { angle, length }: Ray, q: number): void {
    const cos = Math.cos(angle), sin = Math.sin(angle), from = 18;
    for (let i = 1; i <= 5; i++) {
      const a = angle + this.sign * i * 0.13 * q, l = Math.min(length, this.reach(a));
      over.lineStyle(1, VIOLET, 0.4 * q * (1 - i / 6)).lineBetween(EYE.x + Math.cos(a) * from, EYE.y + Math.sin(a) * from, EYE.x + Math.cos(a) * l, EYE.y + Math.sin(a) * l);
    }
    over.lineStyle(1 + 1.5 * q, q > 0.8 && Math.floor(q * 40) % 2 ? 0xffffff : VIOLET, 0.35 + 0.6 * q).lineBetween(EYE.x + cos * from, EYE.y + sin * from, EYE.x + cos * length, EYE.y + sin * length);
  }

  /** The beam is a row of pieces, the last one cut to length. */
  private drawRay(ray: Ray, time: number): void {
    const { angle, length } = ray, size = this.g.textures.getFrame('gaze-beam', 'f0').width / DENSITY, frame = Math.floor(time / FRAME) % 4;
    const from = 9, cos = Math.cos(angle), sin = Math.sin(angle), count = Math.ceil((length - from) / size);
    while (ray.pieces.length < count) ray.pieces.push(this.g.add.image(0, 0, 'gaze-beam', 'f0').setOrigin(0, 0.5).setScale(1 / DENSITY).setDepth(9003));
    const pulse = 1 + Math.sin(time * 34) * 0.08;
    ray.pieces.forEach((piece, i) => {
      const at = from + i * size;
      piece.setVisible(i < count);
      if (i >= count) return;
      piece.setFrame(`f${frame}`).setPosition(EYE.x + cos * at, EYE.y + sin * at).setRotation(angle).setScale(1 / DENSITY, pulse / DENSITY);
      piece.setCrop(0, 0, Math.min(size, length - at) * DENSITY, piece.height);
    });
    ray.end.setVisible(true).setFrame(`f${Math.floor(time / FRAME) % 4}`).setPosition(EYE.x + cos * length, EYE.y + sin * length).setRotation(time * 3);
  }

  light(L: Lighting): void {
    const q = Math.min(1, this.age / this.open);
    L.add(EYE.x, EYE.y, 'torch', 0.4 + 0.6 * q);
    for (const { angle, length } of this.rays)
      for (let d = 24; d <= length; d += 24) L.add(EYE.x + Math.cos(angle) * d, EYE.y + Math.sin(angle) * d, 'small', this.burning ? 0.95 : 0.35 * q);
  }

  destroy(): void {
    this.hush?.();
    this.eye.destroy();
    this.iris.destroy();
    for (const ray of this.rays) { ray.end.destroy(); ray.pieces.forEach((p) => p.destroy()); }
  }
}
