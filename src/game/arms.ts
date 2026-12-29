import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { flyingLooks } from '../art/outfit';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import type { ChakramWeapon, OrbsWeapon, TomeWeapon } from '../data/weapons';
import type { GameScene } from '../scenes/GameScene';
import type { Stand } from './Afterimages';
import type { Foe } from './Foe';
import type { LightSize } from './Lighting';
import type { Player } from './Player';

/**
 * Weapons that live outside the hero's hand: a thrown chakram, runes on the floor and circling orbs.
 * Damage goes through Player.strike, so everything combines with artifacts.
 */
export interface Arm {
  /** From 0 to 1, shown on the bar. */
  readonly ready: number;
  /** Moves, hurts and draws. */
  update(dt: number): void;
  /** Called when the hero enters another room or dies. */
  clear(): void;
  light(add: (x: number, y: number, size: LightSize, strength: number) => void): void;
}

interface Disc {
  x: number; y: number; dir: number;
  state: 'out' | 'stuck' | 'back';
  t: number;
  power: number;
  hits: Set<Foe>;
  /** Thrown by an afterimage: nobody waits for its return. */
  echo: boolean;
  image: Phaser.GameObjects.Image;
}

/** Flies out, slows down, turns around and comes back to the hero through any obstacle. */
export class Chakram implements Arm {
  private discs: Disc[] = [];

  constructor(private g: GameScene, private p: Player, private w: ChakramWeapon) {}

  get away(): boolean { return this.discs.some((d) => !d.echo); }
  get ready(): number { return this.away ? 0 : 1; }

  throw({ x, cy: y, aim }: Stand, power: number, echo = false): void {
    const { g, p } = this;
    for (const side of p.has('split') ? [0, -1, 1] : [0]) {
      const image = g.add.image(x, y, flyingLooks('chakram', p.forms)[0]).setDepth(9004).setScale(scaleOf('chakram') * (side ? 0.7 : 1));
      if (echo) image.setTint(0x5fe0c4).setAlpha(0.6);
      this.discs.push({ x, y, echo, dir: aim + side * ART.splitAngle * 1.6, state: 'out', t: 0, power: side ? power * ART.splitDamage : power, hits: new Set(), image });
    }
    sfx.chakram();
  }

  private turn(d: Disc): void {
    d.state = 'back';
    d.t = 0;
    d.hits.clear();
  }

  update(dt: number): void {
    // Cracked Hourglass: the time it slows down is not the time of the chakram
    if (this.p.slowT > 0 && this.p.has('hourglass')) dt *= ART.chakramHourglass;
    const { g, p, w } = this, time = w.time / p.pace, top = (2 * w.range * p.mods.reach) / time;
    for (const d of [...this.discs]) {
      d.t += dt;
      d.image.setPosition(d.x, d.y).setAngle(d.image.angle + dt * (d.state === 'stuck' ? 0 : 1100));
      if (d.state === 'stuck') {
        if (d.t >= w.stuck / p.pace) this.turn(d);
        continue;
      }
      const out = d.state === 'out', speed = out ? top * Math.max(0, 1 - d.t / time) : Math.max(90, top * Math.min(1, d.t / time));
      const steps = Math.max(1, Math.ceil((speed * dt) / 4));
      for (let i = 0; i < steps; i++) {
        if (!out) d.dir = Math.atan2(p.cy - d.y, p.x - d.x);
        d.x += (Math.cos(d.dir) * speed * dt) / steps;
        d.y += (Math.sin(d.dir) * speed * dt) / steps;
        if (out && g.grid.stopsShot(d.x, d.y + 5) && !g.props.smashAt(d.x, d.y + 5, 2, this.p.has('pickaxe'))) {
          d.x -= Math.cos(d.dir) * 4;
          d.y -= Math.sin(d.dir) * 4;
          d.state = 'stuck';
          d.t = 0;
          sfx.thud();
          g.fx.burst('spark', d.x, d.y, 10);
          break;
        }
        for (const e of g.enemiesNear(d.x, d.y, 7)) {
          if (d.hits.has(e) || !e.vulnerable) continue;
          d.hits.add(e);
          p.strike(e, w.damage * d.power, d.dir, w.knockback, false, !out);
        }
        g.parryAt(d.x, d.y, 8);
        if (!out && Math.hypot(p.x - d.x, p.cy - d.y) < 9) { this.catch(d); break; }
      }
      if (d.state === 'out' && d.t >= time) this.turn(d);
    }
  }

  private catch(d: Disc): void {
    d.image.destroy();
    this.discs = this.discs.filter((q) => q !== d);
    if (d.echo || this.away) return;
    this.p.caught(this.w.cooldown);
    sfx.catch();
  }

  clear(): void {
    this.discs.forEach((d) => d.image.destroy());
    this.discs = [];
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const d of this.discs) add(d.x, d.y, 'small', 0.9);
  }
}

interface Rune { x: number; y: number; t: number; power: number; radius: number; extra: boolean; image: Phaser.GameObjects.Image }

/** Lie on the floor until an enemy steps on them; too many at once set off the oldest. */
export class Runes implements Arm {
  private runes: Rune[] = [];

  constructor(private g: GameScene, private p: Player, private w: TomeWeapon) {}

  get ready(): number { return 1; }
  get count(): number { return this.runes.length; }

  /** The spot the hero aims at, or the furthest allowed one in that direction that is not inside a wall. */
  private spot(x: number, y: number): { x: number; y: number } {
    const { p, w } = this, dx = x - p.x, dy = y - p.cy, len = Math.hypot(dx, dy) || 1;
    for (let d = Math.min(len, w.range * p.mods.reach); d > 0; d -= 3) {
      const at = { x: p.x + (dx / len) * d, y: p.cy + (dy / len) * d };
      if (!this.g.grid.boxHits(at.x, at.y, 5, 3)) return at;
    }
    return { x: p.x, y: p.y - 3 };
  }

  /** echo: a smaller rune laid by an afterimage next to the first one. */
  lay(aimX: number, aimY: number, power: number, echo = false): void {
    const at = this.spot(aimX + (echo ? 9 : 0), aimY);
    this.add(at.x, at.y, power, echo);
    if (this.p.has('split') && !echo) {
      const side = Math.atan2(at.y - this.p.cy, at.x - this.p.x) + Math.PI / 2;
      for (const s of [-24, 24]) {
        const x = at.x + Math.cos(side) * s, y = at.y + Math.sin(side) * s;
        if (!this.g.grid.boxHits(x, y, 5, 3)) this.add(x, y, power * ART.splitDamage, true);
      }
    }
    const own = this.runes.filter((r) => !r.extra), extra = this.runes.filter((r) => r.extra);
    if (own.length > this.w.limit) this.fire(own[0]);
    extra.slice(0, Math.max(0, extra.length - this.w.limit * 2)).forEach((r) => this.fire(r));
    sfx.rune();
  }

  private add(x: number, y: number, power: number, extra: boolean): void {
    const image = this.g.add.image(x, y, 'floor-rune').setDepth(5.5).setAlpha(0.4);
    this.runes.push({ x, y, t: 0, power, radius: this.w.radius * this.p.mods.reach * (extra ? 0.75 : 1), extra, image });
  }

  private fire(r: Rune): void {
    const { g, p, w } = this;
    r.image.destroy();
    this.runes = this.runes.filter((q) => q !== r);
    sfx.blast('hero');
    g.fx.nova(r.x, r.y, r.radius, 0xc79bf0);
    g.fx.burst('violet', r.x, r.y, 22);
    g.props.blast(r.x, r.y, r.radius * 0.8, this.p.has('pickaxe'));
    for (const e of g.enemiesNear(r.x, r.y, r.radius)) if (e.vulnerable) p.strike(e, w.damage * r.power, Math.atan2(e.cy - r.y, e.x - r.x), w.knockback, true);
  }

  update(dt: number): void {
    const { g, w } = this;
    for (const r of [...this.runes]) {
      const before = r.t;
      r.t += dt;
      const live = r.t >= w.arm, size = scaleOf('floor-rune') * (r.extra ? 0.75 : 1), beat = Math.sin(r.t * 5) * 0.12;
      r.image.setAlpha(live ? 0.88 + beat : 0.3 + (0.3 * r.t) / w.arm).setScale(size * (live ? 1 : 0.6 + (0.4 * r.t) / w.arm));
      if (!live) continue;
      if (before < w.arm) g.fx.burst('violet', r.x, r.y, 5);
      // The floor is seen at an angle, so distances along it are shorter up and down.
      if (g.enemies.some((e) => !e.dead && e.vulnerable && Math.hypot(e.x - r.x, (e.y - 3 - r.y) * 1.25) < w.trigger + e.radius)) this.fire(r);
    }
  }

  clear(): void {
    this.runes.forEach((r) => r.image.destroy());
    this.runes = [];
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const r of this.runes) add(r.x, r.y, 'small', r.t >= this.w.arm ? 0.95 : 0.5);
  }
}

interface Orb {
  x: number; y: number;
  state: 'home' | 'out' | 'back';
  t: number;
  dir: number; left: number;
  power: number;
  hits: Set<Foe>;
  /** When this orb may hurt the same enemy again. */
  again: Map<Foe, number>;
  extra: boolean;
  image: Phaser.GameObjects.Image;
}

/** Circle around the hero, hurt by touch and stop shots; an attack sends one where the hero aims. */
export class Orbs implements Arm {
  private orbs: Orb[] = [];
  private angle = 0;
  private clock = 0;

  constructor(private g: GameScene, private p: Player, private w: OrbsWeapon) {}

  get ready(): number { return this.orbs.length ? this.orbs.filter((o) => o.state === 'home').length / this.orbs.length : 1; }

  /** Artifacts can add orbs during a run. */
  private fill(): void {
    const { p, w } = this, count = w.count + (p.has('split') ? 2 : 0);
    if (this.orbs.length === count) return;
    while (this.orbs.length < count) {
      const extra = this.orbs.length >= w.count;
      this.orbs.push({ x: p.x, y: p.cy, state: 'home', t: 0, dir: 0, left: 0, power: 1, hits: new Set(), again: new Map(), extra,
        image: this.g.add.image(p.x, p.cy, 'star-orb').setScale(scaleOf('star-orb') * (extra ? 0.7 : 1)) });
    }
    this.orbs.forEach((o, i) => { if (o.state === 'home') Object.assign(o, this.slotOf(i)); });
  }

  /** The place halfway between two orbs, where the Helpful Imp flies. */
  get gap(): { x: number; y: number } { this.fill(); return this.slotOf(0.5); }

  private slotOf(i: number): { x: number; y: number } {
    const a = this.angle + (i / this.orbs.length) * Math.PI * 2, r = this.w.radius * this.p.mods.reach;
    return { x: this.p.x + Math.cos(a) * r, y: this.p.cy + Math.sin(a) * r * 0.85 };
  }

  /** A passing orb hurts everything between it and the hero, so nobody is safe inside the circle. */
  private touches(o: Orb, e: Foe): boolean {
    const { p } = this, dx = o.x - p.x, dy = o.y - p.cy, q = Phaser.Math.Clamp(((e.x - p.x) * dx + (e.cy - p.cy) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(e.x - p.x - dx * q, e.cy - p.cy - dy * q) < e.radius + 6;
  }

  /** Sends the orb nearest to the target; false when none is at home. */
  send(aimX: number, aimY: number, power: number): boolean {
    this.fill();
    const o = this.orbs.filter((q) => q.state === 'home').sort((a, b) => Math.hypot(a.x - aimX, a.y - aimY) - Math.hypot(b.x - aimX, b.y - aimY))[0];
    if (!o) return false;
    const { p, w } = this, dx = aimX - o.x, dy = aimY - o.y;
    o.state = 'out';
    o.t = 0;
    o.dir = Math.atan2(dy, dx);
    o.left = Phaser.Math.Clamp(Math.hypot(dx, dy) + 6, 30, w.range * p.mods.reach);
    o.power = power;
    o.hits.clear();
    sfx.orbs();
    return true;
  }

  update(dt: number): void {
    const { g, p, w } = this;
    this.fill();
    const looks = flyingLooks('star-orb', p.forms);
    this.clock += dt;
    this.angle += w.spin * p.pace * dt;
    this.orbs.forEach((o, i) => {
      const home = this.slotOf(i), share = o.extra ? ART.splitDamage : 1;
      o.t += dt;
      if (o.state === 'home') {
        o.x = home.x;
        o.y = home.y;
        for (const e of g.enemies) {
          if (e.dead || !this.touches(o, e) || !e.vulnerable || (o.again.get(e) ?? 0) > this.clock) continue;
          o.again.set(e, this.clock + w.again / p.pace);
          p.strike(e, w.damage * p.might * share, Math.atan2(e.cy - o.y, e.x - o.x), w.knockback, false);
        }
        g.parryAt(o.x, o.y, 8);
      } else if (o.state === 'out') {
        const step = Math.min(o.left, w.speed * dt), n = Math.max(1, Math.ceil(step / 4));
        for (let k = 0; k < n && o.left > 0; k++) {
          o.x += (Math.cos(o.dir) * step) / n;
          o.y += (Math.sin(o.dir) * step) / n;
          o.left -= step / n;
          if (g.grid.stopsShot(o.x, o.y + 5) && !g.props.smashAt(o.x, o.y + 5, 2, this.p.has('pickaxe'))) { o.left = 0; g.fx.burst('violet', o.x, o.y, 8); }
          for (const e of g.enemiesNear(o.x, o.y, 6)) {
            if (o.hits.has(e) || !e.vulnerable) continue;
            o.hits.add(e);
            p.strike(e, w.thrown * o.power * share, o.dir, w.knockback * 1.5, false, true);
          }
        }
        // Waits at the target for as long as it can still be back on time.
        if (o.left <= 0.01 && o.t >= w.away / p.pace - Math.hypot(home.x - o.x, home.y - o.y) / (w.speed * 1.3)) o.state = 'back';
      } else {
        const dx = home.x - o.x, dy = home.y - o.y, d = Math.hypot(dx, dy), step = w.speed * 1.3 * dt;
        if (d <= step + 2) o.state = 'home';
        else { o.x += (dx / d) * step; o.y += (dy / d) * step; }
      }
      // While circling, an orb goes behind the hero and comes out in front.
      o.image.setTexture(looks[i % looks.length]).setPosition(o.x, o.y).setDepth(o.state === 'home' ? p.y + (o.y - p.cy) * 0.5 : 9004).setAlpha(o.state === 'back' ? 0.55 : 1);
      if (Math.random() < dt * (o.state === 'home' ? 5 : 25)) g.fx.burst('violet', o.x, o.y, 1);
    });
  }

  clear(): void {
    this.orbs.forEach((o) => o.image.destroy());
    this.orbs = [];
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const o of this.orbs) if (o.state !== 'home') add(o.x, o.y, 'small', 0.9);
  }
}
