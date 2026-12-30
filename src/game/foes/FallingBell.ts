import Phaser from 'phaser';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { flash } from '../Fx';
import type { Lighting } from '../Lighting';
import { Flyer } from './Flyer';

const C = ENEMIES.fallingbell;
/** Its own drawings, and how high above the floor it hangs. */
const POSE = { hangs: 0, trembles: 1, falls: 2, landed: 3, struck: 4 }, HIGH = 118;

/** Follows the hero high above their head and falls on them. On the ground a blow makes it ring, and the sound stuns everybody else around. */
export class FallingBell extends Flyer {
  /** How high it is, from 0 on the floor to 1. */
  private up = 1;
  /** The hero under it: the number of dodges they had made when it caught them. */
  private grip: number | null = null;
  private rang = false;

  private get above(): boolean { return this.up > 0.12; }
  get vulnerable(): boolean { return super.vulnerable && !this.above; }
  get solid(): boolean { return !this.above; }

  protected act(dt: number, dist: number): void {
    const p = this.prey;
    if (this.state === 'strike') this.up = Math.max(0, this.t / C.fall);
    // Stunned it lies where it is
    else if (this.state === 'stun') this.up = 0;
    else if (this.state !== 'recover') this.up = Math.min(1, this.up + dt / C.rise);
    switch (this.state) {
      case 'windup':
        if (this.t > C.lock) this.chase(dt, C.speed);
        if (this.t <= 0) { this.enter('strike', C.fall); sfx.bellfall(); }
        break;
      case 'strike':
        if (this.t <= 0) this.land();
        break;
      case 'recover':
        if (this.grip !== null) this.hold();
        if (this.t <= 0) this.leave();
        break;
      case 'stun':
        if (this.t <= 0) this.leave();
        break;
      default:
        if (dist > 3) this.chase(dt, Math.min(C.speed, dist / dt));
        if (this.up >= 1 && dist < C.under * 1.5 && this.cooldown <= 0 && Math.hypot(p.x - this.x, p.y - this.y) < C.under * 1.5 && this.beginWindup(C.windup)) sfx.warn();
    }
  }

  private leave(): void {
    this.grip = null;
    this.cooldown = C.cooldown * (0.8 + Math.random() * 0.4);
    this.enter('move', 0);
  }

  private land(): void {
    const p = this.prey, { player, props, fx } = this.g;
    this.up = 0;
    this.rang = false;
    this.enter('recover', C.recover);
    this.g.shake('thud');
    fx.burst('dust', this.x, this.y, 20);
    props.smashAt(this.x, this.y - 3, 10);
    if (Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) > C.under - p.slack || !p.hurt(C.damage, this.x, this.y - 1, this.kind) || p !== player) return;
    this.grip = player.shakes;
    this.t = C.recover + C.trap;
  }

  /** Whoever is caught stays under it, until a dodge, a blow or a while sets them free. */
  private hold(): void {
    const p = this.g.player;
    if (p.dead || p.shakes !== this.grip || this.t < C.recover) { this.grip = null; return; }
    p.tow(this.x - p.x, this.y - 1 - p.y);
    p.hold(0.1);
  }

  hurt(damage: number, angle: number, knockback: number, heavy: boolean, sly = false, critical = false): void {
    const down = this.vulnerable, first = down && !this.rang && !this.frozen;
    super.hurt(damage, angle, knockback, heavy, sly, critical);
    if (first && !this.dead) this.ring();
  }

  /** A blow sets the hero free and rings the bell. */
  private ring(): void {
    this.rang = true;
    this.grip = null;
    sfx.bellgong();
    this.g.fx.nova(this.x, this.cy, C.gong.radius, 0xe8c06a);
    for (const e of this.g.enemiesNear(this.x, this.cy, C.gong.radius)) if (e !== this) e.daze(C.gong.stun, 0);
    this.enter('stun', C.recover);
  }

  /** Ice is heavy: it brings the bell down. */
  freeze(time: number): void {
    if (this.above) { this.up = 0; this.rang = false; this.g.fx.burst('dust', this.x, this.y, 14); sfx.bellfall(); this.enter('recover', C.recover); }
    super.freeze(time);
  }

  /** Nothing makes it ring twice, so nothing holds it down for long. */
  daze(time: number, boss?: number): void { if (!this.above) super.daze(Math.min(time, C.recover), boss); }

  protected die(angle: number): void {
    this.g.fx.burst('spark', this.x, this.cy, 16);
    super.die(angle);
  }

  protected get pose(): number {
    return this.state === 'windup' ? POSE.trembles : this.state === 'strike' ? POSE.falls : this.state === 'stun' ? POSE.struck : this.state === 'recover' ? POSE.landed : POSE.hangs;
  }
  protected get lift(): number { return this.up * HIGH; }

  protected draw(dt: number): void {
    this.anim += dt;
    const { up, state } = this, swing = Math.sin(this.anim * (state === 'stun' ? 17 : state === 'windup' ? 26 : 2.2)) * (state === 'stun' ? Math.max(0, this.t / C.recover) * 11 : state === 'windup' ? 3 : 4 * up);
    flash(this.sprite, this.flashT > 0 ? 0xffffff : null);
    if (this.flashT <= 0 && this.afflicted) this.sprite.setTint(this.pallor);
    // High up it is out of sight; it comes into view when it is about to fall
    const seen = state === 'windup' ? 1 - this.t / C.windup : state === 'move' ? (1 - up) ** 0.5 : 1, y = this.y + 1 - (state === 'windup' ? HIGH - 34 * seen : this.lift);
    this.sprite.setTexture(this.kind, `f${this.pose}`).setPosition(this.x, y).setFlipX(this.faceLeft).setDepth(this.above ? 9003 : this.y + (this.grip === null ? 0 : 2)).setAngle(swing).setAlpha(seen);
    this.shadow.setPosition(this.x, this.y).setScale(1.6 - 0.45 * up + (state === 'windup' ? 0.45 * seen : 0), 1.25).setAlpha(1);
    this.showAlert(this.x + 16, this.y - 6);
  }

  light(L: Lighting): void { if (this.state === 'windup' || this.frozen) L.add(this.x, this.y - 4, 'small', 0.7); }

  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void {
    gfx.fillStyle(0xff4a3a, 0.12 + q * 0.2).fillEllipse(this.x, this.y - 1, C.under * 2 * (0.4 + 0.6 * q), C.under * 1.7 * (0.4 + 0.6 * q));
    gfx.lineStyle(1, 0xff4a3a, 0.7).strokeEllipse(this.x, this.y - 1, C.under * 2, C.under * 1.7);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    super.drawOverlay(gfx);
    if (this.state === 'move' && this.up >= 1) this.eyes.setAlpha(0);
  }

  protected healthBar(gfx: Phaser.GameObjects.Graphics, always = false): void { if (!this.above) super.healthBar(gfx, always); }
}
