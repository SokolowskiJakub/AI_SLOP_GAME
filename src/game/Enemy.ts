import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import { ENEMIES, HP_PER_DEPTH, VISION, type EnemyKind } from '../data/balance';
import { SPELLS } from '../data/spells';
import type { Decal } from '../world/dungeon';
import type { GameScene } from '../scenes/GameScene';
import { flash } from './Fx';

type State = 'move' | 'windup' | 'strike' | 'recover' | 'stun';

/** eyes: kolumny oczu od lewej krawędzi rysunku o szerokości w, wysokość nad stopami i kolor. Świecą też w ciemności. */
interface Look {
  gore: 'bone' | 'violet' | 'ichor';
  decal: Decal['kind'];
  rate: number;
  eyes: { w: number; cols: [number, number]; up: number; h: number; color: number };
}

const LOOK: Record<EnemyKind, Look> = {
  skeleton: { gore: 'bone', decal: 'bone', rate: 7, eyes: { w: 16, cols: [7, 10], up: 11, h: 1, color: 0xff4a3a } },
  cultist: { gore: 'violet', decal: 'scorch', rate: 5, eyes: { w: 16, cols: [7, 10], up: 11, h: 2, color: 0x5fe0c4 } },
  ghoul: { gore: 'ichor', decal: 'ichor', rate: 8, eyes: { w: 22, cols: [15, 18], up: 9, h: 1, color: 0xff4a3a } },
};

export class Enemy {
  hp: number;
  readonly maxHp: number;
  dead = false;
  state: State = 'move';
  readonly radius: number;

  private t = 0;
  private cooldown: number;
  private kx = 0; private ky = 0;
  private dir = 0;
  private faceLeft = false;
  private strafe = Math.random() < 0.5 ? 1 : -1;
  private strafeT = 0;
  private anim = Math.random() * 4;
  private flashT = 0;
  private moving = false;
  private frame = 0;
  private struck = false;
  private barT = 0;
  /** Życie sprzed ostatnich ciosów; pasek dogania je z opóźnieniem i pokazuje siłę ciosu. */
  private barHp = 0;
  private frozenT = 0;
  private burnT = 0; private poisonT = 0; private statusT: number = ART.statusTick;

  readonly sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private alert: Phaser.GameObjects.Image;

  constructor(private g: GameScene, readonly kind: EnemyKind, public x: number, public y: number) {
    this.maxHp = this.hp = this.barHp = ENEMIES[kind].hp * (1 + HP_PER_DEPTH * Math.max(0, g.room.depth - 1));
    this.radius = ENEMIES[kind].radius;
    this.cooldown = 0.5 + Math.random() * 0.8;
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6).setScale(kind === 'ghoul' ? 1.3 : 1, 1);
    this.sprite = g.add.image(x, y, kind, 'f0').setOrigin(0.5, 1);
    this.alert = g.add.image(x, y - 22, 'alert').setDepth(9100).setVisible(false);
  }

  get cy(): number { return this.y - 7; }
  get vulnerable(): boolean { return !this.dead; }
  get attacking(): boolean { return this.state === 'windup' || this.state === 'strike'; }

  private enter(state: State, t: number): void {
    this.state = state;
    this.t = t;
    this.alert.setVisible(state === 'windup');
  }

  get afflicted(): boolean { return this.burnT > 0 || this.poisonT > 0; }
  /** Odsłonięty na cios sztyletów: szykuje atak, jest ogłuszony albo zamrożony. */
  get exposed(): boolean { return this.state === 'windup' || this.state === 'stun' || this.frozenT > 0; }
  get frozen(): boolean { return this.frozenT > 0; }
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
      this.g.fx.number(this.x, this.y - 18, burn + poison, burn ? '#ff9a4a' : '#a6c062');
      this.g.fx.burst(burn ? 'ember' : 'ichor', this.x, this.cy, 4);
      if (this.hp <= 0) return this.die(Math.random() * 6.28);
    }
    this.burnT -= dt;
    this.poisonT -= dt;
  }

  update(dt: number): void {
    this.updateStatus(dt);
    if (this.dead) return;
    if (this.frozenT > 0) {
      this.frozenT -= dt;
      this.moving = false;
      this.barT -= dt;
      this.step(this.kx * dt, this.ky * dt);
      const slow = Math.exp(-dt * 9);
      this.kx *= slow;
      this.ky *= slow;
      this.draw(0);
      this.flashT -= dt;
      if (this.flashT <= 0) this.sprite.setTint(0x7fc4ff);
      return;
    }
    const p = this.g.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const dist = Math.hypot(dx, dy);
    this.t -= dt;
    this.cooldown -= dt;
    this.barT -= dt;
    this.moving = false;
    if (this.state !== 'strike' && this.state !== 'stun' && !(this.state === 'windup' && this.kind === 'ghoul')) this.faceLeft = dx < 0;

    if (p.dead) {
      if (this.state !== 'move') this.enter('move', 0);
    } else if (this.kind === 'skeleton') this.skeleton(dt, dist);
    else if (this.kind === 'cultist') this.cultist(dt, dist);
    else this.ghoul(dt, dist);

    this.step(this.kx * dt, this.ky * dt);
    const decay = Math.exp(-dt * 9);
    this.kx *= decay;
    this.ky *= decay;
    this.draw(dt);
  }

  private angleToPlayer(): number {
    return Math.atan2(this.g.player.cy - this.cy, this.g.player.x - this.x);
  }

  private step(dx: number, dy: number): boolean {
    const half = this.kind === 'ghoul' ? 6 : 4;
    const b = { x: this.x, y: this.y - 3 };
    const hit = this.g.grid.move(b, dx, dy, half, 3);
    this.x = b.x;
    this.y = b.y + 3;
    return hit;
  }

  /** Idzie do gracza; prosto, gdy droga wolna, inaczej po mapie odległości. */
  private chase(dt: number, speed: number): void {
    const p = this.g.player;
    let tx = p.x, ty = p.y - 3;
    if (!this.g.grid.lineClear(this.x, this.y - 3, tx, ty, this.kind === 'ghoul' ? 6 : 5)) {
      const n = this.g.flow.next(this.x, this.y - 3);
      if (n) { tx = n.x; ty = n.y; }
    }
    this.walk(dt, Math.atan2(ty - (this.y - 3), tx - this.x), speed);
  }

  private walk(dt: number, angle: number, speed: number): boolean {
    this.moving = true;
    return this.step(Math.cos(angle) * speed * dt, Math.sin(angle) * speed * dt);
  }

  private beginWindup(t: number): boolean {
    if (!this.g.canAttack()) return false;
    this.dir = this.angleToPlayer();
    this.enter('windup', t);
    return true;
  }

  private skeleton(dt: number, dist: number): void {
    const c = ENEMIES.skeleton, p = this.g.player;
    switch (this.state) {
      case 'move':
        if (dist > c.attackRange - 4) this.chase(dt, c.speed);
        if (dist < c.attackRange && this.cooldown <= 0 && this.beginWindup(c.windup)) sfx.warn();
        break;
      case 'windup':
        // Pierwsza połowa zamachu jeszcze śledzi gracza, druga już nie.
        if (this.t > c.windup * 0.5) this.dir = this.angleToPlayer();
        if (this.t <= 0) {
          this.enter('strike', 0.12);
          this.kx += Math.cos(this.dir) * 120;
          this.ky += Math.sin(this.dir) * 120;
          this.g.fx.slash(this.x, this.cy, this.dir, false, 0.78);
          sfx.swing();
          const a = Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir);
          if (Math.hypot(p.x - this.x, p.cy - this.cy) < c.strikeRange && (Math.abs(a) < c.halfArc || dist < 8)) p.hurt(c.damage, this.x, this.y);
        }
        break;
      case 'strike':
        if (this.t <= 0) this.enter('recover', c.recover);
        break;
      default:
        if (this.t <= 0) { this.cooldown = 0.25; this.enter('move', 0); }
    }
  }

  private cultist(dt: number, dist: number): void {
    const c = ENEMIES.cultist, p = this.g.player;
    switch (this.state) {
      case 'move': {
        const sees = this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 3);
        const to = Math.atan2(p.y - this.y, p.x - this.x);
        this.strafeT -= dt;
        if (this.strafeT <= 0) { this.strafeT = 0.8 + Math.random() * 1.2; if (Math.random() < 0.5) this.strafe *= -1; }
        if (!sees || dist > c.farDistance) this.chase(dt, c.speed);
        else if (dist < c.nearDistance) {
          if (this.walk(dt, to + Math.PI + this.strafe * 0.5, c.speed * 1.15)) this.strafe *= -1;
        } else if (this.walk(dt, to + this.strafe * 1.57, c.speed * 0.6)) this.strafe *= -1;
        if (sees && this.cooldown <= 0 && this.beginWindup(c.windup)) sfx.warn();
        break;
      }
      case 'windup':
        this.dir = this.angleToPlayer();
        if (this.t <= 0) {
          this.g.shoot({
            x: this.x + Math.cos(this.dir) * 9, y: this.cy + Math.sin(this.dir) * 9,
            vx: Math.cos(this.dir) * c.orbSpeed, vy: Math.sin(this.dir) * c.orbSpeed,
            fromPlayer: false, damage: c.damage, pierce: false, knockback: 0,
          });
          sfx.orb();
          this.cooldown = c.cooldown * (0.85 + Math.random() * 0.4);
          this.enter('recover', c.recover);
        }
        break;
      default:
        if (this.t <= 0) this.enter('move', 0);
    }
  }

  private ghoul(dt: number, dist: number): void {
    const c = ENEMIES.ghoul, p = this.g.player;
    switch (this.state) {
      case 'move':
        this.chase(dt, c.speed);
        if (dist < c.chargeDistance && this.cooldown <= 0 && this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 6) && this.beginWindup(c.windup)) sfx.growl();
        break;
      case 'windup':
        if (this.t > c.windup * 0.4) { this.dir = Math.atan2(p.y - this.y, p.x - this.x); this.faceLeft = p.x < this.x; }
        if (this.t <= 0) { this.struck = false; this.enter('strike', c.chargeTime); sfx.heavy(); }
        break;
      case 'strike': {
        let wall = this.walk(dt, this.dir, c.chargeSpeed);
        // Beczki i skrzynki nie zatrzymują szarży, tylko pękają.
        if (wall && this.g.props.smashAt(this.x + Math.cos(this.dir) * 10, this.y - 3 + Math.sin(this.dir) * 8, 5)) wall = false;
        this.g.fx.burst('dust', this.x, this.y, 1);
        if (!this.struck && Math.hypot(p.x - this.x, p.cy - this.cy) < this.radius + 7) this.struck = p.hurt(c.damage, this.x, this.y);
        if (wall) {
          this.enter('stun', c.stun);
          this.kx = -Math.cos(this.dir) * 90;
          this.ky = -Math.sin(this.dir) * 90;
          sfx.slam();
          this.g.shake(0.004, 140);
          this.g.fx.burst('dust', this.x, this.y - 4, 14);
        } else if (this.t <= 0) this.enter('recover', c.recover);
        break;
      }
      default:
        if (this.state === 'stun' && Math.random() < dt * 9) this.g.fx.burst('spark', this.x + Math.random() * 14 - 7, this.y - 17, 1);
        if (this.t <= 0) { this.cooldown = 0.9 + Math.random() * 0.8; this.enter('move', 0); }
    }
  }

  hurt(damage: number, angle: number, knockback: number, heavy: boolean): void {
    if (this.dead) return;
    const crit = this.kind === 'ghoul' && this.state === 'stun';
    const dealt = damage * (crit ? ENEMIES.ghoul.stunnedDamage : 1) * (this.frozenT > 0 ? 1 + SPELLS.frost.brittle : 1);
    this.hp -= dealt;
    this.flashT = 0.09;
    this.barT = 2.5;
    const weight = this.kind === 'ghoul' ? 0.35 : 1;
    this.kx = Math.cos(angle) * knockback * weight;
    this.ky = Math.sin(angle) * knockback * weight;
    this.g.fx.number(this.x, this.y - 20, dealt, crit ? '#ffcf5a' : heavy ? '#ffe9a3' : '#ffffff', crit || heavy);
    this.g.fx.burst(LOOK[this.kind].gore, this.x, this.cy, heavy ? 10 : 6);
    this.g.fx.burst('spark', this.x, this.cy, 3);
    this.g.freeze(heavy ? 0.065 : 0.035);
    if (heavy) this.g.shake(0.003, 90);
    if (crit) sfx.crit(); else sfx.hit();
    if (this.hp <= 0) return this.die(angle);
    // Zwykły cios przerywa kultystę, ciężki także szkielet. Ghula nie zatrzyma nic poza ścianą.
    if (this.kind === 'cultist' || (this.kind === 'skeleton' && (heavy || this.state === 'move'))) {
      this.cooldown = Math.max(this.cooldown, 0.35);
      this.enter('recover', heavy ? 0.5 : 0.18);
    }
  }

  private die(angle: number): void {
    this.dead = true;
    this.g.stats.kills++;
    this.g.onEnemyKilled(this);
    sfx.kill();
    this.g.fx.burst(LOOK[this.kind].gore, this.x, this.cy, 22);
    this.g.freeze(0.06);
    this.g.shake(0.004, 110);
    this.g.leaveDecal({ x: this.x + Math.cos(angle) * 6, y: this.y - 1, kind: LOOK[this.kind].decal, seed: Math.floor(Math.random() * 1e9) });
    this.destroy();
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.alert.destroy();
  }

  private draw(dt: number): void {
    const charging = this.state === 'strike' && this.kind === 'ghoul';
    if (this.moving) this.anim += dt * LOOK[this.kind].rate * (charging ? 2.4 : 1);
    else this.anim += dt * 2;
    const frame = this.frame = this.moving ? 2 + (Math.floor(this.anim) % 4) : Math.floor(this.anim) % 2;
    this.flashT -= dt;
    const pulse = this.state === 'windup' && this.t < 0.16;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : pulse ? 0xff6b5a : null);
    if (this.flashT <= 0 && !pulse && this.afflicted) this.sprite.setTint(this.burnT > 0 ? 0xffb27a : 0xb4ff8c);
    const shake = this.state === 'windup' ? Math.sin(this.t * 70) * 0.8 : 0;
    this.sprite.setPosition(this.x + shake, this.y + 1).setFrame(`f${frame}`).setFlipX(this.faceLeft).setDepth(this.y)
      .setAngle(this.state === 'stun' ? Math.sin(this.t * 14) * 7 : 0);
    this.shadow.setPosition(this.x, this.y);
    this.alert.setPosition(this.x, this.y - 23);
  }

  /** To, co widać mimo ciemności: oczy, zapowiedź ataku na podłodze i pasek życia po trafieniu. */
  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    const away = Math.hypot(this.g.player.x - this.x, this.g.player.y - this.y);
    const glow = this.attacking ? 1 : this.g.player.has('eye') ? 1 : Phaser.Math.Clamp((VISION.eyes * this.g.player.mods.vision - away) / 40, 0, 1);
    if (this.state !== 'stun' && glow > 0) {
      const { w, cols, up, h, color } = LOOK[this.kind].eyes;
      const bob = this.frame === 1 ? 1 : this.frame === 3 || this.frame === 5 ? -1 : 0;
      gfx.fillStyle(color, 0.95 * glow);
      for (const c of cols) gfx.fillRect(this.sprite.x - w / 2 + (this.faceLeft ? w - 1 - c : c), this.y - up + bob, 1, h);
    }
    if (this.state === 'windup' && this.kind !== 'cultist') {
      const c = ENEMIES[this.kind];
      const q = 1 - Math.max(0, this.t) / c.windup;
      gfx.fillStyle(0xff4a3a, 0.12 + q * 0.2);
      if (this.kind === 'skeleton') {
        const s = ENEMIES.skeleton;
        gfx.slice(this.x, this.cy + 2, s.strikeRange, this.dir - s.halfArc, this.dir + s.halfArc, false);
        gfx.fillPath();
      } else {
        const len = ENEMIES.ghoul.chargeSpeed * ENEMIES.ghoul.chargeTime;
        const nx = -Math.sin(this.dir) * 7, ny = Math.cos(this.dir) * 7;
        const ex = this.x + Math.cos(this.dir) * len * q, ey = this.y - 3 + Math.sin(this.dir) * len * q;
        gfx.fillPoints([
          new Phaser.Math.Vector2(this.x + nx, this.y - 3 + ny), new Phaser.Math.Vector2(ex + nx, ey + ny),
          new Phaser.Math.Vector2(ex - nx, ey - ny), new Phaser.Math.Vector2(this.x - nx, this.y - 3 - ny),
        ], true);
      }
    }
    this.drawBar(gfx, away);
  }

  /** Pasek życia: po trafieniu zawsze, a potem dopóki ranny wróg jest w zasięgu wzroku. */
  private drawBar(gfx: Phaser.GameObjects.Graphics, away: number): void {
    if (this.barT <= 0 && (this.hp >= this.maxHp || away > this.g.player.visionRadius * 0.8)) return;
    if (this.barT < 2.2) this.barHp += (Math.max(0, this.hp) - this.barHp) * 0.12;
    const w = Math.round(Phaser.Math.Clamp(8 + this.maxHp * 0.24, 14, 34)), h = 2.5;
    const x = Math.round(this.x - w / 2), y = Math.round(this.y - 23);
    const len = (hp: number) => Phaser.Math.Clamp(Math.round((w * hp * 2) / this.maxHp) / 2, 0.5, w);
    gfx.fillStyle(0x07050b, 0.95).fillRect(x - 1, y - 1, w + 2, h + 2);
    gfx.fillStyle(0x4b5a6b, 1).fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
    gfx.fillStyle(0x1d1826, 1).fillRect(x, y, w, h);
    if (this.barHp > this.hp) gfx.fillStyle(0xffe9a3, 1).fillRect(x, y, len(this.barHp), h);
    gfx.fillStyle(0xc23a3a, 1).fillRect(x, y, len(this.hp), h);
    gfx.fillStyle(0xe8655a, 1).fillRect(x, y, len(this.hp), 0.5);
    gfx.fillStyle(0x7a1f2b, 1).fillRect(x, y + h - 0.5, len(this.hp), 0.5);
    // Kolorowe punkty pod paskiem: ogień, trucizna, lód
    const marks = [this.burnT > 0 && 0xff9a4a, this.poisonT > 0 && 0xa6c062, this.frozenT > 0 && 0x7fc4ff].filter((c) => c !== false);
    marks.forEach((c, i) => gfx.fillStyle(0x07050b, 0.95).fillRect(x - 1 + i * 3.5, y + h + 1, 3, 3).fillStyle(c, 1).fillRect(x - 0.5 + i * 3.5, y + h + 1.5, 2, 2));
  }
}
