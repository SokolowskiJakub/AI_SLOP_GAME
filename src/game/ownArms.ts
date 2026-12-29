import Phaser from 'phaser';
import { DENSITY, scaleOf } from '../art/images';
import { flyingAxe, PAINTED } from '../art/outfit';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import { FORM } from '../data/transformations';
import { WEAPONS } from '../data/weapons';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { Shot } from './Shots';
import type { Stand } from './Afterimages';
import type { Arm } from './arms';
import type { Foe } from './Foe';
import type { Player } from './Player';

/** Transformations of a single weapon that live outside the hero's hand: the axe that flies, the arrows that come back and the ray of the staff. */

const AXE = WEAPONS.axe.combo[0];

interface Flight {
  x: number; y: number; dir: number;
  /** How much further it can fly. */
  left: number;
  power: number;
  /** Lies on the floor and waits for the hero. */
  down: boolean;
  /** Thrown by an afterimage: it hits once and is gone. */
  echo: boolean;
  image: Phaser.GameObjects.Image;
  crack?: Phaser.GameObjects.Image;
}

/** Thrown Axe: flies until it hits somebody, a wall or its limit, and stays there until the hero walks over it. */
export class ThrownAxe implements Arm {
  private flights: Flight[] = [];

  constructor(private g: GameScene, private p: Player) {}

  readonly ready = 1;
  get away(): boolean { return this.flights.some((f) => !f.echo); }
  /** Where the axe lies, if it does. */
  get lying(): { x: number; y: number } | undefined { return this.flights.find((f) => f.down); }

  throw({ x, cy: y, aim }: Stand, power: number, echo = false): void {
    const { g, p } = this;
    const image = g.add.image(x, y, flyingAxe(g, p.artifacts, p.forms)).setScale(PAINTED).setDepth(9004).setFlipY(Math.cos(aim) < 0);
    if (echo) image.setTint(0x5fe0c4).setAlpha(0.6);
    this.flights.push({ x, y, dir: aim, left: FORM.axeRange * p.mods.reach, power, down: false, echo, image });
  }

  update(dt: number): void {
    const { p } = this;
    for (const f of [...this.flights]) {
      if (!f.down) { this.fly(f, dt); continue; }
      f.image.setAlpha(0.85 + 0.15 * Math.sin(this.g.clock * 6));
      if (Math.hypot(p.x - f.x, p.y - f.y) < 14 && !p.dead) {
        this.drop(f);
        p.regained();
      }
    }
  }

  private fly(f: Flight, dt: number): void {
    const { g, p } = this, step = Math.min(f.left, FORM.axeSpeed * dt), n = Math.max(1, Math.ceil(step / 4)), cos = Math.cos(f.dir), sin = Math.sin(f.dir), wide = 8 * p.breadth;
    f.image.setAngle(f.image.angle + dt * (cos < 0 ? -1300 : 1300));
    for (let i = 0; i < n; i++) {
      f.x += (cos * step) / n;
      f.y += (sin * step) / n;
      f.left -= step / n;
      g.shots.parryAt(f.x, f.y, wide);
      if (g.grid.stopsShot(f.x, f.y + 5) && !g.props.smashAt(f.x, f.y + 5, 2, p.has('pickaxe'))) return this.land(f);
      const e = g.enemiesNear(f.x, f.y, wide).find((q) => q.vulnerable);
      if (e) {
        p.strike(e, AXE.damage * FORM.axeDamage * f.power, f.dir, AXE.knockback, true);
        return this.land(f, e);
      }
    }
    if (f.left <= 0.01) return this.land(f);
    f.image.setPosition(f.x, f.y);
  }

  /** What the axe does where it hits, and the nearest place on its way where the hero can pick it up. */
  private land(f: Flight, struck?: Foe): void {
    const { g, p } = this, { x, y } = f, cos = Math.cos(f.dir), sin = Math.sin(f.dir), reach = WEAPONS.axe.range * p.mods.reach * p.breadth;
    if (p.turned('whirl')) {
      for (const turn of [0, Math.PI]) g.fx.slash(x, y, f.dir + turn, false, (reach + 5) / 32.5, 'slash-wide');
      for (const e of g.enemiesNear(x, y, reach)) if (e !== struck && e.vulnerable) p.strike(e, AXE.damage * f.power * FORM.whirlDamage, Math.atan2(e.cy - y, e.x - x), AXE.knockback, true);
    }
    if (p.turned('shockwave')) p.sendWave({ x, cy: y, aim: f.dir }, AXE.damage * f.power);
    if (f.echo) {
      g.fx.burst('soul', x, y, 10);
      return this.drop(f);
    }
    const at = { x: p.x, y: p.y };
    for (let d = 0; d < Math.hypot(x - p.x, y - p.cy) + 8; d += 3)
      if (g.canStand(x - cos * d, y + 7 - sin * d)) { at.x = x - cos * d; at.y = y + 7 - sin * d; break; }
    Object.assign(f, at, { down: true });
    // The head in the floor, the handle up
    f.image.setPosition(f.x, f.y - 5).setAngle(cos < 0 ? 62 : 118).setFlipY(cos < 0).setDepth(f.y);
    f.crack = g.add.image(f.x + (cos < 0 ? -4 : 4), f.y + 1, 'floor-crack').setScale(scaleOf('floor-crack') * 0.8).setDepth(5.4);
    g.fx.burst('dust', f.x, f.y, 10);
    g.fx.burst('stone', f.x, f.y, 5);
    sfx.axestick();
    g.teach(T.hints.axe);
  }

  private drop(f: Flight): void {
    f.image.destroy();
    f.crack?.destroy();
    this.flights = this.flights.filter((q) => q !== f);
  }

  clear(): void { [...this.flights].forEach((f) => this.drop(f)); }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const f of this.flights) add(f.x, f.y - 4, 'small', 0.95);
  }
}

interface Arrow { x: number; y: number; damage: number; back: boolean; hits: Set<Foe>; image: Phaser.GameObjects.Image }

/** Quiver: five arrows that stay where they hit and come back when the hero dodges, through everything and everybody. */
export class Quiver implements Arm {
  private arrows: Arrow[] = [];
  /** Arrows in the quiver. */
  left: number = FORM.quiverSize;

  constructor(private g: GameScene, private p: Player) {}

  get ready(): number { return this.left ? 1 : 0; }

  /** An arrow has come to its end at this place. */
  stick(shot: Shot): void {
    const dir = Math.atan2(shot.vy, shot.vx), x = shot.x - Math.cos(dir) * 3, y = shot.y - Math.sin(dir) * 3, image = this.g.add.image(x, y + 5, 'stuck-arrow').setOrigin(0.5, 0.85);
    image.setScale(scaleOf('stuck-arrow')).setFlipX(shot.vx < 0).setDepth(y + 5);
    this.arrows.push({ x, y, damage: shot.damage, back: false, hits: new Set(), image });
  }

  /** The dodge calls every arrow that lies somewhere. */
  call(): void {
    const lying = this.arrows.filter((a) => !a.back);
    for (const a of lying) {
      a.back = true;
      a.image.setTexture('called-arrow').setOrigin(0.5).setScale(scaleOf('called-arrow')).setFlipX(false).setDepth(9004);
      this.g.fx.burst('dust', a.x, a.y + 5, 3);
    }
    if (lying.length) sfx.recall();
  }

  update(dt: number): void {
    const { g, p } = this;
    // Nobody has to run around for them after a fight
    if (g.room.cleared && this.arrows.some((a) => !a.back)) this.call();
    for (const a of [...this.arrows]) {
      if (!a.back) continue;
      const step = FORM.recallSpeed * dt, dx = p.x - a.x, dy = p.cy - a.y, far = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(step / 5)), dir = Math.atan2(dy, dx);
      for (let i = 0; i < n; i++) {
        a.x += (Math.cos(dir) * Math.min(step, far)) / n;
        a.y += (Math.sin(dir) * Math.min(step, far)) / n;
        for (const e of g.enemiesNear(a.x, a.y, 4)) {
          if (a.hits.has(e) || !e.vulnerable) continue;
          a.hits.add(e);
          p.strike(e, a.damage * FORM.recallDamage, dir, 50, false);
        }
      }
      a.image.setPosition(a.x, a.y).setRotation(dir);
      if (Math.random() < dt * 25) g.fx.burst('soul', a.x, a.y, 1);
      if (far > step + 5) continue;
      a.image.destroy();
      this.arrows = this.arrows.filter((q) => q !== a);
      this.left = Math.min(FORM.quiverSize, this.left + 1);
      sfx.catch();
    }
  }

  clear(): void {
    this.arrows.forEach((a) => a.image.destroy());
    this.arrows = [];
    this.left = FORM.quiverSize;
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const a of this.arrows) add(a.x, a.y, 'small', a.back ? 0.8 : 0.45);
  }
}

interface Line { points: { x: number; y: number }[]; share: number }

/** How long a drawing of the ray is shown, and the length of its sound. */
const FRAME = 0.05, FRAMES = 8, HUM = 1.9;

/** Ray: burns for as long as the attack is held and turns slowly towards the target. */
export class Beam implements Arm {
  private lines: Line[] = [];
  private pieces: Phaser.GameObjects.Image[] = [];
  private ends: Phaser.GameObjects.Image[] = [];
  /** The burst at the crystal. */
  private source?: Phaser.GameObjects.Image;
  /** Held in this frame, and the frame before. */
  private held = false; private on = false;
  private dir = 0;
  /** Time until the next burn, burns so far, age and the sound. */
  private t = 0; private burns = 0; private age = 0; private hum = 0; private hush?: () => void;

  constructor(private g: GameScene, private p: Player) {}

  readonly ready = 1;
  get burning(): boolean { return this.on; }

  hold(): void {
    if (!this.on) {
      this.dir = this.p.aim;
      this.age = this.hum = 0;
      // Letting go and pressing again does not make it burn sooner
      this.t = Math.max(this.t, 0.12);
    }
    this.held = this.on = true;
  }

  update(dt: number): void {
    const { g, p } = this;
    this.t -= dt;
    if (!this.held && this.on) this.off();
    this.held = false;
    if (!this.on) return;
    this.age += dt;
    if ((this.hum -= dt) <= 0) { this.hum = HUM; this.hush = sfx.ray(); }
    const most = FORM.rayTurn * dt;
    this.dir += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(p.aim - this.dir), -most, most);
    this.lines = this.trace(p, this.dir);
    if (this.t <= 0) {
      this.t += FORM.rayTick / p.pace;
      const power = p.blow(), { dir } = this, counts = ++this.burns % 2 === 0;
      this.burn(this.lines, power, counts, this.burns % (WEAPONS.staff.every * 2) === 0);
      p.repeat((from) => {
        const ghosts = this.trace(from, dir);
        for (const { points } of ghosts) for (let i = 1; i < points.length; i++) g.fx.beam(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, 'soul');
        this.burn(ghosts, power * FORM.echoDamage, false, false);
      });
    }
    this.draw(dt);
  }

  /** The way of the light from the staff to the first wall; a fan has five of them, and Ricochet sends them back. */
  private trace({ x, cy }: Stand, dir: number): Line[] {
    const { g, p } = this, fan = p.turned('fan'), wing = fan ? (FORM.fanShots - 1) / 2 : 0, step = fan ? FORM.fanAngle : ART.splitAngle;
    const sides = Array.from({ length: wing * 2 + 1 }, (_, i) => ({ side: i - wing, share: fan ? FORM.fanDamage : 1 }));
    if (p.has('split')) sides.push(...[-1, 1].map((s) => ({ side: s * (wing + 1), share: ART.splitDamage })));
    return sides.map(({ side, share }) => {
      const at = { x: x + Math.cos(dir) * 9, y: cy + Math.sin(dir) * 9 }, points = [{ ...at }], a = dir + side * step;
      let vx = Math.cos(a) * 3, vy = Math.sin(a) * 3, left = (fan && !p.forgiven ? FORM.fanRange : FORM.rayRange) * p.mods.reach, turns = p.turned('ricochet') ? FORM.bounces : 0;
      for (; left > 0; left -= 3) {
        if (!g.grid.stopsShot(at.x + vx, at.y + vy + 5)) { at.x += vx; at.y += vy; continue; }
        points.push({ ...at });
        if (!turns--) return { points, share };
        const across = g.grid.stopsShot(at.x + vx, at.y + 5), along = g.grid.stopsShot(at.x, at.y + vy + 5);
        if (across || !along) vx = -vx;
        if (along || !across) vy = -vy;
      }
      points.push({ ...at });
      return { points, share };
    });
  }

  /** counts: a hit for whatever counts hits. ignites: as every fourth bolt would. */
  private burn(lines: Line[], power: number, counts: boolean, ignites: boolean): void {
    const { g, p } = this, damage = FORM.rayDamage * FORM.rayTick * power;
    g.steadily(() => {
      for (const { points, share } of lines) {
        for (const e of [...g.enemies]) {
          const i = e.dead || !e.vulnerable ? -1 : points.findIndex((b, k) => k > 0 && this.apart(e, points[k - 1], b) < e.radius + FORM.rayWidth);
          if (i > 0) p.strike(e, damage * share, Math.atan2(points[i].y - points[i - 1].y, points[i].x - points[i - 1].x), 15, false, ignites, false, counts);
        }
        const end = points[points.length - 1], last = points[points.length - 2], a = Math.atan2(end.y - last.y, end.x - last.x);
        g.props.smashAt(end.x + Math.cos(a) * 4, end.y + Math.sin(a) * 4 + 5, 2, p.has('pickaxe'));
        // Every second burn, as often as bolts would explode, but as hard as both together
        if (p.turned('blastTips') && counts) g.shots.burst({ x: end.x, y: end.y, damage: damage * share * 2 });
      }
    });
  }

  /** Distance from an enemy to a stretch of the ray. */
  private apart(e: Foe, a: { x: number; y: number }, b: { x: number; y: number }): number {
    const dx = b.x - a.x, dy = b.y - a.y, q = Phaser.Math.Clamp(((e.x - a.x) * dx + (e.cy - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(e.x - a.x - dx * q, e.cy - a.y - dy * q);
  }

  private draw(dt: number): void {
    const { g, lines, age } = this, size = g.textures.getFrame('staff-ray', 'f0').width / DENSITY, frame = `f${Math.floor(age / FRAME) % FRAMES}`, grown = Math.min(1, age * 8);
    // The picture of the ray leaves the crystal, which is held a little higher than the middle of the hero
    const crystal = this.p.place(16, 12.5), { dir } = this;
    let used = 0;
    this.source ??= g.add.image(0, 0, 'ray-end').setOrigin(1, 0.5).setDepth(9004);
    this.source.setVisible(true).setPosition(crystal.x - Math.cos(dir) * 3, crystal.y - Math.sin(dir) * 3).setRotation(dir + Math.PI).setScale(scaleOf('ray-end') * (0.5 + 0.12 * Math.random()), scaleOf('ray-end') * 0.8 * grown);
    lines.forEach(({ points, share }, n) => {
      const wide = (0.55 + 0.45 * share) * grown * (1 + Math.sin(age * 40) * 0.07);
      for (let i = 1; i < points.length; i++) {
        const from = i > 1 ? points[i - 1] : crystal, to = points[i], a = Math.atan2(to.y - from.y, to.x - from.x);
        // With a wall right in front of the hero there is no room for it
        const length = (to.x - from.x) * Math.cos(dir) + (to.y - from.y) * Math.sin(dir) < 0 && i === 1 ? 0 : Math.hypot(to.x - from.x, to.y - from.y);
        for (let d = 0; d < length; d += size) {
          const piece = this.pieces[used] ??= g.add.image(0, 0, 'staff-ray', 'f0').setOrigin(0, 0.5).setDepth(9003);
          piece.setVisible(true).setFrame(frame).setPosition(from.x + Math.cos(a) * d, from.y + Math.sin(a) * d).setRotation(a).setScale(1 / DENSITY, wide / DENSITY);
          piece.setCrop(0, 0, Math.min(size, length - d) * DENSITY, piece.height);
          used++;
        }
      }
      const end = points[points.length - 1], last = points[points.length - 2], a = Math.atan2(end.y - last.y, end.x - last.x);
      const flare = this.ends[n] ??= g.add.image(0, 0, 'ray-end').setOrigin(1, 0.5).setDepth(9004);
      flare.setVisible(true).setPosition(end.x + Math.cos(a) * 2, end.y + Math.sin(a) * 2).setRotation(a).setScale(scaleOf('ray-end') * (0.5 + 0.5 * share) * (0.9 + 0.2 * Math.random()), scaleOf('ray-end') * (0.5 + 0.5 * share) * grown);
      if (Math.random() < dt * 14) g.fx.burst('soul', end.x, end.y, 2);
    });
    this.pieces.slice(used).forEach((piece) => piece.setVisible(false));
    this.ends.slice(lines.length).forEach((flare) => flare.setVisible(false));
  }

  private off(): void {
    this.on = false;
    this.lines = [];
    this.hush?.();
    this.source?.setVisible(false);
    for (const o of [...this.pieces, ...this.ends]) o.setVisible(false);
  }

  clear(): void {
    this.off();
    for (const o of [...this.pieces, ...this.ends]) o.destroy();
    this.source?.destroy();
    this.source = undefined;
    this.pieces = [];
    this.ends = [];
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const { points } of this.lines)
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], far = Math.hypot(b.x - a.x, b.y - a.y);
        for (let d = 0; d <= far; d += 22) add(a.x + ((b.x - a.x) * d) / (far || 1), a.y + ((b.y - a.y) * d) / (far || 1), 'small', 0.9);
      }
  }
}
