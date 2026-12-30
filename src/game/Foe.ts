import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import { ENEMIES, STAGGER, type EnemyKind } from '../data/balance';
import { CLERIC } from '../data/bargains';
import type { BossId } from '../data/bosses';
import type { Culprit } from '../data/culprits';
import { CURSE } from '../data/curses';
import { SPELLS } from '../data/spells';
import { FORM } from '../data/transformations';
import type { GameScene } from '../scenes/GameScene';
import type { Decal } from '../world/dungeon';
import { heading } from '../world/grid';
import type { Burst } from './Fx';
import type { Lighting } from './Lighting';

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

/** Whoever the enemies are after: the hero, or a straw man that they take for the hero. */
export interface Prey {
  x: number;
  y: number;
  readonly cy: number;
  /** By how many pixels closer than usual a blow has to come. */
  readonly slack: number;
  hurt(damage: number, fromX: number, fromY: number, by: Culprit): boolean;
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
  /** Cold without ice: slower for a while. */
  private numbT = 0;
  /** Sleeps until somebody touches it or takes what it guards. */
  asleep = false;
  /** Health from before the latest hits; the bar catches up with a delay and shows how hard the hit was. */
  barHp: number;
  /** Nothing has hit it yet. */
  fresh = true;
  /** Stood up again after death, so it will not do that twice. */
  risen = false;
  /** A smith has worked on it: its next blow is harder. */
  forged = false;
  protected burnT = 0; protected poisonT = 0; protected bleedT = 0; protected openT = 0;
  private statusT: number = ART.statusTick;
  /** Seconds left in which nothing throws it off balance: while it staggers and for a while after. */
  protected firm = 0;

  readonly sprite: Phaser.GameObjects.Image;
  protected shadow: Phaser.GameObjects.Image;
  /** Glowing eyes, drawn above the darkness. */
  protected eyes: Phaser.GameObjects.Image;

  /** texture: for those who look like somebody else. */
  constructor(protected g: GameScene, readonly kind: EnemyKind | BossId | 'shade', public x: number, public y: number, readonly body: FoeBody, texture: string = kind) {
    this.maxHp = body.hp * (g.player.cursed('thick') ? CURSE.thickHp : 1);
    this.hp = this.barHp = this.maxHp * (g.player.has('holywater') ? CLERIC.waterHp : 1);
    this.radius = body.radius;
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.sprite = g.add.image(x, y, texture, 'f0').setOrigin(0.5, 1).setScale(scaleOf(texture));
    const eyes = `${texture}-eyes`, seen = g.textures.exists(eyes);
    this.eyes = g.add.image(x, y, seen ? eyes : 'px', seen ? 'f0' : undefined).setOrigin(0.5, 1).setDepth(9008).setAlpha(0);
  }

  get cy(): number { return this.y - this.body.tall; }
  protected get prey(): Prey { return this.g.conjured.decoy ?? this.g.pacts.prey; }
  get vulnerable(): boolean { return !this.dead; }
  get attacking(): boolean { return this.state === 'windup' || this.state === 'strike'; }
  get afflicted(): boolean { return this.burnT > 0 || this.poisonT > 0 || this.bleedT > 0; }
  /** The colour it takes on because of them. */
  protected get pallor(): number { return this.burnT > 0 ? 0xffb27a : this.poisonT > 0 ? 0xb4ff8c : 0xff9a92; }
  /** How many different things are wrong with it: fire, poison, blood and ice. */
  get states(): number { return [this.burnT, this.poisonT, this.bleedT, this.frozenT].filter((t) => t > 0).length; }
  /** Open to a dagger strike: asleep, winding up, stunned, frozen or caught off guard. */
  get exposed(): boolean { return this.asleep || this.state === 'windup' || this.state === 'stun' || this.frozenT > 0 || this.openT > 0; }
  get frozen(): boolean { return this.frozenT > 0; }
  /** How fast time goes for it because of its own state. */
  get haste(): number { return this.numbT > 0 ? FORM.inkSlow : 1; }
  /** Off balance after a heavy blow. */
  protected get reeling(): boolean { return this.firm > STAGGER.grace; }
  /** Damage multiplier while the enemy is exposed; above 1 it counts as a critical hit. */
  protected get weakness(): number { return 1; }

  /** Others cannot walk into it. */
  get solid(): boolean { return true; }
  /** Whether it protects this one from blows. */
  covers(_other: Foe): boolean { return false; }
  /** Stands in the light of a Lamplighter. */
  get covered(): boolean { return this.g.enemies.some((e) => e !== this && !e.dead && e.covers(this)); }

  protected enter(state: FoeState, t: number): void {
    this.state = state;
    this.t = t;
  }

  freeze(time: number): void {
    if (this.dead) return;
    if (this.asleep) this.g.wakeSleepers();
    this.frozenT = Math.max(this.frozenT, time);
    if (this.attacking) this.enter('recover', 0.2);
  }
  /** Stunned by something that is not a blow, for example by the sound of a bell. boss: the time for a boss, if it can be interrupted at all. */
  daze(time: number, _boss?: number): void { if (!this.dead && !this.asleep) this.enter('stun', time); }
  numb(time: number): void { this.numbT = Math.max(this.numbT, time); }
  ignite(): void { this.burnT = ART.emberTime; }
  poison(): void { this.poisonT = ART.bileTime; }
  bleed(): void { this.bleedT = ART.bleedTime; }
  /** Hot air or molten metal; only whoever is made of metal cares about the heat. */
  heat(): void {}
  /** Does not touch the floor. */
  get afloat(): boolean { return false; }
  /** Molten metal does it no harm. */
  get fireproof(): boolean { return false; }
  /** Off guard for a moment, open to a dagger. */
  expose(time: number): void { this.openT = Math.max(this.openT, time); }

  /** Fire, poison and bleeding: every half second, without interrupting movement. */
  private updateStatus(dt: number): void {
    if (!this.afflicted) { this.statusT = ART.statusTick; return; }
    this.statusT -= dt;
    if (this.statusT <= 0) {
      this.statusT += ART.statusTick;
      const burn = this.burnT > 0 ? ART.emberDamage : 0, poison = this.poisonT > 0 ? ART.bileDamage : 0;
      const blood = this.bleedT > 0 ? ART.bleedDamage * (this.moving ? ART.bleedMoving : 1) : 0;
      this.drain(burn + poison + blood, burn ? '#ff9a4a' : poison ? '#a6c062' : '#ff6a5a', burn ? 'ember' : poison ? 'ichor' : 'blood');
      if (this.dead) return;
    }
    if (this.g.player.has('witchfire')) return;
    this.burnT -= dt;
    this.poisonT -= dt;
    this.bleedT -= dt;
  }

  /** Damage without a blow: it neither pushes nor interrupts. */
  drain(amount: number, color: string, gore: Burst): void {
    if (this.asleep) this.g.wakeSleepers();
    this.hp -= amount;
    this.barT = 2.5;
    this.g.fx.number(this.x, this.y - this.body.top, amount, color);
    this.g.fx.burst(gore, this.x, this.cy, 4);
    if (this.hp <= 0) this.die(Math.random() * 6.28);
  }

  /** Executioner's Hood: whoever has little health left dies at once, no matter what has hurt it. */
  private get doomed(): boolean { return this.g.player.has('hood') && this.vulnerable && (this as Foe) !== this.g.boss && this.hp < this.maxHp * (this.g.player.weapon === 'axe' ? ART.axeHood : ART.hoodShare); }

  update(dt: number): void {
    this.updateStatus(dt);
    if (this.doomed) { sfx.crit(); this.drain(this.hp, '#ff6a5a', 'blood'); this.g.player.executed(); }
    if (this.dead) return;
    const frozen = this.frozenT > 0;
    this.barT -= dt;
    this.openT -= dt;
    this.numbT -= dt / this.haste;
    this.moving = false;
    if (frozen) this.frozenT -= dt;
    else {
      const p = this.prey;
      this.t -= dt;
      this.cooldown -= dt;
      this.firm -= dt;
      if (this.asleep) { /* nothing disturbs it */ }
      else if (this.g.player.dead || (this.g.pacts.veiled && this.state !== 'intro')) {
        if (this.state !== 'move') this.enter('move', 0);
      } else this.think(dt, Math.hypot(p.x - this.x, p.y - this.y));
      // Its own blow may have been its last: Soul Shield and thorns strike back
      if (this.dead) return;
    }
    this.step(this.kx * dt, this.ky * dt);
    const decay = Math.exp(-dt * 9);
    this.kx *= decay;
    this.ky *= decay;
    this.flashT -= dt;
    this.draw(frozen ? 0 : dt);
    if ((frozen || this.numbT > 0) && this.flashT <= 0) this.sprite.setTint(frozen ? 0x7fc4ff : 0xb5dcff);
  }

  /** Decisions and attacks; dist is the distance to the hero. */
  protected abstract think(dt: number, dist: number): void;
  protected abstract draw(dt: number): void;
  /** Everything visible despite the darkness: eyes, attack warnings and bars. */
  abstract drawOverlay(gfx: Phaser.GameObjects.Graphics): void;
  /** A heavy blow: throws it off balance for the given time, unless the last one did that a moment ago. A flash of amber shows that it stood firm. */
  protected reels(time: number): boolean {
    if (this.firm > 0) {
      if (!this.reeling) this.g.fx.nova(this.x, this.cy, this.radius + 9, 0xe8a93c);
      return false;
    }
    this.firm = time + STAGGER.grace;
    return true;
  }

  /** Reaction to a hit that did not kill. */
  protected flinch(_heavy: boolean): void {}

  protected angleToPlayer(): number {
    return Math.atan2(this.prey.cy - this.cy, this.prey.x - this.x);
  }

  /** Turns towards the hero, but no faster than this many radians per second. */
  protected turnTo(dt: number, speed: number): void {
    this.dir += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir), -speed * dt, speed * dt);
  }

  /** Moves with collisions. Also used when others push: a narrower box would press wide enemies into rocks. */
  step(dx: number, dy: number): boolean {
    const b = { x: this.x, y: this.y - 3 };
    const hit = this.g.grid.move(b, dx, dy, this.body.half, 3);
    this.x = b.x;
    this.y = b.y + 3;
    return hit;
  }

  /** Appears somewhere else, as close as its body fits. */
  moveTo(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.kx = this.ky = 0;
    this.step(0, 0);
  }

  /** Walks towards the player; straight when the way is clear, otherwise along the distance map. sway: turns away from that way, in radians. */
  protected chase(dt: number, speed: number, sway = 0): void {
    const p = this.prey;
    this.walk(dt, heading(this.g.grid, this.g.flow, this.x, this.y - 3, p.x, p.y - 3, Math.max(5, this.body.half)) + sway, speed);
  }

  protected walk(dt: number, angle: number, speed: number): boolean {
    if (this.shuns(angle)) return false;
    this.moving = true;
    return this.step(Math.cos(angle) * speed * dt, Math.sin(angle) * speed * dt);
  }

  /** Nobody steps into bright metal of their own will. A charge does not stop for it, and whoever is already in it runs on. */
  private shuns(angle: number): boolean {
    const { foundry } = this.g, ahead = this.body.half + 3;
    return this.state !== 'strike' && !this.afloat && !this.fireproof && !foundry.scalds(this.x, this.y - 2) && foundry.scalds(this.x + Math.cos(angle) * ahead, this.y - 2 + Math.sin(angle) * ahead);
  }

  /** sly: slips past a shield; critical: a lucky blow, already counted in the damage. */
  hurt(damage: number, angle: number, knockback: number, heavy: boolean, _sly = false, critical = false): void {
    if (this.dead || !this.vulnerable) return;
    if (this.asleep) this.g.wakeSleepers();
    const weak = this.weakness > 1, covered = this.covered;
    const dealt = damage * this.weakness * (this.frozenT > 0 ? 1 + SPELLS.frost.brittle : 1) * (covered ? ENEMIES.lamplighter.light.share : 1);
    this.hp -= dealt;
    this.flashT = 0.09;
    this.barT = 2.5;
    this.kx = Math.cos(angle) * knockback * this.body.weight;
    this.ky = Math.sin(angle) * knockback * this.body.weight;
    this.g.fx.number(this.x, this.y - this.body.top - 2, dealt, covered ? '#c9a36a' : critical ? '#ffe03a' : weak ? '#ffcf5a' : heavy ? '#ffe9a3' : '#ffffff', covered ? 'plain' : critical ? 'critical' : weak || heavy ? 'big' : 'plain');
    if (critical) this.g.fx.play('crit-star', this.x, this.cy, 2, 0.17, { angle: Math.random() * 6.28 });
    if (covered) this.g.fx.burst('ember', this.x, this.cy, 8);
    this.g.fx.burst(this.body.gore, this.x, this.cy, heavy ? 10 : 6);
    this.g.fx.burst('spark', this.x, this.cy, 3);
    this.g.freeze(heavy ? 0.065 : 0.035);
    if (critical) sfx.critical(); else if (weak) sfx.crit(); else sfx.hit();
    this.g.conjured.shared(this, dealt);
    if (this.dead) return;
    if (this.hp <= 0) return this.die(angle);
    this.flinch(heavy);
  }

  /** Thrown into a wall: it hurts and stuns. Whoever stands firm after an earlier blow is only hurt. */
  hitWall(damage: number, angle: number, time: number): void {
    sfx.slam('hero');
    this.g.fx.burst('dust', this.x + Math.cos(angle) * this.body.half, this.cy + Math.sin(angle) * this.body.half, 14);
    this.hurt(damage, angle, 0, false, true);
    if (this.dead || (this.firm > 0 && !this.reeling)) return;
    const stun = Math.max(time, this.state === 'stun' ? this.t : 0);
    this.firm = stun + STAGGER.grace;
    this.enter('stun', stun);
  }

  /** Falls dead at once, wherever it hides. */
  crumble(): void { if (!this.dead) this.die(Math.random() * 6.28); }

  protected die(angle: number): void {
    this.dead = true;
    this.g.stats.kills++;
    this.g.onEnemyKilled(this);
    sfx.kill();
    this.g.fx.burst(this.body.gore, this.x, this.cy, 22);
    this.g.freeze(0.06);
    this.g.leaveDecal({ x: this.x + Math.cos(angle) * 6, y: this.y - 1, kind: this.body.decal, seed: Math.floor(Math.random() * 1e9) });
    this.destroy();
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.eyes.destroy();
  }

  /** Whether the player can tell where it is: it stands in the light, its eyes glow in the dark or its bar shows after a hit. */
  get noticed(): boolean {
    const { player } = this.g;
    return this.barT > 0 || this.eyes.alpha > 0.1 || Math.hypot(this.x - player.x, this.cy - player.cy) < player.visionRadius;
  }

  /** Pushed by something that is not a blow. */
  shove(dx: number, dy: number): void { if (!this.dead && !this.asleep) this.step(dx * this.body.weight, dy * this.body.weight); }

  /** An enemy in the dark gives itself away only when it winds up or is trapped in ice. */
  light(L: Lighting): void { if (this.state === 'windup' || this.frozen) L.add(this.x, this.cy, 'small', 0.6); }

  /** Puts the eyes exactly over the drawing. */
  showEyes(alpha: number): void {
    const s = this.sprite;
    this.eyes.setPosition(s.x, s.y).setFrame(s.frame.name).setFlipX(s.flipX).setScale(s.scaleX, s.scaleY).setAngle(s.angle).setAlpha(alpha);
  }

  /** Health bar: always after a hit, then for as long as the wounded enemy is within sight. always: also when it is healthy. */
  protected healthBar(gfx: Phaser.GameObjects.Graphics, always = false): void {
    const away = Math.hypot(this.g.player.x - this.x, this.g.player.y - this.y);
    if (this.g.dying) return;
    if (!always && this.barT <= 0 && (this.hp >= this.maxHp || away > this.g.player.visionRadius * 0.8)) return;
    if (this.barT < 2.2) this.barHp += (Math.max(0, this.hp) - this.barHp) * 0.12;
    const w = Math.round(Phaser.Math.Clamp(8 + this.maxHp * 0.24, 14, 34)), h = 2.5;
    const x = Math.round(this.x - w / 2), y = Math.round(this.y - this.body.top - 4);
    const len = (hp: number) => Phaser.Math.Clamp(Math.round((w * hp * 2) / this.maxHp) / 2, 0.5, w);
    gfx.fillStyle(0x07050b, 0.95).fillRect(x - 1, y - 1, w + 2, h + 2);
    gfx.fillStyle(0x4b5a6b, 1).fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
    gfx.fillStyle(0x1d1826, 1).fillRect(x, y, w, h);
    if (this.barHp > this.hp) gfx.fillStyle(0xffe9a3, 1).fillRect(x, y, len(this.barHp), h);
    gfx.fillStyle(0xc23a3a, 1).fillRect(x, y, len(this.hp), h);
    gfx.fillStyle(0xe8655a, 1).fillRect(x, y, len(this.hp), 0.5);
    gfx.fillStyle(0x7a1f2b, 1).fillRect(x, y + h - 0.5, len(this.hp), 0.5);
    // Coloured dots under the bar: fire, poison, blood, ice, off guard
    const marks = [this.burnT > 0 && 0xff9a4a, this.poisonT > 0 && 0xa6c062, this.bleedT > 0 && 0xe0344a, this.frozenT > 0 && 0x7fc4ff, this.openT > 0 && 0xdcb8ff].filter((c) => c !== false);
    marks.forEach((c, i) => gfx.fillStyle(0x07050b, 0.95).fillRect(x - 1 + i * 3.5, y + h + 1, 3, 3).fillStyle(c, 1).fillRect(x - 0.5 + i * 3.5, y + h + 1.5, 2, 2));
  }

  /** Swing warning: a slice of a circle, q grows from 0 to 1. */
  protected cone(gfx: Phaser.GameObjects.Graphics, range: number, halfArc: number, q: number): void {
    gfx.fillStyle(0xff4a3a, 0.12 + q * 0.2);
    gfx.slice(this.x, this.cy + 2, range, this.dir - halfArc, this.dir + halfArc, false);
    gfx.fillPath();
  }

  /** Wave warning: a circle on the floor that grows up to the given size. */
  protected wave(gfx: Phaser.GameObjects.Graphics, size: number, q: number): void {
    gfx.fillStyle(0xff4a3a, 0.05 + q * 0.07).fillCircle(this.x, this.y - 3, size * q).lineStyle(1, 0xff4a3a, 0.45).strokeCircle(this.x, this.y - 3, size * q);
  }

  /** Warning before orbs: a ray along the path of each of them, from and to these distances. */
  protected rays(gfx: Phaser.GameObjects.Graphics, angles: number[], from: number, to: number, q: number, y = this.cy): void {
    gfx.lineStyle(1.5, 0xff4a3a, 0.3 + q * 0.4);
    for (const a of angles) gfx.lineBetween(this.x + Math.cos(a) * from, y + Math.sin(a) * from, this.x + Math.cos(a) * (from + (to - from) * q), y + Math.sin(a) * (from + (to - from) * q));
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
