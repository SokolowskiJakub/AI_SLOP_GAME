import type Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';
import type { Lighting } from '../Lighting';
import * as signs from '../signs';
import { gust, inCone } from './cone';

const C = ENEMIES.bellowsman, BLOW = C.blow;
/** Poses that only he has: out of breath and hit. */
const SPENT = 1, HIT = 2;

/** Breathes in with the bellows on his back and blows everybody away. The hot air also warms up whoever is made of metal. */
export class Bellowsman extends Enemy {
  /** Out of breath and wide open. */
  private get spent(): boolean { return this.state === 'recover' && !this.staggered; }
  protected get weakness(): number { return this.spent || this.state === 'stun' ? C.spent : 1; }

  protected act(dt: number, dist: number): void {
    if (this.state !== 'strike') return this.shoot(dt, dist, C, () => { sfx.bellowsout(); return BLOW.time; });
    if (this.t <= 0) return this.enter('recover', C.recover);
    this.turnTo(dt, BLOW.turn);
    this.faceLeft = Math.cos(this.dir) < 0;
    this.blow(dt);
  }

  protected beginWindup(t: number): boolean {
    const begins = super.beginWindup(t);
    if (begins) sfx.bellowsin();
    return begins;
  }

  private blow(dt: number): void {
    const { player: p, enemies, grid } = this.g, cos = Math.cos(this.dir), sin = Math.sin(this.dir);
    const force = (d: number) => BLOW.push * (1 - (0.55 * d) / BLOW.reach) * dt, clear = (x: number, y: number) => grid.lineClear(this.x, this.y - 3, x, y - 3, 2, true);
    const at = inCone(this, this.dir, p.x, p.cy, BLOW.reach, BLOW.halfArc);
    if (at !== null && !p.dodging && !p.dead && clear(p.x, p.y)) {
      p.tow(cos * force(at), sin * force(at));
      if (at < BLOW.close) p.hurt(C.damage, this.x, this.y, this.kind);
    }
    for (const e of enemies) {
      const far = e === this || !e.vulnerable ? null : inCone(this, this.dir, e.x, e.cy, BLOW.reach, BLOW.halfArc);
      if (far === null || !clear(e.x, e.y)) continue;
      e.heat();
      e.shove(cos * force(far), sin * force(far));
    }
    if (Math.random() < dt * 26) {
      const d = Math.random() * BLOW.reach, a = this.dir + (Math.random() - 0.5) * BLOW.halfArc * 1.6;
      this.g.fx.burst('ember', this.x + Math.cos(a) * d, this.cy + Math.sin(a) * d, 1);
    }
  }

  protected die(angle: number): void {
    this.g.litter('torn-bellows', this.x, this.y + 2);
    super.die(angle);
  }

  protected get pose(): number { return this.spent ? SPENT : this.staggered ? HIT : this.state === 'strike' ? POSE.strike : super.pose; }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { signs.blow(gfx, this.x, this.cy + 2, BLOW.reach, this.dir, BLOW.halfArc, q, this.g.clock); }

  light(L: Lighting): void {
    super.light(L);
    if (this.state === 'strike') L.add(this.x + Math.cos(this.dir) * 14, this.cy, 'small', 0.85);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.state === 'strike') gust(gfx, this, this.dir, BLOW.reach, BLOW.halfArc, this.g.clock, 1 - Math.abs(this.t / BLOW.time - 0.5) * 1.2);
    super.drawOverlay(gfx);
  }
}
