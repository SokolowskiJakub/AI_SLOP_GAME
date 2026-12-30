import type Phaser from 'phaser';
import { sfx } from '../../core/sfx';
import { ENEMIES, VISION } from '../../data/balance';
import type { Lighting } from '../Lighting';
import * as signs from '../signs';
import { Flyer } from './Flyer';

const C = ENEMIES.jellyfish, { current: CURRENT } = C;
/** Height at which the current runs, a bit lower than the bells. */
const WIRE = 10;
const PALE = 0xbfeaff, BLUE = 0x5aa6ff;
/** The hero has to be this close to the line between the two before they begin. */
const BETWEEN = 13;
/** How long before the current they stop moving. */
const SETTLED = 0.35;

/** Two of them drift to both sides of the hero and let a current run between them. */
export class Jellyfish extends Flyer {
  private mate: Jellyfish | null = null;
  /** One of the two decides for both. */
  private leads = false;
  private axis = Math.random() * Math.PI * 2;
  /** This attack is one of the pair, not a sting. */
  private wired = false;
  private quiet?: () => void;

  /** Whether it can hold its end of the current; a charmed one is not among the enemies. */
  private get able(): boolean { return !this.dead && !this.frozen && this.g.enemies.includes(this); }
  private get end(): [number, number] { return [this.x, this.y - WIRE]; }

  protected act(dt: number, dist: number): void {
    if (this.mate && (this.mate.dead || !this.g.enemies.includes(this.mate))) this.part();
    if (!this.mate) this.pair();
    const { mate } = this;
    if (this.attacking && this.wired && (!mate || !mate.able || mate.state !== this.state)) return this.rest(0.5);
    switch (this.state) {
      case 'move':
        if (mate) this.surround(dt, mate); else this.stalk(dt, dist);
        break;
      case 'windup':
        // They keep up with the hero almost to the end
        if (mate && this.wired && this.t > SETTLED) this.drift(dt, mate, 0.7);
        if (this.t > 0 || (mate && this.wired && !this.leads)) break;
        this.enter('strike', this.wired ? CURRENT.time : 0.25);
        if (this.wired) mate!.enter('strike', CURRENT.time);
        this.quiet = sfx.current();
        if (!this.wired) this.sting(dist);
        break;
      case 'strike':
        if (this.wired && this.leads) this.shock(mate!);
        if (this.t <= 0 && (!this.wired || this.leads)) { if (this.wired) mate!.rest(C.recover); this.rest(C.recover); }
        break;
      default:
        if (this.t <= 0) { this.cooldown = C.cooldown * (0.8 + Math.random() * 0.4); this.enter('move', 0); }
    }
  }

  private pair(): void {
    const free = this.g.enemies.find((e): e is Jellyfish => e instanceof Jellyfish && e !== this && !e.dead && !e.mate && e.state === 'move');
    if (!free || this.state !== 'move') return;
    Object.assign(this, { mate: free, leads: true });
    Object.assign(free, { mate: this, leads: false });
  }

  private part(): void {
    const { mate } = this;
    this.mate = null;
    if (mate) mate.mate = null;
  }

  private rest(time: number): void {
    this.quiet?.();
    this.quiet = undefined;
    this.enter('recover', time);
  }

  /** Each of them has its own side of the hero; the line between them turns slowly. */
  private drift(dt: number, mate: Jellyfish, pace = 1): void {
    const p = this.prey, { around } = CURRENT;
    if (this.leads) this.axis += dt * 0.4 * this.strafe;
    const axis = this.leads ? this.axis : mate.axis + Math.PI, x = p.x + Math.cos(axis) * around, y = p.y + Math.sin(axis) * around * 0.85;
    if (Math.hypot(x - this.x, y - this.y) > 2) this.walk(dt, Math.atan2(y - this.y, x - this.x), C.speed * pace);
  }

  private surround(dt: number, mate: Jellyfish): void {
    const { near, far } = CURRENT;
    this.drift(dt, mate);
    const apart = Math.hypot(mate.x - this.x, mate.y - this.y);
    if (!this.leads || this.cooldown > 0 || mate.cooldown > 0 || mate.state !== 'move' || !mate.able || apart < near || apart > far || this.offLine(mate) > BETWEEN || !this.beginWindup(C.windup)) return;
    mate.enter('windup', C.windup);
    this.wired = mate.wired = true;
    sfx.warn();
  }

  /** A single one comes close and stings everybody around. */
  private stalk(dt: number, dist: number): void {
    if (dist > C.sting - 10) this.chase(dt, C.speed);
    if (dist > C.sting || this.cooldown > 0 || !this.beginWindup(C.windup)) return;
    this.wired = false;
    sfx.warn();
  }

  private sting(dist: number): void {
    const p = this.prey;
    this.g.fx.nova(this.x, this.y - 4, C.sting, PALE);
    if (dist < C.sting + 3 - p.slack) p.hurt(C.damage, this.x, this.y, this.kind);
  }

  /** Distance of the hero from the line between the two. */
  private offLine(mate: Jellyfish): number {
    const p = this.prey, [x0, y0] = this.end, [x1, y1] = mate.end, dx = x1 - x0, dy = y1 - y0;
    const q = Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.cy - y0) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - x0 - dx * q, p.cy - y0 - dy * q);
  }

  private shock(mate: Jellyfish): void {
    const p = this.prey;
    if (this.offLine(mate) < CURRENT.half + 6 - p.slack / 2) p.hurt(C.damage, (this.x + mate.x) / 2, (this.y + mate.y) / 2, this.kind);
    if (Math.random() < 0.3) this.g.fx.burst('spark', ...this.along(mate, Math.random()), 1);
  }

  private along(mate: Jellyfish, q: number): [number, number] {
    const [x0, y0] = this.end, [x1, y1] = mate.end;
    return [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q];
  }

  light(L: Lighting): void {
    super.light(L);
    // Its bell glows a little on its own
    L.add(this.x, this.cy, 'small', this.state === 'strike' ? 0.9 : 0.45);
    if (this.mate && this.leads && this.wired && this.state === 'strike') for (let q = 0.2; q < 1; q += 0.2) L.add(...this.along(this.mate, q), 'small', 0.7);
  }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void {
    if (!this.wired) return signs.spot(gfx, this.x, this.y - 3, C.sting, q, this.g.clock);
    if (this.mate && this.leads) signs.beam(gfx, ...this.end, ...this.mate.end, q, this.t <= SETTLED, this.g.clock);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    super.drawOverlay(gfx);
    const { mate } = this;
    if (!mate || !this.leads || !this.wired || this.state !== 'strike' || Math.hypot(this.x - this.g.player.x, this.y - this.g.player.y) > VISION.radius * 3) return;
    const [x0, y0] = this.end, [x1, y1] = mate.end, d = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(3, Math.round(d / 7)), nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    // It jumps to a new shape a few times in a second and not in every frame
    const beat = Math.floor(this.g.clock * 18), bend = (i: number) => (i % n ? Math.sin(i * 12.9 + beat * 78.2) * 6 : 0);
    for (const [width, color, alpha] of [[5, BLUE, 0.35], [1.5, PALE, 1]] as const) {
      gfx.lineStyle(width, color, alpha).beginPath().moveTo(x0, y0);
      for (let i = 1; i <= n; i++) gfx.lineTo(x0 + ((x1 - x0) * i) / n + nx * bend(i), y0 + ((y1 - y0) * i) / n + ny * bend(i));
      gfx.strokePath();
    }
  }

  vanish(gone: boolean): void {
    super.vanish(gone);
    this.quiet?.();
  }

  destroy(): void {
    super.destroy();
    this.quiet?.();
  }
}
