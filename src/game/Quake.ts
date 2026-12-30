import Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { sfx } from '../core/sfx';
import type { Culprit } from '../data/culprits';
import type { GameScene } from '../scenes/GameScene';
import { FLOOR, TILE } from '../world/grid';
import type { Lighting } from './Lighting';

/** delay: how long the cracks run ahead before the wave starts; halfArc: half of the angle of the cone, in radians. */
export interface Tremor { delay: number; speed: number; halfArc: number; damage: number }

/** The front starts this far from the feet and hurts this far on both sides of itself. */
const START = 9, EDGE = 6;
/** A slab gets up just before the front, falls behind it, and then its joints cool down. Seconds. */
const RISE = 0.05, FALL: [number, number] = [0.14, 0.32], COOL = 0.9;
/** How high whole slabs and their quarters jump, and how many slabs break into four. */
const HIGH: Record<'whole' | 'part', [number, number]> = { whole: [5, 10], part: [7, 19] }, BROKEN = 0.7;
/** Angle between two lines along which the floor is measured, and the number of cracks in a wide cone and in a narrow one. */
const STEP = 0.05, CRACKS = [4, 2], WIDE = 0.3;
/** Between the floor and the things that lie on it. */
const DEPTH = 0.9;
const SIGN = 0xff4a3a, HOLE = 0x0b0708, SIDE = { light: 0x5a4a43, dark: 0x2b2122 }, RIM = 0xb8a48f;
/** From cold to almost white. */
const HEAT = [0x3a1510, 0x7d2a16, 0xc4461a, 0xf0782a, 0xffb050];

interface Ray { angle: number; reach: number }
type Box = [x: number, y: number, w: number, h: number];
/** A piece of the floor; at: its distance from the feet; fall: how long it is in the air; joints: what glows around it later. */
interface Slab { x: number; y: number; size: number; at: number; high: number; fall: number; tilt: number; joints: Box[]; image: Phaser.GameObjects.Image | null; up: boolean }
/** A part of a crack, in steps of whole pixels like everything else on the floor. */
interface Crack { steps: Box[]; at: number; main: boolean }

/** A line from one point to the other in a few straight steps. */
function stairs(x0: number, y0: number, x1: number, y1: number): Box[] {
  const flat = Math.abs(x1 - x0) > Math.abs(y1 - y0), n = Math.max(1, Math.round(Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0)))), out: Box[] = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay, bx, by] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, y0 + ((y1 - y0) * (i + 1)) / n].map(Math.round);
    out.push(flat ? [Math.min(ax, bx), ay, Math.abs(bx - ax) + 1, 1] : [ax, Math.min(ay, by), 1, Math.abs(by - ay) + 1]);
  }
  return out;
}

const heat = (q: number): number => HEAT[Phaser.Math.Clamp(Math.floor(q * HEAT.length), 0, HEAT.length - 1)];

/**
 * A wave that runs through the floor in a cone, away from the hammer of the Bellfounder: slabs burst out of the ground and fall back into hot joints.
 * It goes where the hero stood when he landed, so a step to the side is enough, and so is a dodge through the front. Whatever stands on the floor stops it.
 */
export class Quake {
  private age = 0;
  private hit = false;
  private runs = false;
  private readonly rays: Ray[] = [];
  private readonly slabs: Slab[] = [];
  private readonly cracks: Crack[] = [];
  private readonly far: number;
  /** What lies under the slabs, and the light on their edges. */
  private readonly floor: Phaser.GameObjects.Graphics;
  private readonly crest: Phaser.GameObjects.Graphics;

  constructor(private g: GameScene, private by: Culprit, readonly x: number, readonly y: number, readonly dir: number, private c: Tremor) {
    const half = Math.ceil(c.halfArc / STEP);
    for (let i = -half; i <= half; i++) { const angle = dir + (i / half) * c.halfArc; this.rays.push({ angle, reach: this.measure(angle) }); }
    this.far = Math.max(...this.rays.map((r) => r.reach));
    this.floor = g.add.graphics().setDepth(DEPTH);
    this.crest = g.add.graphics().setDepth(DEPTH + 0.06);
    this.lift();
    const count = CRACKS[c.halfArc > WIDE ? 0 : 1];
    for (let i = 0; i < count; i++) this.split(dir + (((i + 0.5) / count) * 2 - 1) * c.halfArc * 0.85);
  }

  /** Distance of the front from the feet; before it starts, 0. */
  get front(): number { return this.runs ? START + (this.age - this.c.delay) * this.c.speed : 0; }

  /** Whether the wave comes through this place; slack: how far beside the cone still counts. */
  covers(x: number, y: number, slack = 0): boolean {
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy), off = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.dir), { halfArc } = this.c;
    if (d < START) return true;
    if (Math.abs(off) > halfArc + slack / d) return false;
    const ray = this.rays[Phaser.Math.Clamp(Math.round(((off / halfArc + 1) / 2) * (this.rays.length - 1)), 0, this.rays.length - 1)];
    return d < ray.reach + 4;
  }

  private measure(angle: number): number {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    let d = START;
    while (d < 520 && !this.g.grid.solidAt(this.x + cos * d, this.y + sin * d)) d += 2;
    return d;
  }

  /** Cuts the floor inside the cone into slabs: whole ones, and quarters at its edges and wherever a slab breaks. */
  private lift(): void {
    const add = (x: number, y: number, size: number) => {
      const cx = x + size / 2, cy = y + size / 2;
      if (!this.covers(cx, cy) || this.g.grid.solidAt(cx, cy)) return;
      const part = size < TILE, at = Math.hypot(cx - this.x, cy - this.y), joints: Box[] = [];
      for (let i = part ? 1 : 3; i > 0; i--) {
        const long = Phaser.Math.Between(2, size - 2), from = Phaser.Math.Between(0, size - long);
        joints.push(Math.random() < 0.5 ? [x + from, y, long, 1] : [x, y + from, 1, long]);
      }
      this.slabs.push({ x, y, size, at, high: Phaser.Math.FloatBetween(...HIGH[part ? 'part' : 'whole']), fall: Phaser.Math.FloatBetween(...FALL), tilt: (Math.random() - 0.5) * (part ? 0.9 : 0.2), joints, image: null, up: false });
    };
    for (let r = FLOOR.r0; r <= FLOOR.r1; r++) for (let c = FLOOR.c0; c <= FLOOR.c1; c++) {
      const x = c * TILE, y = r * TILE, h = TILE / 2, parts = [[0, 0], [h, 0], [0, h], [h, h]];
      if (Math.random() > BROKEN && parts.every(([px, py]) => this.covers(x + px + h / 2, y + py + h / 2))) add(x, y, TILE);
      else for (const [px, py] of parts) add(x + px, y + py, h);
    }
  }

  /** A jagged crack from the feet to the wall, with short ones that branch off. */
  private split(angle: number): void {
    const reach = this.measure(angle), nx = -Math.sin(angle), ny = Math.cos(angle);
    let x0 = this.x + Math.cos(angle) * 4, y0 = this.y + Math.sin(angle) * 4;
    for (let d = START; d < reach; d += Phaser.Math.Between(5, 10)) {
      const off = (Math.random() - 0.5) * (5 + d * 0.06), x1 = this.x + Math.cos(angle) * d + nx * off, y1 = this.y + Math.sin(angle) * d + ny * off;
      if (this.g.grid.solidAt(x1, y1)) break;
      this.cracks.push({ steps: stairs(x0, y0, x1, y1), at: d, main: true });
      if (Math.random() < 0.4) { const a = angle + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.FloatBetween(0.6, 1.2), l = Phaser.Math.Between(5, 11), x2 = x1 + Math.cos(a) * l, y2 = y1 + Math.sin(a) * l; if (!this.g.grid.solidAt(x2, y2)) this.cracks.push({ steps: stairs(x1, y1, x2, y2), at: d + l, main: false }); }
      [x0, y0] = [x1, y1];
    }
  }

  /** False when the last joint has cooled down. */
  update(dt: number): boolean {
    const { c, g } = this, p = g.player, before = this.front;
    this.age += dt;
    if (this.age < c.delay) return true;
    if (!this.runs) { this.runs = true; sfx.founderquake(); g.shake('thud'); }
    const { front } = this, d = Math.hypot(p.x - this.x, p.y - 3 - this.y);
    if (!this.hit && !p.dead && d > before - EDGE && d < front + EDGE && this.covers(p.x, p.y - 3, 3)) this.hit = p.hurt(c.damage, this.x, this.y, this.by);
    for (const s of this.slabs) {
      if (s.up || s.at > front) continue;
      s.up = true;
      if (Math.random() < 0.45) g.fx.burst('stone', s.x + s.size / 2, s.y + s.size / 2, 2);
      if (Math.random() < 0.22) g.fx.burst('metal', s.x + s.size / 2, s.y + s.size / 2, 2);
    }
    return front < this.far + (FALL[1] + COOL) * c.speed;
  }

  /** The picture of a piece of the floor, cut from the room as it looks now, with all its stains. */
  private piece({ x, y, size }: Slab): Phaser.GameObjects.Image {
    const room = this.g.textures.get('room'), name = `${x},${y},${size}`;
    if (!room.has(name)) room.add(name, 0, x * DENSITY, y * DENSITY, size * DENSITY, size * DENSITY);
    return this.g.add.image(x + size / 2, y + size / 2, 'room', name).setScale(1 / DENSITY).setDepth(DEPTH + 0.05);
  }

  draw(over: Phaser.GameObjects.Graphics): void {
    const { floor, front, c } = this, ready = Math.min(1, this.age / c.delay), shown = START + (this.far - START) * Math.sqrt(ready);
    floor.clear();
    this.crest.clear();
    // Red where it is still going to pass, stronger as far as the cracks have come
    if (!this.hit || front < this.far) {
      this.slice(over, front, this.far, 0.05 + 0.04 * ready);
      if (!this.runs) this.slice(over, 0, shown, 0.1 + 0.1 * ready);
    }
    for (const { steps, at, main } of this.cracks) {
      const cold = this.runs ? (front - at) / c.speed / COOL : 0;
      if (at > shown || cold >= 1) continue;
      // The newest part of a crack is the brightest one
      const q = 1 - Math.max(0, cold), hot = heat((main ? 0.62 : 0.42) * q + (this.runs ? 0 : 0.25 * Math.max(0, 1 - (shown - at) / 30)));
      floor.fillStyle(HOLE, 0.8 * q);
      if (main) for (const [x, y, w, h] of steps) floor.fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
      floor.fillStyle(hot, q);
      over.fillStyle(hot, 0.3 * q);
      for (const box of steps) { floor.fillRect(...box); over.fillRect(...box); }
    }
    for (const s of this.slabs) this.drawSlab(s, over);
  }

  private drawSlab(s: Slab, over: Phaser.GameObjects.Graphics): void {
    const { floor, crest } = this, { x, y, size, fall } = s, t = this.runs ? (this.front - s.at) / this.c.speed : -1;
    if (t < -RISE || t > fall) {
      s.image?.destroy(); s.image = null;
      const q = 1 - (t - fall) / COOL;
      if (t < 0 || q <= 0) return;
      // Back in its place, a little darker, with joints that still glow
      floor.fillStyle(HOLE, 0.28 * q).fillRect(x, y, size, size).fillStyle(heat(q * 0.8), q);
      for (const box of s.joints) floor.fillRect(...box);
      return;
    }
    const up = t < 0 ? 1 - (t / RISE) ** 2 : Math.cos(((t / fall) * Math.PI) / 2), high = Math.round(s.high * Math.max(0, up) * 2) / 2, foot = y + size;
    // The front side of the block that came out of the ground, lit from below
    floor.fillStyle(HOLE, 1).fillRect(x, y, size, size);
    if (high > 0.5) floor.fillStyle(SIDE.light, 1).fillRect(x, foot - high, size, high).fillStyle(SIDE.dark, 1).fillRect(x, foot - high * 0.6, size, high * 0.6)
      .fillStyle(heat(0.45), 0.9).fillRect(x, foot - Math.min(2, high), size, Math.min(2, high)).fillStyle(heat(0.75), 1).fillRect(x, foot - 1, size, 1);
    s.image ??= this.piece(s);
    // The higher a slab, the more light of the metal below falls on it
    const shine = Math.max(0, up), [r, g, b] = [0x34, 0x27, 0x1d].map((v) => Math.round(v * shine));
    s.image.setPosition(x + size / 2, y + size / 2 - high).setRotation(s.tilt * up).setTint((r << 16) | (g << 8) | b).setTintMode(Phaser.TintModes.ADD);
    // Light on the edge at the back, and a glow that is seen in the dark as well
    crest.fillStyle(RIM, 0.75 * up).fillRect(x + 1, y - high, size - 2, 0.5);
    over.fillStyle(heat(0.6), 0.06 * shine).fillRect(x, y - high, size, size + high);
  }

  /** A part of the cone between two distances, cut by whatever stops the wave. */
  private slice(gfx: Phaser.GameObjects.Graphics, from: number, to: number, alpha: number): void {
    const at = ({ angle, reach }: Ray, d: number) => new Phaser.Math.Vector2(this.x + Math.cos(angle) * Math.min(d, reach), this.y + Math.sin(angle) * Math.min(d, reach));
    gfx.fillStyle(SIGN, alpha);
    // Strips between two neighbouring lines, because the whole shape does not have to be convex
    for (let i = 1; i < this.rays.length; i++) {
      const [a, b] = [this.rays[i - 1], this.rays[i]];
      if (Math.max(a.reach, b.reach) > from) gfx.fillPoints([at(a, from), at(a, to), at(b, to), at(b, from)], true);
    }
  }

  light(L: Lighting): void {
    if (!this.runs) return L.add(this.x, this.y, 'small', 0.8);
    const { front } = this, gap = 24 / Math.max(24, front);
    for (let a = -this.c.halfArc; a <= this.c.halfArc; a += gap) {
      const x = this.x + Math.cos(this.dir + a) * front, y = this.y + Math.sin(this.dir + a) * front;
      if (this.covers(x, y)) L.add(x, y, 'small', 1);
    }
  }

  destroy(): void {
    this.floor.destroy();
    this.crest.destroy();
    for (const s of this.slabs) s.image?.destroy();
  }
}
