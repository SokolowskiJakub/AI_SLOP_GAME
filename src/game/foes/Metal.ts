import type Phaser from 'phaser';
import { sfx } from '../../core/sfx';
import { ENEMIES, type EnemyKind } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import { Enemy } from '../Enemy';
import type { Lighting } from '../Lighting';

/** Whoever is made of hot metal. Fire, hot air and molten metal make them glow, ice puts them out. */
abstract class Metal extends Enemy {
  protected hot = true;

  get fireproof(): boolean { return true; }
  ignite(): void { this.heat(); }

  /** Changes at once, without the moment it usually takes. */
  protected glow(hot: boolean): void {
    if (this.hot === hot) return;
    this.hot = hot;
    if (hot) sfx.castheat(); else sfx.castcool();
    this.g.fx.burst(hot ? 'metal' : 'dust', this.x, this.cy, 12);
  }

  freeze(time: number): void {
    this.glow(false);
    super.freeze(time);
  }

  protected draw(dt: number): void {
    this.wear(this.hot ? this.kind : `${this.kind}-cold`);
    super.draw(dt);
    if (this.hot && dt && Math.random() < dt * 4) this.g.fx.burst('ember', this.x + (Math.random() - 0.5) * this.radius, this.cy - Math.random() * 8, 1);
  }

  light(L: Lighting): void {
    super.light(L);
    if (this.hot) L.add(this.x, this.cy - 2, 'small', 0.85);
  }
}

const CAST = ENEMIES.casting, COLD = CAST.cold, CHANGE = CAST.change;
/** The drawing in which the glow climbs up or sinks. */
const CHANGING = 1, HIT = 2;
/** What it is while it is cold. */
const STIFF = { ...CAST, speed: COLD.speed, damage: COLD.damage, windup: COLD.windup };

/** Changes between hot and cold, now quick and soft, now slow and hard. */
export class Casting extends Metal {
  private left = CHANGE.every * (0.6 + Math.random() * 0.4);
  private changing = 0;

  constructor(g: GameScene, kind: EnemyKind, x: number, y: number) {
    super(g, kind, x, y);
    this.hot = Math.random() < 0.6;
  }

  protected get weakness(): number { return this.frozen ? 1 : this.hot ? CAST.soft : COLD.share; }

  heat(): void {
    this.changing = 0;
    this.left = CHANGE.every;
    this.glow(true);
  }

  protected glow(hot: boolean): void {
    if (this.hot !== hot) { this.left = CHANGE.every; this.changing = 0; }
    super.glow(hot);
  }

  protected act(dt: number, dist: number): void {
    if (this.changing > 0) {
      const before = this.changing;
      this.changing -= dt;
      if (before > CHANGE.time / 2 && this.changing <= CHANGE.time / 2) { const { changing } = this; this.glow(!this.hot); this.changing = changing; }
      return;
    }
    this.left -= dt;
    if (this.left <= 0 && this.state === 'move') { this.left = CHANGE.every; this.changing = CHANGE.time; return; }
    const was = this.state;
    this.duel(dt, dist, this.hot ? CAST : STIFF);
    if (was !== 'windup' || this.state !== 'strike') return;
    if (this.hot) this.g.hazards.flame(this.x + Math.cos(this.dir) * 20, this.y + Math.sin(this.dir) * 16, this.kind);
    else { this.g.shake('thud'); this.g.fx.burst('dust', this.x + Math.cos(this.dir) * 18, this.y + Math.sin(this.dir) * 14, 12); }
  }

  /** Cold metal rings under a blow that does it no harm. */
  hurt(damage: number, angle: number, knockback: number, heavy: boolean, sly = false, critical = false): void {
    const hard = !this.hot && !this.frozen && !this.dead;
    if (hard) { sfx.block('foes'); this.g.fx.burst('spark', this.x, this.cy, heavy ? 14 : 8); }
    super.hurt(hard && heavy ? (damage * COLD.heavy) / COLD.share : damage, angle, knockback, heavy, sly, critical);
  }

  protected flinch(heavy: boolean): void { if (this.hot || heavy) super.flinch(heavy); }

  protected get pose(): number { return this.changing > 0 ? CHANGING : this.staggered ? HIT : super.pose; }

  protected warn(gfx: Phaser.GameObjects.Graphics): void { this.cone(gfx, CAST.strikeRange, CAST.halfArc, 1 - Math.max(0, this.t) / (this.hot ? CAST : STIFF).windup); }
}

const SLAG = ENEMIES.apprentice, SLOW = { ...SLAG, speed: SLAG.speed * SLAG.cold, windup: SLAG.windup * 1.4 };

/** Runs in zigzags and leaps while it glows. It cools down soon. */
export class Apprentice extends Metal {
  private left = SLAG.hot * (0.8 + Math.random() * 0.4);

  protected get weakness(): number { return this.hot ? 1 : SLAG.brittle; }

  heat(): void {
    this.left = SLAG.hot;
    this.glow(true);
  }

  protected act(dt: number, dist: number): void {
    this.left -= dt;
    if (this.left <= 0) this.glow(false);
    this.leaper(dt, dist, this.hot ? SLAG : SLOW, 0.75);
  }
}
