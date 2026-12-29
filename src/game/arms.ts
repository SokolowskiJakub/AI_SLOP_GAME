import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { flyingLooks } from '../art/outfit';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import { FORM } from '../data/transformations';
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
  /** Yin and Yang: 0 is the white one, 1 the black one. */
  side: 0 | 1;
  image: Phaser.GameObjects.Image;
}

/** Flies out, slows down, turns around and comes back to the hero through any obstacle. With Yin and Yang there are two of them, and each comes and goes on its own. */
export class Chakram implements Arm {
  private discs: Disc[] = [];
  /** Caught in the dance: the next throw of this disc is stronger. */
  private boosted = [false, false];
  private last: 0 | 1 = 0;

  constructor(private g: GameScene, private p: Player, private w: ChakramWeapon) {}

  private get pair(): boolean { return this.p.turned('yinYang'); }
  /** Whether the hero holds this disc. */
  holds(side: 0 | 1): boolean { return !this.discs.some((d) => !d.echo && d.side === side); }
  /** Nothing left in the hands. */
  get away(): boolean { return !this.holds(0) && (!this.pair || !this.holds(1)); }
  get ready(): number { return this.away ? 0 : 1; }

  throw({ x, cy: y, aim }: Stand, power: number, echo = false): void {
    const { g, p } = this;
    if (!echo) {
      this.last = this.pair && !this.holds(0) ? 1 : 0;
      if (this.boosted[this.last]) { power *= FORM.discBoost; g.fx.nova(x, y, 14, 0xffe9a3); }
      this.boosted[this.last] = false;
    }
    const look = flyingLooks(!this.pair ? 'chakram' : this.last ? 'chakram-black' : 'chakram-white', p.forms)[0];
    for (const side of p.has('split') ? [0, -1, 1] : [0]) {
      const image = g.add.image(x, y, look).setDepth(9004).setScale(scaleOf('chakram') * (side ? 0.7 : 1));
      if (echo) image.setTint(0x5fe0c4).setAlpha(0.6);
      this.discs.push({ x, y, echo, side: this.last, dir: aim + side * ART.splitAngle * 1.6, state: 'out', t: 0, power: side ? power * ART.splitDamage : power, hits: new Set(), image });
    }
    sfx.chakram();
  }

  private turn(d: Disc): void {
    d.state = 'back';
    d.t = 0;
    d.hits.clear();
  }

  update(dt: number): void {
    if (this.boosted.some(Boolean) && Math.random() < dt * 9) this.g.fx.burst('spark', this.p.x, this.p.cy, 1);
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
        g.shots.parryAt(d.x, d.y, 8);
        if (!out && Math.hypot(p.x - d.x, p.cy - d.y) < 9) { this.catch(d); break; }
      }
      if (d.state === 'out' && d.t >= time) this.turn(d);
    }
  }

  private catch(d: Disc): void {
    d.image.destroy();
    this.discs = this.discs.filter((q) => q !== d);
    if (d.echo || !this.holds(d.side)) return;
    this.p.caught(this.w.cooldown);
    if (!this.pair || !this.p.dancing) { sfx.catch(); return; }
    this.boosted[d.side] = true;
    sfx.discs();
    this.g.fx.nova(this.p.x, this.p.cy, 26, d.side ? 0x8a7cc8 : 0xfff3d6);
  }

  clear(): void {
    this.discs.forEach((d) => d.image.destroy());
    this.discs = [];
    this.boosted = [false, false];
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const d of this.discs) add(d.x, d.y, 'small', 0.9);
  }
}

interface Rune { x: number; y: number; t: number; power: number; radius: number; extra: boolean; image: Phaser.GameObjects.Image;
  /** Three Inks: which of them it is written with, or none. */
  ink?: number;
  /** The third ink has started to drag everyone in; seconds left. */
  pull?: number; whirl?: Phaser.GameObjects.Image }

const FIRE = 0, ICE = 1, PULL = 2;
const INKS = ['rune-fire', 'rune-ice', 'rune-pull'], GLOW = [0xff8a3a, 0x9fdcff, 0x7f8cf0], DROPS = ['ember', 'crystal', 'violet'] as const;

/** Lie on the floor until an enemy steps on them; too many at once set off the oldest. */
export class Runes implements Arm {
  private runes: Rune[] = [];
  /** Runes written so far with the three inks. */
  private written = 0;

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
    if (!echo) this.written++;
    const at = this.spot(aimX + (echo ? 9 : 0), aimY);
    this.add(at.x, at.y, power, echo);
    if (this.p.has('split') && !echo) {
      const side = Math.atan2(at.y - this.p.cy, at.x - this.p.x) + Math.PI / 2;
      for (const s of [-24, 24]) {
        const x = at.x + Math.cos(side) * s, y = at.y + Math.sin(side) * s;
        if (!this.g.grid.boxHits(x, y, 5, 3)) this.add(x, y, power * ART.splitDamage, true);
      }
    }
    const own = this.runes.filter((r) => !r.extra && r.pull === undefined), extra = this.runes.filter((r) => r.extra && r.pull === undefined);
    if (own.length > this.w.limit) this.fire(own[0]);
    extra.slice(0, Math.max(0, extra.length - this.w.limit * 2)).forEach((r) => this.fire(r));
    sfx.rune();
  }

  private add(x: number, y: number, power: number, extra: boolean): void {
    const ink = this.p.turned('inks') ? (this.written + 2) % 3 : undefined;
    const image = this.g.add.image(x, y, ink === undefined ? 'floor-rune' : INKS[ink]).setDepth(5.5).setAlpha(0.4);
    this.runes.push({ x, y, t: 0, power, radius: this.w.radius * this.p.mods.reach * (extra ? 0.75 : 1), extra, image, ink });
  }

  private fire(r: Rune): void {
    const { g, p, w } = this;
    if (r.ink === PULL && r.pull === undefined) {
      r.pull = FORM.inkPullTime;
      r.whirl = g.add.image(r.x, r.y, 'whirl-pool').setDepth(5.6);
      sfx.inkpull();
      return;
    }
    r.image.destroy();
    r.whirl?.destroy();
    this.runes = this.runes.filter((q) => q !== r);
    if (r.ink === FIRE) sfx.inkfire(); else if (r.ink === ICE) sfx.frost('hero'); else sfx.blast('hero');
    g.fx.nova(r.x, r.y, r.radius, r.ink === undefined ? 0xc79bf0 : GLOW[r.ink]);
    g.fx.burst(r.ink === undefined ? 'violet' : DROPS[r.ink], r.x, r.y, 22);
    if (r.ink === ICE) g.fx.flare('frost-patch', r.x, r.y, 1.3, { scale: r.radius / this.w.radius, from: 0.7, depth: 5.6 });
    g.props.blast(r.x, r.y, r.radius * 0.8, this.p.has('pickaxe'));
    for (const e of g.enemiesNear(r.x, r.y, r.radius)) if (e.vulnerable) {
      p.strike(e, w.damage * r.power, Math.atan2(e.cy - r.y, e.x - r.x), r.ink === PULL ? 0 : w.knockback, true);
      if (r.ink === FIRE) e.ignite();
      if (r.ink === ICE) if (e === g.boss) e.numb(FORM.inkSlowTime); else e.freeze(FORM.inkFreeze);
    }
  }

  /** The third ink: everyone around slides to the middle, where the rune goes off a moment later. */
  private drag(r: Rune, dt: number): void {
    const { g } = this, reach = FORM.inkReach * this.p.mods.reach * (r.extra ? 0.75 : 1), q = r.pull! / FORM.inkPullTime;
    r.pull! -= dt;
    r.image.setAlpha(1);
    r.whirl!.setScale(scaleOf('whirl-pool') * (0.35 + 0.65 * q) * (reach / 30)).setAlpha(0.55 + 0.4 * (1 - q));
    for (const e of g.enemiesNear(r.x, r.y, reach)) {
      const dx = r.x - e.x, dy = r.y - e.y + 3, far = Math.hypot(dx, dy), step = Math.min(far, FORM.inkPull * dt);
      if (e !== g.boss && e.vulnerable && far > 2) e.step((dx / far) * step, (dy / far) * step);
    }
    if (r.pull! <= 0) this.fire(r);
  }

  update(dt: number): void {
    const { g, w } = this;
    for (const r of [...this.runes]) {
      if (r.pull !== undefined) { this.drag(r, dt); continue; }
      const before = r.t;
      r.t += dt;
      const live = r.t >= w.arm, size = scaleOf(r.image.texture.key) * (r.extra ? 0.75 : 1), beat = Math.sin(r.t * 5) * 0.12;
      r.image.setAlpha(live ? 0.88 + beat : 0.3 + (0.3 * r.t) / w.arm).setScale(size * (live ? 1 : 0.6 + (0.4 * r.t) / w.arm));
      if (!live) continue;
      if (before < w.arm) g.fx.burst(r.ink === undefined ? 'violet' : DROPS[r.ink], r.x, r.y, 5);
      // The floor is seen at an angle, so distances along it are shorter up and down.
      if (g.enemies.some((e) => !e.dead && e.vulnerable && Math.hypot(e.x - r.x, (e.y - 3 - r.y) * 1.25) < w.trigger + e.radius)) this.fire(r);
    }
  }

  clear(): void {
    this.runes.forEach((r) => { r.image.destroy(); r.whirl?.destroy(); });
    this.runes = [];
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const r of this.runes) add(r.x, r.y, 'small', r.t >= this.w.arm ? 0.95 : 0.5);
  }
}

interface Orb {
  x: number; y: number;
  /** hang: a star of the Constellation at the place it was sent to. */
  state: 'home' | 'out' | 'hang' | 'back';
  t: number;
  dir: number; left: number;
  power: number;
  hits: Set<Foe>;
  /** When this orb may hurt the same enemy again. */
  again: Map<Foe, number>;
  extra: boolean;
  image: Phaser.GameObjects.Image;
}

/** Circle around the hero, hurt by touch and stop shots; an attack sends one where the hero aims. Stars of the Constellation stay there until they are called back. */
export class Orbs implements Arm {
  private orbs: Orb[] = [];
  /** How many there are without the two of the Triple String. */
  private base = 0;
  private lines?: Phaser.GameObjects.Graphics;
  /** Time until the light between the stars burns again. */
  private burnT = 0;
  private angle = 0;
  private clock = 0;

  constructor(private g: GameScene, private p: Player, private w: OrbsWeapon) {}

  get ready(): number { return this.orbs.length ? this.orbs.filter((o) => o.state === 'home').length / this.orbs.length : 1; }

  private get stars(): boolean { return this.p.turned('constellation'); }
  private get hanging(): Orb[] { return this.orbs.filter((o) => o.state === 'hang'); }

  /** Artifacts and the Constellation can add orbs during a run. */
  private fill(): void {
    const { p } = this, base = this.stars ? FORM.stars : this.w.count, count = base + (p.has('split') ? 2 : 0);
    if (this.orbs.length === count && this.base === base) return;
    if (this.base !== base) this.clear();
    this.base = base;
    while (this.orbs.length < count) {
      const extra = this.orbs.length >= base;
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
    o.left = Phaser.Math.Clamp(Math.hypot(dx, dy) + (this.stars ? 0 : 6), 30, w.range * p.mods.reach);
    o.power = power;
    o.hits.clear();
    sfx.orbs();
    return true;
  }

  /** Constellation: no star is left at home, and at least one of them can be called back. */
  get spread(): boolean { return this.stars && this.hanging.length > 0 && !this.orbs.some((o) => o.state === 'home'); }

  /** Constellation: every star that hangs somewhere comes back. */
  call(): void {
    const { hanging } = this;
    for (const o of hanging) o.state = 'back';
    if (hanging.length) sfx.recall();
  }

  /** Hurts whoever a circling orb or a hanging star touches, each one now and then. */
  private touch(o: Orb, e: Foe): void {
    const { p, w } = this;
    if (e.dead || !e.vulnerable || (o.again.get(e) ?? 0) > this.clock) return;
    o.again.set(e, this.clock + w.again / p.pace);
    p.strike(e, w.damage * p.might * (o.extra ? ART.splitDamage : 1), Math.atan2(e.cy - o.y, e.x - o.x), w.knockback, false);
  }

  /** The light between the hanging stars, in the order in which they surround their middle. Everyone on a line or inside burns. */
  private shine(dt: number): void {
    const { g } = this, all = this.hanging, light = this.lines ??= g.add.graphics().setDepth(9002);
    light.clear();
    if (all.length < 2) return;
    const mx = all.reduce((n, o) => n + o.x, 0) / all.length, my = all.reduce((n, o) => n + o.y, 0) / all.length;
    const ring = [...all].sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx)), beat = 0.75 + 0.25 * Math.sin(this.clock * 7);
    const edges = ring.length === 2 ? [[ring[0], ring[1]]] : ring.map((o, i) => [o, ring[(i + 1) % ring.length]]);
    if (ring.length > 2) light.fillStyle(0xffe9a3, 0.1 * beat).fillPoints(ring.map((o) => new Phaser.Math.Vector2(o.x, o.y)), true);
    for (const [width, color, alpha] of [[5, 0xe8a93c, 0.22], [2.5, 0xffe9a3, 0.5], [1, 0xffffff, 0.95]] as const) {
      light.lineStyle(width, color, alpha * beat);
      for (const [a, b] of edges) light.lineBetween(a.x, a.y, b.x, b.y);
    }
    if ((this.burnT -= dt) > 0) return;
    this.burnT = ART.statusTick;
    const area = new Phaser.Geom.Polygon(ring.map((o) => new Phaser.Math.Vector2(o.x, o.y)));
    for (const e of g.enemies) {
      if (e.dead || !e.vulnerable) continue;
      const near = edges.some(([a, b]) => {
        const dx = b.x - a.x, dy = b.y - a.y, q = Phaser.Math.Clamp(((e.x - a.x) * dx + (e.cy - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        return Math.hypot(e.x - a.x - dx * q, e.cy - a.y - dy * q) < e.radius + FORM.starLine;
      });
      if (!near && (ring.length < 3 || !Phaser.Geom.Polygon.Contains(area, e.x, e.cy))) continue;
      e.ignite();
      e.drain(FORM.starLight * this.p.might, '#ffe9a3', 'spark');
    }
  }

  update(dt: number): void {
    const { g, p, w } = this;
    this.fill();
    const stars = this.stars, quick = stars ? FORM.starPace : 1, looks = flyingLooks(stars ? 'little-star' : 'star-orb', p.forms);
    this.clock += dt;
    this.angle += w.spin * p.pace * quick * dt;
    if (stars) this.shine(dt);
    this.orbs.forEach((o, i) => {
      const home = this.slotOf(i), share = o.extra ? ART.splitDamage : 1;
      o.t += dt;
      if (o.state === 'home') {
        o.x = home.x;
        o.y = home.y;
        for (const e of g.enemies) if (this.touches(o, e)) this.touch(o, e);
        g.shots.parryAt(o.x, o.y, 8);
      } else if (o.state === 'hang') {
        for (const e of g.enemiesNear(o.x, o.y, 6)) this.touch(o, e);
        g.shots.parryAt(o.x, o.y, 8);
        if (g.room.cleared || o.t > FORM.starStay || Math.hypot(p.x - o.x, p.cy - o.y) > FORM.starFar) o.state = 'back';
      } else if (o.state === 'out') {
        const step = Math.min(o.left, w.speed * quick * dt), n = Math.max(1, Math.ceil(step / 4));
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
        if (o.left <= 0.01 && stars) {
          o.state = 'hang';
          o.t = 0;
          sfx.star();
          g.fx.nova(o.x, o.y, 12, 0xffe9a3);
        // Waits at the target for as long as it can still be back on time.
        } else if (o.left <= 0.01 && o.t >= w.away / p.pace - Math.hypot(home.x - o.x, home.y - o.y) / (w.speed * 1.3)) o.state = 'back';
      } else {
        const dx = home.x - o.x, dy = home.y - o.y, d = Math.hypot(dx, dy), step = w.speed * 1.3 * quick * dt;
        if (d <= step + 2) o.state = 'home';
        else { o.x += (dx / d) * step; o.y += (dy / d) * step; }
      }
      // While circling, an orb goes behind the hero and comes out in front.
      o.image.setTexture(looks[i % looks.length]).setPosition(o.x, o.y).setDepth(o.state === 'home' ? p.y + (o.y - p.cy) * 0.5 : 9004).setAlpha(o.state === 'back' ? 0.55 : 1);
      if (stars) o.image.setAngle(o.state === 'home' ? 0 : o.state === 'hang' ? Math.sin(this.clock * 3 + i) * 12 : o.image.angle + dt * 700);
      if (Math.random() < dt * (o.state === 'home' || o.state === 'hang' ? 5 : 25)) g.fx.burst(stars ? 'spark' : 'violet', o.x, o.y, 1);
    });
  }

  clear(): void {
    this.orbs.forEach((o) => o.image.destroy());
    this.orbs = [];
    this.lines?.destroy();
    this.lines = undefined;
  }

  light(add: Parameters<Arm['light']>[0]): void {
    for (const o of this.orbs) if (o.state !== 'home') add(o.x, o.y, 'small', 0.9);
  }
}
