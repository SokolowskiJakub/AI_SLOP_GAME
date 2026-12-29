import Phaser from 'phaser';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { T } from '../../i18n';
import type { Foe } from '../Foe';
import { Flyer } from './Flyer';

const C = ENEMIES.tombmoth;
/** Height of the hero's lantern above the floor. */
const LANTERN = 5;

/** Leaps on the lantern of the hero and sits there until a dodge throws it off. */
export class TombMoth extends Flyer {
  /** The number of dodges the hero had made when it sat down; -1 when it is not sitting there. */
  private seat = -1;
  private biteT = 0;

  private get sits(): boolean { return this.seat >= 0; }
  get vulnerable(): boolean { return super.vulnerable && !this.sits; }
  get solid(): boolean { return !this.sits; }
  private get taken(): boolean { return this.g.enemies.some((e: Foe) => e instanceof TombMoth && e !== this && e.sits); }

  update(dt: number): void {
    super.update(dt);
    if (this.sits && (this.dead || this.frozen || this.g.player.dead)) this.seat = -1;
  }

  protected act(dt: number, dist: number): void {
    const p = this.prey;
    if (this.sits) return this.sit(dt);
    switch (this.state) {
      case 'move':
        this.strafeT += dt;
        if (Math.random() < dt * 0.9) sfx.mothwings();
        // Another one sits on the lantern, so this one waits around
        if (this.taken && dist < C.chargeDistance) this.walk(dt, Math.atan2(p.y - this.y, p.x - this.x) + this.strafe * 1.7, C.speed * 0.7);
        else this.chase(dt, C.speed, Math.sin(this.strafeT * 5 + this.strafe) * 0.8);
        if (dist < C.chargeDistance && this.cooldown <= 0 && this.beginWindup(C.windup)) sfx.warn();
        break;
      case 'windup':
        if (this.t > C.windup * 0.4) { this.dir = this.angleToPlayer(); this.faceLeft = p.x < this.x; }
        if (this.t <= 0) { this.struck = false; this.enter('strike', C.chargeTime); sfx.mothwings(); }
        break;
      case 'strike': {
        const wall = this.walk(dt, this.dir, C.chargeSpeed), { player } = this.g;
        if (Math.hypot(p.x - this.x, p.cy - this.cy) < this.radius + 7 - p.slack) {
          if (p === player && !this.taken) { if (!player.dodging) return this.land(); }
          else this.struck = p.hurt(C.damage, this.x, this.y, this.kind);
        }
        if (wall || this.struck || this.t <= 0) this.enter('recover', C.recover);
        break;
      }
      default:
        if (this.t > 0) return;
        if (!this.staggered) this.cooldown = C.cooldown * (0.7 + Math.random() * 0.6);
        this.enter('move', 0);
    }
  }

  private land(): void {
    this.seat = this.g.player.shakes;
    this.biteT = C.bite;
    this.enter('recover', 0);
    this.g.fx.burst('dust', this.x, this.cy, 14);
    this.g.teach(T.hints.moth);
  }

  private sit(dt: number): void {
    const { player } = this.g;
    if (player.shakes !== this.seat) return this.fall();
    this.x = player.x;
    this.y = player.y;
    player.smother(C.dusk);
    if ((this.biteT -= dt) > 0) return;
    this.biteT = C.bite;
    player.hurt(C.damage, this.x - (this.faceLeft ? -4 : 4), this.y, this.kind);
  }

  /** The dodge of the hero has thrown it to the ground. */
  private fall(): void {
    this.seat = -1;
    sfx.mothwings();
    this.g.fx.burst('dust', this.x, this.cy, 20);
    this.kx = this.ky = 0;
    this.enter('stun', C.dazed);
  }

  daze(time: number): void { if (!this.sits) super.daze(time); }
  freeze(time: number): void { if (!this.sits) super.freeze(time); }

  protected get pose(): number { return this.sits ? POSE.strike : this.state === 'strike' ? POSE.windup : super.pose; }

  protected draw(dt: number): void {
    super.draw(dt);
    this.shadow.setVisible(!this.sits);
    if (!this.sits) return;
    const { player } = this.g, beat = 1 + Math.sin(this.g.clock * 7) * 0.06;
    this.sprite.setPosition(player.x, player.y - LANTERN).setDepth(player.y + 0.4).setAngle(0).setScale(this.sprite.scaleX * beat, this.sprite.scaleY);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.sits) this.showEyes(0); else super.drawOverlay(gfx);
  }

  vanish(gone: boolean): void {
    super.vanish(gone);
    this.seat = -1;
  }
}
