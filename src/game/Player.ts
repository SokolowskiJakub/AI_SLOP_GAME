import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { BOW, PLAYER, SWORD } from '../data/balance';
import { flash } from './Fx';
import type { GameScene } from '../scenes/GameScene';

export type WeaponId = 'sword' | 'bow';

export interface PlayerInput {
  mx: number; my: number;
  aimX: number; aimY: number;
  attackPressed: boolean; attackHeld: boolean;
  dodgePressed: boolean;
}

/** Pozycja (x, y) to punkt przy stopach; środek ciała leży 7 pikseli wyżej. */
export class Player {
  x = 240;
  y = 132;
  hp = PLAYER.maxHp;
  weapons: WeaponId[] = ['sword'];
  weapon: WeaponId = 'sword';
  aim = 0;
  charge = 0;
  charging = false;
  dodgeCooldown = 0;
  dead = false;
  /** Mnożniki z przedmiotów i ulepszeń; 1 = wartość bazowa. */
  readonly mods = { bowSpeed: 1 };

  private vx = 0; private vy = 0;
  private kx = 0; private ky = 0;
  private dodgeT = 0; private dodgeX = 0; private dodgeY = 0; private dodgeBuffer = 0;
  private invulnerable = 0;
  private attackCooldown = 0;
  private attackBuffer = 0;
  private combo = 0; private comboTimer = 0;
  private swingT = 0; private swingSide = 1; private swingHits = new Set<object>();
  private swing: (typeof SWORD.combo)[number] = SWORD.combo[0];
  private anim = 0; private ghostT = 0; private flashT = 0; private stepT = 0;

  readonly sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private held: Phaser.GameObjects.Image;
  private nocked: Phaser.GameObjects.Image;

  constructor(private g: GameScene) {
    this.shadow = g.add.image(0, 0, 'shadow').setDepth(6);
    this.sprite = g.add.image(0, 0, 'hero', 'f0').setOrigin(0.5, 1);
    this.held = g.add.image(0, 0, 'sword');
    this.nocked = g.add.image(0, 0, 'arrow').setVisible(false);
  }

  get cy(): number { return this.y - 7; }
  /** Gotowość kolejnej strzały: 0 tuż po strzale, 1 gdy można znów napinać. */
  get bowReady(): number { return this.weapon === 'bow' ? Math.min(1, 1 - (this.attackCooldown * this.mods.bowSpeed) / BOW.cooldown) : 1; }
  get dodging(): boolean { return this.dodgeT > 0; }

  give(weapon: WeaponId): void {
    if (!this.weapons.includes(weapon)) this.weapons.push(weapon);
    this.select(weapon);
  }

  select(weapon: WeaponId): void {
    if (!this.weapons.includes(weapon) || this.weapon === weapon) return;
    this.weapon = weapon;
    this.charging = false;
    this.charge = 0;
    this.swingT = 0;
  }

  update(dt: number, input: PlayerInput): void {
    this.invulnerable -= dt;
    this.dodgeCooldown -= dt;
    this.attackCooldown -= dt;
    this.attackBuffer = input.attackPressed ? 0.16 : this.attackBuffer - dt;
    this.dodgeBuffer = input.dodgePressed ? 0.15 : this.dodgeBuffer - dt;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    if (this.swingT <= 0) this.aim = Math.atan2(input.aimY - this.cy, input.aimX - this.x);

    if (this.dodgeBuffer > 0 && this.dodgeCooldown <= 0 && this.dodgeT <= 0) this.startDodge(input);

    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      this.step(this.dodgeX * PLAYER.dodgeSpeed * dt, this.dodgeY * PLAYER.dodgeSpeed * dt);
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghostT = 0.035; this.g.fx.ghost(this.sprite); }
      if (this.dodgeT <= 0) { this.vx = this.dodgeX * PLAYER.speed; this.vy = this.dodgeY * PLAYER.speed; }
    } else {
      const len = Math.hypot(input.mx, input.my) || 1;
      let speed = PLAYER.speed;
      if (this.charging) speed *= BOW.slowWhileCharging;
      if (this.swingT > 0) speed *= 0.6;
      const k = Math.min(1, dt * 18);
      this.vx += ((input.mx / len) * speed - this.vx) * k;
      this.vy += ((input.my / len) * speed - this.vy) * k;
      this.step((this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      if (this.weapon === 'sword') this.updateSword(input);
      else this.updateBow(dt, input);
    }
    const decay = Math.exp(-dt * 11);
    this.kx *= decay;
    this.ky *= decay;
    if (this.swingT > 0) { this.swingT -= dt; this.sweep(); }
    this.draw(dt);
  }

  private body = { x: 0, y: 0 };
  private feet(): { x: number; y: number } {
    this.body.x = this.x;
    this.body.y = this.y - 3;
    return this.body;
  }

  private step(dx: number, dy: number): void {
    const b = this.feet();
    this.g.grid.move(b, dx, dy, 4, 3);
    this.x = b.x;
    this.y = b.y + 3;
  }

  private startDodge(input: PlayerInput): void {
    let dx = input.mx, dy = input.my;
    if (!dx && !dy) { dx = Math.cos(this.aim); dy = Math.sin(this.aim); }
    const len = Math.hypot(dx, dy);
    this.dodgeX = dx / len;
    this.dodgeY = dy / len;
    this.dodgeT = PLAYER.dodgeTime;
    this.dodgeCooldown = PLAYER.dodgeTime + PLAYER.dodgeCooldown;
    this.dodgeBuffer = 0;
    this.swingT = 0;
    this.charging = false;
    this.charge = 0;
    this.kx = this.ky = 0;
    this.ghostT = 0;
    sfx.dodge();
    this.g.fx.burst('dust', this.x, this.y - 1, 6);
  }

  private updateSword(input: PlayerInput): void {
    if (this.attackCooldown > 0 || !(input.attackHeld || this.attackBuffer > 0)) return;
    this.swing = SWORD.combo[this.combo];
    this.combo = (this.combo + 1) % SWORD.combo.length;
    this.comboTimer = this.swing.cooldown + SWORD.comboReset;
    this.attackCooldown = this.swing.cooldown;
    this.attackBuffer = 0;
    this.swingT = SWORD.activeTime;
    this.swingSide = -this.swingSide;
    this.swingHits.clear();
    this.kx += Math.cos(this.aim) * this.swing.lunge;
    this.ky += Math.sin(this.aim) * this.swing.lunge;
    this.g.fx.slash(this.x + Math.cos(this.aim) * 2, this.cy + Math.sin(this.aim) * 2, this.aim, this.swingSide < 0, this.swing.heavy ? 1.12 : 0.95);
    if (this.swing.heavy) sfx.heavy(); else sfx.swing();
  }

  private inSwing(x: number, y: number, radius: number): boolean {
    const dx = x - this.x, dy = y - this.cy;
    const d = Math.hypot(dx, dy);
    if (d > SWORD.range + (this.swing.heavy ? 5 : 0) + radius) return false;
    return d < 11 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.aim)) < SWORD.halfArc + radius / d;
  }

  private sweep(): void {
    for (const e of this.g.enemies) {
      if (this.swingHits.has(e) || !e.vulnerable || !this.inSwing(e.x, e.cy, e.radius)) continue;
      this.swingHits.add(e);
      e.hurt(this.swing.damage, Math.atan2(e.cy - this.cy, e.x - this.x), this.swing.knockback, this.swing.heavy);
    }
    for (const p of this.g.projectiles) {
      if (p.fromPlayer || p.dead || !this.inSwing(p.x, p.y, 5)) continue;
      p.dead = true;
      sfx.parry();
      this.g.fx.burst('violet', p.x, p.y, 8);
      this.g.fx.burst('spark', p.x, p.y, 5);
      this.g.freeze(0.03);
    }
  }

  private updateBow(dt: number, input: PlayerInput): void {
    if (!this.charging) {
      if (this.attackCooldown <= 0 && (input.attackHeld || this.attackBuffer > 0)) {
        this.charging = true;
        this.charge = 0;
        this.attackBuffer = 0;
      } else return;
    }
    if (input.attackHeld) {
      const before = this.charge;
      this.charge = Math.min(1, this.charge + (dt * this.mods.bowSpeed) / BOW.chargeTime);
      if (this.charge === 1 && before < 1) {
        sfx.charged();
        this.g.fx.burst('spark', this.x + Math.cos(this.aim) * 12, this.cy + Math.sin(this.aim) * 12, 5);
      }
      return;
    }
    const q = this.charge, cos = Math.cos(this.aim), sin = Math.sin(this.aim);
    const speed = BOW.minSpeed + (BOW.maxSpeed - BOW.minSpeed) * q;
    this.g.shoot({
      x: this.x + cos * 7, y: this.cy + sin * 7, vx: cos * speed, vy: sin * speed, fromPlayer: true,
      damage: BOW.minDamage + (BOW.maxDamage - BOW.minDamage) * q, pierce: q >= 1, knockback: 60 + q * 130,
    });
    this.kx -= cos * 40 * q;
    this.ky -= sin * 40 * q;
    this.charging = false;
    this.charge = 0;
    this.attackCooldown = BOW.cooldown / this.mods.bowSpeed;
    sfx.bow();
  }

  /** Zwraca false, gdy cios nie wszedł (unik lub chwilowa nietykalność). */
  hurt(damage: number, fromX: number, fromY: number): boolean {
    if (this.dead || this.dodgeT > 0 || this.invulnerable > 0 || this.g.finished) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.g.stats.damage += damage;
    this.invulnerable = PLAYER.hurtInvulnerable;
    this.flashT = 0.12;
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    this.kx = Math.cos(a) * 210;
    this.ky = Math.sin(a) * 210;
    this.charging = false;
    this.charge = 0;
    sfx.hurt();
    this.g.fx.burst('blood', this.x, this.cy, 14);
    this.g.freeze(0.08);
    this.g.shake(0.007, 170);
    this.g.events.emit('player-hurt');
    if (this.hp === 0) this.die();
    return true;
  }

  private die(): void {
    this.dead = true;
    this.held.setVisible(false);
    this.nocked.setVisible(false);
    flash(this.sprite, null);
    this.sprite.setAlpha(1);
    this.g.tweens.add({ targets: this.sprite, angle: this.sprite.flipX ? -90 : 90, y: this.y - 3, duration: 380, ease: 'Bounce.easeOut' });
    this.g.fx.burst('blood', this.x, this.cy, 30);
    this.g.onPlayerDead();
  }

  placeAt(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.vx = this.vy = this.kx = this.ky = 0;
    this.dodgeT = 0;
    this.swingT = 0;
    this.draw(0);
  }

  draw(dt: number): void {
    const moving = Math.hypot(this.vx, this.vy) > 18;
    this.anim += dt * (moving ? 9 : 2.2);
    const frame = moving ? 2 + (Math.floor(this.anim) % 4) : Math.floor(this.anim) % 2;
    const left = Math.cos(this.aim) < 0;
    this.flashT -= dt;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : null);
    const blink = this.invulnerable > 0 && this.dodgeT <= 0 && Math.floor(this.invulnerable * 16) % 2 === 0;
    this.sprite.setPosition(this.x, this.y + 1).setFrame(`f${frame}`).setFlipX(left).setDepth(this.y).setAlpha(blink ? 0.35 : 1);
    this.shadow.setPosition(this.x, this.y);
    if (moving && dt > 0) {
      this.stepT -= dt;
      if (this.stepT <= 0) { this.stepT = 0.3; this.g.fx.burst('dust', this.x, this.y, 1); }
    }

    const show = this.dodgeT <= 0;
    const behind = Math.sin(this.aim) < -0.35;
    this.held.setVisible(show).setTexture(this.weapon).setDepth(this.y + (behind ? -0.5 : 0.5));
    if (this.weapon === 'sword') {
      const since = 1 - Math.max(0, this.swingT) / SWORD.activeTime;
      const rest = this.aim + this.swingSide * 1.25;
      const angle = this.swingT > 0 ? this.aim - this.swingSide * 1.25 + this.swingSide * 2.5 * since : rest;
      this.held.setOrigin(0.18, 0.5).setPosition(this.x + Math.cos(angle) * 6, this.cy + 2 + Math.sin(angle) * 5).setRotation(angle).setFlipY(this.swingSide < 0);
      this.nocked.setVisible(false);
    } else {
      const jitter = this.charge >= 1 ? Math.random() * 0.8 - 0.4 : 0;
      this.held.setOrigin(0.5).setFlipY(false).setPosition(this.x + Math.cos(this.aim) * 9 + jitter, this.cy + 2 + Math.sin(this.aim) * 8).setRotation(this.aim);
      const back = 9 - this.charge * 5;
      this.nocked.setVisible(show && this.charging).setPosition(this.x + Math.cos(this.aim) * back, this.cy + 2 + Math.sin(this.aim) * back)
        .setRotation(this.aim).setDepth(this.held.depth + 0.1);
      flash(this.nocked, this.charge >= 1 ? 0xffe9a3 : null);
    }
  }
}
