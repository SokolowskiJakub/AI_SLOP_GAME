import type Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';
import type { Foe, FoeState } from '../Foe';
import type { Lighting } from '../Lighting';

const C = ENEMIES.smith, FORGE = C.forge;
/** Poses that only he has: the hammer on the anvil, and hiding behind it. */
const ANVIL = 1, AFRAID = 2;
/** How far behind the friend he stands, how close he lets the hero come and how many times he strikes. */
const BEHIND = 24, SHY = 54, BLOWS = 3;

/** Works on the others behind their backs. Alone he hides behind his anvil for a moment and then fights. */
export class Smith extends Enemy {
  private busy: 'forge' | 'fear' | null = null;
  private forgeT = 1 + Math.random();
  private client?: Foe;
  private brave = false;

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.busy = null;
  }

  private stay(what: NonNullable<Smith['busy']>, time: number): void {
    this.enter('recover', time);
    this.busy = what;
  }

  protected act(dt: number, dist: number): void {
    this.forgeT -= dt;
    if (this.busy) return this.work(dt);
    if (this.state !== 'move') return this.duel(dt, dist, C);
    const p = this.prey, away = (e: Foe) => Math.hypot(e.x - this.x, e.y - this.y);
    const friends = this.g.enemies.filter((e) => e !== this && !e.dead && !e.asleep && e.kind !== this.kind).sort((a, b) => Number(a.forged) - Number(b.forged) || away(a) - away(b)), [friend] = friends;
    if (!friend) {
      if (this.brave) return this.duel(dt, dist, C);
      this.brave = true;
      return this.stay('fear', C.fear);
    }
    if (!friend.forged && this.forgeT <= 0 && away(friend) < FORGE.reach && dist > SHY * 0.6) {
      this.client = friend;
      return this.stay('forge', FORGE.time);
    }
    if (dist < SHY) { if (this.walk(dt, Math.atan2(this.y - p.y, this.x - p.x) + this.strafe * 0.5, C.speed)) this.strafe *= -1; return; }
    const d = Math.hypot(friend.x - p.x, friend.y - p.y) || 1, x = friend.x + ((friend.x - p.x) / d) * BEHIND, y = friend.y + ((friend.y - p.y) / d) * BEHIND;
    if (!this.g.grid.lineClear(this.x, this.y - 3, x, y - 3, 5)) { if (away(friend) > FORGE.reach * 0.7) this.chase(dt, C.speed); }
    else if (Math.hypot(x - this.x, y - this.y) > 5) this.walk(dt, Math.atan2(y - this.y, x - this.x), C.speed);
  }

  /** Which of his blows it is, and how far it has got. */
  private get beat(): number { return (1 - Math.max(0, this.t) / FORGE.time) * BLOWS; }

  private work(dt: number): void {
    const { client } = this;
    if (this.busy === 'forge') {
      const before = Math.floor(((1 - (this.t + dt) / FORGE.time) * BLOWS) + 0.4);
      if (Math.floor(this.beat + 0.4) > before && before >= 0) {
        sfx.smithing();
        this.g.fx.burst('spark', this.x + (this.faceLeft ? -13 : 13), this.y - 9, 10);
      }
      if (this.t > 0) return;
      this.forgeT = FORGE.every;
      if (client && !client.dead) { client.forged = true; this.g.fx.nova(client.x, client.cy, 18, 0xffa040); this.g.fx.burst('metal', client.x, client.cy, 14); }
    }
    if (this.t <= 0) this.enter('move', 0);
  }

  protected get pose(): number {
    if (this.busy === 'fear') return AFRAID;
    if (this.busy === 'forge') return this.beat % 1 > 0.6 ? ANVIL : POSE.windup;
    return super.pose;
  }

  light(L: Lighting): void {
    super.light(L);
    if (this.busy === 'forge') L.add(this.x + (this.faceLeft ? -13 : 13), this.y - 9, 'small', 0.8);
  }

  /** A thread of sparks shows whom he works for. */
  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.busy === 'forge' && this.client && !this.client.dead) {
      const { x, cy } = this.client, x0 = this.x + (this.faceLeft ? -13 : 13), y0 = this.y - 10, q = 1 - Math.max(0, this.t) / FORGE.time;
      for (let i = 0; i < 9; i++) {
        const k = (i / 9 + this.g.clock * 0.9) % 1;
        gfx.fillStyle(i % 2 ? 0xffe08a : 0xff9a3a, 0.75 * Math.min(1, q * 4) * (1 - Math.abs(k - 0.5))).fillRect(x0 + (x - x0) * k - 1, y0 + (cy - y0) * k - Math.sin(k * Math.PI) * 12 - 1, 2, 2);
      }
    }
    super.drawOverlay(gfx);
  }
}
