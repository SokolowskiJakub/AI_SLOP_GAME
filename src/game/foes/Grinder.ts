import type Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';
import type { Lighting } from '../Lighting';
import * as signs from '../signs';
import { inCone, sparks } from './cone';

const C = ENEMIES.grinder, SPARKS = C.sparks;
/** How long the sound of the stone lasts; it is played again until he stops. */
const HUM = 1.05;
/** Where the grindstone is, in front of him and above the floor. */
const STONE = { ahead: 14, up: 11 };

/** Sends a cone of sparks after the hero, slower than they run. Then his grindstone jams and he can do nothing but pull at it. */
export class Grinder extends Enemy {
  private quiet?: () => void;
  private hum = 0;
  private bite = 0;
  private get jammed(): boolean { return this.state === 'recover' && !this.staggered; }
  protected get weakness(): number { return this.jammed || this.state === 'stun' ? C.jammed : 1; }
  private get stone(): [number, number] { return [this.x + (this.faceLeft ? -STONE.ahead : STONE.ahead), this.y - STONE.up]; }

  protected act(dt: number, dist: number): void {
    if (this.state !== 'strike') return this.shoot(dt, dist, C, () => { this.hum = this.bite = 0; return SPARKS.time; });
    if (this.t <= 0) {
      sfx.grindjam();
      this.g.fx.burst('spark', ...this.stone, 18);
      return this.enter('recover', C.recover);
    }
    if ((this.hum -= dt) <= 0) { this.hum = HUM; this.quiet = sfx.grind(); }
    const p = this.prey;
    this.turnTo(dt, SPARKS.turn);
    this.faceLeft = Math.cos(this.dir) < 0;
    this.walk(dt, this.dir, C.speed * 0.6);
    this.bite -= dt;
    if (this.bite <= 0 && inCone(this, this.dir, p.x, p.cy, SPARKS.reach - p.slack, SPARKS.halfArc) !== null && this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 2, true) && p.hurt(C.damage, this.x, this.y, this.kind)) this.bite = SPARKS.every;
  }

  protected enter(...now: Parameters<Enemy['enter']>): void {
    if (this.state === 'strike' && now[0] !== 'strike') this.quiet?.();
    super.enter(...now);
  }

  /** Once the stone turns, a blow no longer stops it. */
  protected flinch(heavy: boolean): void { if (this.state !== 'strike') super.flinch(heavy); }

  protected die(angle: number): void {
    const [x] = this.stone;
    this.quiet?.();
    this.g.hazards.roll(x, this.y, this.dir, this, 'grindstone');
    super.die(angle);
  }

  protected get pose(): number { return this.jammed ? POSE.special : super.pose; }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void { signs.blow(gfx, this.x, this.cy + 2, SPARKS.reach, this.dir, SPARKS.halfArc, q, this.g.clock); }

  light(L: Lighting): void {
    super.light(L);
    if (this.state !== 'strike') return;
    for (const [d, power] of [[6, 1], [32, 0.85], [62, 0.6]]) L.add(this.x + Math.cos(this.dir) * d, this.cy + Math.sin(this.dir) * d, 'small', power);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.state === 'strike') sparks(gfx, this.x + Math.cos(this.dir) * 8, this.cy + Math.sin(this.dir) * 6, this.dir, SPARKS.reach - 6, SPARKS.halfArc, this.g.clock);
    super.drawOverlay(gfx);
  }

  destroy(): void {
    this.quiet?.();
    super.destroy();
  }
}
