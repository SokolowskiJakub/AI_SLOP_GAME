import Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES, type EnemyKind } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import { Enemy } from '../Enemy';
import type { Foe, FoeState } from '../Foe';
import type { Lighting } from '../Lighting';

const C = ENEMIES.lamplighter, GOLD = 0xffc860;
/** Poses that only he has: over the planted lantern and crouching with fear. */
const PLANTED = 1, AFRAID = 2;
/** How far behind the friend he stands, and how close he lets the hero come. */
const BEHIND = 26, SHY = 58;

/** Keeps behind the others and covers them with his light. Alone he loses his head for a moment and then fights. */
export class Lamplighter extends Enemy {
  /** What he does while he does not fight: raises the lantern, stands over it or trembles. */
  private busy: 'raise' | 'plant' | 'fear' | null = null;
  private plantT = 2 + Math.random() * 2;
  private brave = false;
  /** Radius of the light now. */
  private reach = 0;
  private halo: Phaser.GameObjects.Image;

  constructor(g: GameScene, kind: EnemyKind, x: number, y: number) {
    super(g, kind, x, y);
    this.halo = g.add.image(x, y, 'glow').setTint(0xffa040).setBlendMode(Phaser.BlendModes.ADD).setDepth(7).setAlpha(0);
  }

  /** Any blow puts the light out for a moment. */
  private get out(): boolean { return this.dead || this.frozen || this.staggered || this.state === 'stun' || this.busy === 'fear'; }
  covers(other: Foe): boolean { return !this.out && other.kind !== this.kind && Math.hypot(other.x - this.x, other.y - this.y) < this.reach; }

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.busy = null;
  }

  private stay(what: NonNullable<Lamplighter['busy']>, time: number): void {
    this.enter('recover', time);
    this.busy = what;
  }

  protected act(dt: number, dist: number): void {
    this.plantT -= dt;
    if (this.busy) return this.go();
    if (this.state !== 'move') return this.duel(dt, dist, C);
    const p = this.prey, away = (e: Foe) => Math.hypot(e.x - p.x, e.y - p.y);
    const [friend] = this.g.enemies.filter((e) => e !== this && !e.dead && !e.asleep && e.kind !== this.kind).sort((a, b) => away(a) - away(b));
    if (!friend) {
      if (this.brave) return this.duel(dt, dist, C);
      this.brave = true;
      return this.stay('fear', C.fear);
    }
    if (this.plantT <= 0 && dist > SHY && Math.hypot(friend.x - this.x, friend.y - this.y) < C.light.planted - 12) {
      sfx.lampraise();
      return this.stay('raise', C.plant.raise);
    }
    this.follow(dt, dist, friend, away(friend) || 1);
  }

  /** Walks so that the friend is between him and the hero. */
  private follow(dt: number, dist: number, friend: Foe, d: number): void {
    const p = this.prey, x = friend.x + ((friend.x - p.x) / d) * BEHIND, y = friend.y + ((friend.y - p.y) / d) * BEHIND;
    if (dist < SHY) {
      if (this.walk(dt, Math.atan2(this.y - p.y, this.x - p.x) + this.strafe * 0.5, C.speed)) this.strafe *= -1;
    } else if (!this.g.grid.lineClear(this.x, this.y - 3, x, y - 3, 5)) {
      if (Math.hypot(friend.x - this.x, friend.y - this.y) > C.light.radius * 0.6) this.chase(dt, C.speed);
    } else if (Math.hypot(x - this.x, y - this.y) > 6) this.walk(dt, Math.atan2(y - this.y, x - this.x), C.speed);
  }

  private go(): void {
    if (this.t > 0) return;
    if (this.busy === 'raise') {
      this.stay('plant', C.plant.time);
      this.g.fx.burst('ember', this.x + (this.faceLeft ? -9 : 9), this.y - 6, 20);
      return;
    }
    if (this.busy === 'plant') this.plantT = C.plant.every;
    this.enter('move', 0);
  }

  protected die(angle: number): void {
    super.die(angle);
    sfx.lampbreak();
    this.g.litter('broken-lantern', this.x, this.y + 2);
    // The oil runs out and burns whoever stands in it
    for (let i = 0; i < C.fires; i++) {
      const a = (i / C.fires) * Math.PI * 2, x = this.x + Math.cos(a) * 13, y = this.y + Math.sin(a) * 9;
      if (!this.g.grid.solidAt(x, y)) this.g.hazards.flame(x, y, this.kind);
    }
  }

  protected get pose(): number {
    if (this.busy) return this.busy === 'raise' ? POSE.windup : this.busy === 'plant' ? PLANTED : AFRAID;
    return super.pose;
  }

  protected draw(dt: number): void {
    super.draw(dt);
    const full = this.out ? 0 : this.busy === 'plant' ? C.light.planted : C.light.radius;
    this.reach += (full - this.reach) * Math.min(1, dt * (this.out ? 20 : 6));
    this.halo.setPosition(this.x, this.y - 4).setScale((this.reach * 2) / 96).setAlpha(this.reach > 4 ? 0.34 + Math.sin(this.g.clock * 9) * 0.03 : 0);
  }

  light(L: Lighting): void {
    super.light(L);
    const share = Math.min(1, this.reach / C.light.radius), far = Math.max(0, this.reach - C.light.radius);
    if (share < 0.1) return;
    L.add(this.x, this.y - 8, 'torch', 0.9 * share);
    if (far > 4) for (let i = 0; i < 6; i++) L.add(this.x + Math.cos(i * 1.05) * far, this.y - 4 + Math.sin(i * 1.05) * far, 'torch', 0.6);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.reach > 8) {
      gfx.lineStyle(1, GOLD, 0.3).strokeCircle(this.x, this.y - 3, this.reach);
      for (const e of this.g.enemies) if (!e.dead && e !== this && this.covers(e)) gfx.lineStyle(1.5, GOLD, 0.75).strokeEllipse(e.x, e.y - 1, e.radius * 3.2, e.radius * 1.5);
    }
    super.drawOverlay(gfx);
  }

  vanish(gone: boolean): void {
    super.vanish(gone);
    this.halo.setVisible(!gone);
  }

  destroy(): void {
    super.destroy();
    this.halo.destroy();
  }
}
