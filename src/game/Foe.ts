import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import type { EnemyKind } from '../data/balance';
import type { BossId } from '../data/bosses';
import { SPELLS } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';
import type { Decal } from '../world/dungeon';
import { heading } from '../world/grid';

export type FoeState = 'intro' | 'move' | 'windup' | 'strike' | 'recover' | 'stun';

export interface FoeBody {
  hp: number;
  radius: number;
  xp: number;
  /** Półszerokość przy kolizjach ze ścianami. */
  half: number;
  /** Jak mocno odrzucają go ciosy: 1 to lekki wróg. */
  weight: number;
  /** Wysokość środka ciała nad stopami. */
  tall: number;
  gore: 'bone' | 'violet' | 'ichor';
  decal: Decal['kind'];
}

/** Wspólna część zwykłych wrogów i bossów: życie, ruch z kolizją, ogień, trucizna, lód i trafienia. */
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

  constructor(protected g: GameScene, readonly kind: EnemyKind | BossId, public x: number, public y: number, readonly body: FoeBody) {
    this.maxHp = this.hp = body.hp;
    this.radius = body.radius;
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.sprite = g.add.image(x, y, kind).setOrigin(0.5, 1);
  }

  get cy(): number { return this.y - this.body.tall; }
  get vulnerable(): boolean { return !this.dead; }
  get attacking(): boolean { return this.state === 'windup' || this.state === 'strike'; }
  get afflicted(): boolean { return this.burnT > 0 || this.poisonT > 0; }
  /** Odsłonięty na cios sztyletów: szykuje atak, jest ogłuszony albo zamrożony. */
  get exposed(): boolean { return this.state === 'windup' || this.state === 'stun' || this.frozenT > 0; }
  get frozen(): boolean { return this.frozenT > 0; }
  /** Mnożnik obrażeń, gdy wróg się odsłonił; powyżej 1 to trafienie krytyczne. */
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

  /** Ogień i trucizna: co pół sekundy, bez przerywania ruchu wroga. */
  private updateStatus(dt: number): void {
    if (!this.afflicted) { this.statusT = ART.statusTick; return; }
    this.statusT -= dt;
    if (this.statusT <= 0) {
      this.statusT += ART.statusTick;
      const burn = this.burnT > 0 ? ART.emberDamage : 0, poison = this.poisonT > 0 ? ART.bileDamage : 0;
      this.hp -= burn + poison;
      this.barT = 2.5;
      this.g.fx.number(this.x, this.cy - 11, burn + poison, burn ? '#ff9a4a' : '#a6c062');
      this.g.fx.burst(burn ? 'ember' : 'ichor', this.x, this.cy, 4);
      if (this.hp <= 0) return this.die(Math.random() * 6.28);
    }
    this.burnT -= dt;
    this.poisonT -= dt;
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

  /** Decyzje i ataki; dist to odległość od bohatera. */
  protected abstract think(dt: number, dist: number): void;
  protected abstract draw(dt: number): void;
  /** To, co widać mimo ciemności: oczy, zapowiedzi ataków i paski. */
  abstract drawOverlay(gfx: Phaser.GameObjects.Graphics): void;
  /** Reakcja na trafienie, które nie zabiło. */
  protected flinch(_heavy: boolean): void {}

  protected angleToPlayer(): number {
    return Math.atan2(this.g.player.cy - this.cy, this.g.player.x - this.x);
  }

  /** Przesuwa z kolizją. Także przy rozpychaniu przez innych: węższe pudełko wciskałoby szerokich wrogów w skały. */
  step(dx: number, dy: number): boolean {
    const b = { x: this.x, y: this.y - 3 };
    const hit = this.g.grid.move(b, dx, dy, this.body.half, 3);
    this.x = b.x;
    this.y = b.y + 3;
    return hit;
  }

  /** Idzie do gracza; prosto, gdy droga wolna, inaczej po mapie odległości. */
  protected chase(dt: number, speed: number): void {
    const p = this.g.player;
    this.walk(dt, heading(this.g.grid, this.g.flow, this.x, this.y - 3, p.x, p.y - 3, Math.max(5, this.body.half)), speed);
  }

  protected walk(dt: number, angle: number, speed: number): boolean {
    this.moving = true;
    return this.step(Math.cos(angle) * speed * dt, Math.sin(angle) * speed * dt);
  }

  hurt(damage: number, angle: number, knockback: number, heavy: boolean): void {
    if (this.dead || !this.vulnerable) return;
    const crit = this.weakness > 1;
    const dealt = damage * this.weakness * (this.frozenT > 0 ? 1 + SPELLS.frost.brittle : 1);
    this.hp -= dealt;
    this.flashT = 0.09;
    this.barT = 2.5;
    this.kx = Math.cos(angle) * knockback * this.body.weight;
    this.ky = Math.sin(angle) * knockback * this.body.weight;
    this.g.fx.number(this.x, this.cy - 13, dealt, crit ? '#ffcf5a' : heavy ? '#ffe9a3' : '#ffffff', crit || heavy);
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
  }

  /** Zapowiedź zamachu: wycinek koła, q rośnie od 0 do 1. */
  protected cone(gfx: Phaser.GameObjects.Graphics, range: number, halfArc: number, q: number): void {
    gfx.fillStyle(0xff4a3a, 0.12 + q * 0.2);
    gfx.slice(this.x, this.cy + 2, range, this.dir - halfArc, this.dir + halfArc, false);
    gfx.fillPath();
  }

  /** Zapowiedź szarży: wydłużający się pas na podłodze. */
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
