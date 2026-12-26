import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import type { EnemyKind } from '../data/balance';
import type { BossId } from '../data/bosses';
import { SPELLS } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';
import type { Decal } from '../world/dungeon';
import { heading } from '../world/grid';
import type { Burst } from './Fx';

export type FoeState = 'intro' | 'move' | 'windup' | 'strike' | 'recover' | 'stun';

export interface FoeBody {
  hp: number;
  radius: number;
  xp: number;
  /** Half width used for wall collisions. */
  half: number;
  /** How hard hits push it back: 1 is a light enemy. */
  weight: number;
  /** Height of the body centre above the feet. */
  tall: number;
  /** Height of the drawing, for marks above the head. */
  top: number;
  gore: Burst;
  decal: Decal['kind'];
}

/** The part shared by regular enemies and bosses: health, movement with collisions, fire, poison, ice and hits. */
export abstract class Foe {
  hp: number;
  readonly maxHp: number;
  readonly radius: number;
  dead = false;
  state: FoeState = 'move';

  protected t = 0;
  protected cooldown = 0;
  protected kx = 0; protected ky = 0;
  protected dir = 0;
  protected faceLeft = false;
  protected flashT = 0;
  protected moving = false;
  protected barT = 0;
  protected frozenT = 0;
  protected burnT = 0; protected poisonT = 0;
  private statusT: number = ART.statusTick;

  readonly sprite: Phaser.GameObjects.Image;
  protected shadow: Phaser.GameObjects.Image;
  /** Glowing eyes, drawn above the darkness. */
  protected eyes: Phaser.GameObjects.Image;

  constructor(protected g: GameScene, readonly kind: EnemyKind | BossId, public x: number, public y: number, readonly body: FoeBody) {
    this.maxHp = this.hp = body.hp;
    this.radius = body.radius;
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.sprite = g.add.image(x, y, kind, 'f0').setOrigin(0.5, 1).setScale(scaleOf(kind));
    this.eyes = g.add.image(x, y, `${kind}-eyes`, 'f0').setOrigin(0.5, 1).setDepth(9008).setAlpha(0);
  }

  get cy(): number { return this.y - this.body.tall; }
  get vulnerable(): boolean { return !this.dead; }
  get attacking(): boolean { return this.state === 'windup' || this.state === 'strike'; }
  get afflicted(): boolean { return this.burnT > 0 || this.poisonT > 0; }
  /** Open to a dagger strike: winding up, stunned or frozen. */
  get exposed(): boolean { return this.state === 'windup' || this.state === 'stun' || this.frozenT > 0; }
  get frozen(): boolean { return this.frozenT > 0; }
  /** Damage multiplier while the enemy is exposed; above 1 it counts as a critical hit. */
  protected get weakness(): number { return 1; }

  protected enter(state: FoeState, t: number): void {
    this.state = state;
    this.t = t;
  }

  freeze(time: number): void {
    if (this.dead) return;
    this.frozenT = time;
    if (this.attacking) this.enter('recover', 0.2);
  }
  ignite(): void { this.burnT = ART.emberTime; }
  poison(): void { this.poisonT = ART.bileTime; }

  /** Fire and poison: every half second, without interrupting movement. */
  private updateStatus(dt: number): void {
    if (!this.afflicted) { this.statusT = ART.statusTick; return; }
    this.statusT -= dt;
    if (this.statusT <= 0) {
      this.statusT += ART.statusTick;
      const burn = this.burnT > 0 ? ART.emberDamage : 0, poison = this.poisonT > 0 ? ART.bileDamage : 0;
      this.drain(burn + poison, burn ? '#ff9a4a' : '#a6c062', burn ? 'ember' : 'ichor');
      if (this.dead) return;
    }
    this.burnT -= dt;
    this.poisonT -= dt;
  }

  /** Damage without a blow: it neither pushes nor interrupts. */
  drain(amount: number, color: string, gore: Burst): void {
    this.hp -= amount;
    this.barT = 2.5;
    this.g.fx.number(this.x, this.y - this.body.top, amount, color);
    this.g.fx.burst(gore, this.x, this.cy, 4);
    if (this.hp <= 0) this.die(Math.random() * 6.28);
  }

  update(dt: number): void {
    this.updateStatus(dt);
    if (this.dead) return;
    const frozen = this.frozenT > 0;
    this.barT -= dt;
    this.moving = false;
    if (frozen) this.frozenT -= dt;
    else {
      const p = this.g.player;
      this.t -= dt;
      this.cooldown -= dt;
      if (p.dead) {
        if (this.state !== 'move') this.enter('move', 0);
      } else this.think(dt, Math.hypot(p.x - this.x, p.y - this.y));
    }
    this.step(this.kx * dt, this.ky * dt);
    const decay = Math.exp(-dt * 9);
    this.kx *= decay;
    this.ky *= decay;
    this.flashT -= dt;
    this.draw(frozen ? 0 : dt);
    if (frozen && this.flashT <= 0) this.sprite.setTint(0x7fc4ff);
  }

  /** Decisions and attacks; dist is the distance to the hero. */
  protected abstract think(dt: number, dist: number): void;
  protected abstract draw(dt: number): void;
  /** Everything visible despite the darkness: eyes, attack warnings and bars. */
  abstract drawOverlay(gfx: Phaser.GameObjects.Graphics): void;
  /** Reaction to a hit that did not kill. */
  protected flinch(_heavy: boolean): void {}

  protected angleToPlayer(): number {
    return Math.atan2(this.g.player.cy - this.cy, this.g.player.x - this.x);
  }

  /** Moves with collisions. Also used when others push: a narrower box would press wide enemies into rocks. */
  step(dx: number, dy: number): boolean {
    const b = { x: this.x, y: this.y - 3 };
    const hit = this.g.grid.move(b, dx, dy, this.body.half, 3);
    this.x = b.x;
    this.y = b.y + 3;
    return hit;
  }

  /** Walks towards the player; straight when the way is clear, otherwise along the distance map. sway: turns away from that way, in radians. */
  protected chase(dt: number, speed: number, sway = 0): void {
    const p = this.g.player;
    this.walk(dt, heading(this.g.grid, this.g.flow, this.x, this.y - 3, p.x, p.y - 3, Math.max(5, this.body.half)) + sway, speed);
  }

  protected walk(dt: number, angle: number, speed: number): boolean {
    this.moving = true;
    return this.step(Math.cos(angle) * speed * dt, Math.sin(angle) * speed * dt);
  }

  /** sly: slips past a shield. */
  hurt(damage: number, angle: number, knockback: number, heavy: boolean, _sly = false): void {
    if (this.dead || !this.vulnerable) return;
    const crit = this.weakness > 1;
    const dealt = damage * this.weakness * (this.frozenT > 0 ? 1 + SPELLS.frost.brittle : 1);
    this.hp -= dealt;
    this.flashT = 0.09;
    this.barT = 2.5;
    this.kx = Math.cos(angle) * knockback * this.body.weight;
    this.ky = Math.sin(angle) * knockback * this.body.weight;
    this.g.fx.number(this.x, this.y - this.body.top - 2, dealt, crit ? '#ffcf5a' : heavy ? '#ffe9a3' : '#ffffff', crit || heavy);
    this.g.fx.burst(this.body.gore, this.x, this.cy, heavy ? 10 : 6);
    this.g.fx.burst('spark', this.x, this.cy, 3);
    this.g.freeze(heavy ? 0.065 : 0.035);
    if (heavy) this.g.shake(0.003, 90);
    if (crit) sfx.crit(); else sfx.hit();
    if (this.hp <= 0) return this.die(angle);
    this.flinch(heavy);
  }

  protected die(angle: number): void {
    this.dead = true;
    this.g.stats.kills++;
    this.g.onEnemyKilled(this);
    sfx.kill();
    this.g.fx.burst(this.body.gore, this.x, this.cy, 22);
    this.g.freeze(0.06);
    this.g.shake(0.004, 110);
    this.g.leaveDecal({ x: this.x + Math.cos(angle) * 6, y: this.y - 1, kind: this.body.decal, seed: Math.floor(Math.random() * 1e9) });
    this.destroy();
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.eyes.destroy();
  }

  /** Puts the eyes exactly over the drawing. */
  protected showEyes(alpha: number): void {
    const s = this.sprite;
    this.eyes.setPosition(s.x, s.y).setFrame(s.frame.name).setFlipX(s.flipX).setScale(s.scaleX, s.scaleY).setAngle(s.angle).setAlpha(alpha);
  }

  /** Swing warning: a slice of a circle, q grows from 0 to 1. */
  protected cone(gfx: Phaser.GameObjects.Graphics, range: number, halfArc: number, q: number): void {
    gfx.fillStyle(0xff4a3a, 0.12 + q * 0.2);
    gfx.slice(this.x, this.cy + 2, range, this.dir - halfArc, this.dir + halfArc, false);
    gfx.fillPath();
  }

  /** Charge warning: a strip on the floor that grows longer. */
  protected lane(gfx: Phaser.GameObjects.Graphics, length: number, half: number, q: number): void {
    const nx = -Math.sin(this.dir) * half, ny = Math.cos(this.dir) * half, y = this.y - 3;
    const ex = this.x + Math.cos(this.dir) * length * q, ey = y + Math.sin(this.dir) * length * q;
    gfx.fillStyle(0xff4a3a, 0.12 + q * 0.2);
    gfx.fillPoints([
      new Phaser.Math.Vector2(this.x + nx, y + ny), new Phaser.Math.Vector2(ex + nx, ey + ny),
      new Phaser.Math.Vector2(ex - nx, ey - ny), new Phaser.Math.Vector2(this.x - nx, y - ny),
    ], true);
  }
}
