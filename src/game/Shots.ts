import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import { ENEMIES } from '../data/balance';
import { CLERIC } from '../data/bargains';
import type { Culprit } from '../data/culprits';
import { BOMB } from '../data/props';
import { FORM } from '../data/transformations';
import { scaleOf } from '../art/images';
import type { GameScene } from '../scenes/GameScene';
import type { Foe } from './Foe';
import type { Lighting } from './Lighting';
import type { Quiver } from './ownArms';

export interface Shot {
  x: number; y: number; vx: number; vy: number;
  fromPlayer: boolean; damage: number; pierce: boolean; knockback: number;
  /** Who shot it, if not the hero. */
  by?: Culprit;
  /** Texture; by default the player's arrow or a cultist's orb. */
  look?: 'bolt' | 'slash' | 'web-ball' | 'page' | 'eye-bolt' | 'shot-bolt' | 'shot-surge' | 'shot-fireball' | 'shot-spirit' | 'pistol-ball' | 'cannon-ball';
  /** Staggers and breaks a guard; by default only piercing shots do. */
  heavy?: boolean;
  /** How fast it turns towards its target, in radians per second. */
  homing?: number;
  /** Whom it turns to; without it, whoever is the closest. */
  target?: Foe;
  /** Passes through walls and pillars. */
  ghost?: boolean;
  /** Flight time in seconds. */
  life?: number;
  ignites?: boolean;
  explode?: { damage: number; radius: number; knockback: number };
  /** How close it must fly to hit; by default a few pixels. */
  radius?: number;
  /** Ricochet: how many more times it bounces off walls and enemies. */
  bounces?: number;
  /** Blast Tips: hits as usual and also hurts everyone around, the hero included. */
  bursts?: boolean;
  /** Titan Gauntlet on the crossbow: takes everyone it hits along. */
  drag?: typeof ART.gauntletDrag;
  /** Small Cannon: a bomb that explodes where it hits; the size of the explosion compared with that of a bomb. */
  shell?: number;
  /** Quiver: the arrow stays where it ends its flight and waits to be called. */
  sticks?: boolean;
  /** The ball of the Pistol. */
  poisons?: boolean;
}

const WEB_FRAMES = 3;
/** How hard the explosion of the Small Cannon throws. */
const CANNON_PUSH = 240;

/** Arrows and crossbow bolts, unlike glowing magic shots. */
const isSolid = (s: Shot): boolean => s.fromPlayer && (!s.look || s.look === 'bolt');
/** Shots drawn from the side, so they turn with the direction of the flight. */
const isPointed = (s: Shot): boolean => isSolid(s) || s.look === 'web-ball' || s.look === 'pistol-ball' || s.look === 'slash' || s.look === 'eye-bolt';

interface Projectile extends Shot {
  dead: boolean;
  life: number;
  hits: Set<Foe>;
  /** Whom it drags, and how much further. */
  dragged: Map<Foe, number>;
  image: Phaser.GameObjects.Image;
}

/** Everything that flies in a room: shots of the hero and of enemies, how they turn, bounce, drag and explode. */
export class Shots {
  list: Projectile[] = [];

  constructor(private g: GameScene) {}

  add(s: Shot): void {
    const key = s.look ?? (s.fromPlayer ? 'arrow' : 'orb'), image = this.g.add.image(s.x, s.y, key).setScale(scaleOf(key)).setDepth(9004);
    if (isPointed(s)) image.setRotation(Math.atan2(s.vy, s.vx));
    // A wave is as wide as what it hits
    if (s.look === 'slash') image.setFrame('f0').setScale(s.radius! / 22).setTint(0xbfe8ff).setAlpha(0.9);
    this.list.push({ ...s, dead: false, life: s.life ?? 4, hits: new Set(), dragged: new Map(), image });
  }

  update(time: number): void {
    const { g } = this;
    for (const p of this.list) {
      if (p.dead) continue;
      const dt = p.fromPlayer ? time : time * (g.player.slowT > 0 ? ART.hourglassSlow : 1) * (g.player.has('serenity') ? CLERIC.serenity : 1);
      p.life -= dt;
      if (p.homing) this.steer(p, p.homing * dt);
      const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 4));
      for (let i = 0; i < steps && !p.dead; i++) {
        p.x += (p.vx * dt) / steps;
        p.y += (p.vy * dt) / steps;
        if ((!p.ghost && g.grid.stopsShot(p.x, p.y + 5)) || p.life <= 0) {
          const back = p.life > 0 && p.bounces ? this.mirrored(p, dt / steps) : null;
          if (!p.ghost && g.props.smashAt(p.x, p.y + 5, 2, p.fromPlayer && g.player.has('pickaxe')) && p.pierce) continue;
          if (p.bursts) this.burst(p);
          if (back) { this.bounce(p, back); p.hits.clear(); continue; }
          p.dead = true;
          g.fx.burst(p.fromPlayer ? 'dust' : p.look === 'web-ball' ? 'bone' : p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 6);
          if (isSolid(p) && !p.sticks) sfx.thud();
        } else if (p.fromPlayer) {
          this.dragAlong(p, (p.vx * dt) / steps, (p.vy * dt) / steps);
          this.hitEnemies(p);
        }
        else if (Math.hypot(g.player.x - p.x, g.player.cy - p.y) < 10 && g.player.mirrors()) this.reflect(p);
        else if (!g.player.dead && Math.hypot(g.player.x - p.x, g.player.cy - p.y) < 8 - g.player.slack / 2 && g.player.hurt(p.damage, p.x, p.y, p.by!)) {
          p.dead = true;
          // A web holds the hero instead of pushing them away, and opens under their feet
          if (p.look === 'web-ball') { g.player.tangle(ENEMIES.weaver.web.stuck); p.x = g.player.x; p.y = g.player.y - 8; }
          g.fx.burst(p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 10);
        }
      }
      if (p.dead && p.explode) this.explode(p.x, p.y, p.explode);
      if (p.dead && p.shell) this.shellBlast(p);
      if (p.dead && p.sticks) (g.player.arm as Quiver).stick(p);
      p.image.setPosition(p.x, p.y);
      if (isPointed(p)) p.image.setRotation(Math.atan2(p.vy, p.vx));
      if (p.look === 'web-ball') {
        p.image.setFrame(`f${Math.floor(Math.max(0, p.life) * 14) % WEB_FRAMES}`);
        if (p.dead) g.hazards.web(p.x, p.y + 6);
      } else if (p.look === 'page') p.image.setRotation(g.clock * 9 + p.vx).setScale(scaleOf('page') * (0.75 + 0.25 * Math.abs(Math.sin(g.clock * 7 + p.vy))), scaleOf('page'));
      else if (p.look === 'slash') p.image.setFrame(`f${Math.floor(g.clock * 16) % 2}`).setAlpha(Math.min(0.9, p.life * 4));
      else if (p.look === 'cannon-ball') {
        p.image.setAngle(p.image.angle + (p.vx < 0 ? -500 : 500) * dt);
        if (Math.random() < dt * 40) g.fx.burst('ember', p.x, p.y, 1);
      } else if (p.look === 'pistol-ball') {
        if (Math.random() < dt * 40) g.fx.burst('ichor', p.x, p.y, 1);
      } else if (!isSolid(p)) {
        p.image.setScale(scaleOf(p.image.texture.key) * (1 + Math.sin(g.clock * 18) * 0.12));
        if (Math.random() < dt * 20) g.fx.burst(p.look === 'shot-fireball' ? 'ember' : p.look ? 'soul' : 'violet', p.x, p.y, 1);
      }
    }
    for (const p of this.list) if (p.dead) p.image.destroy();
    this.list = this.list.filter((p) => !p.dead);
  }

  /** The direction of a shot after it hits a wall; it steps back out of the wall first. */
  private mirrored(p: Projectile, dt: number): { vx: number; vy: number } {
    p.x -= p.vx * dt;
    p.y -= p.vy * dt;
    const side = this.g.grid.stopsShot(p.x + p.vx * dt, p.y + 5), end = this.g.grid.stopsShot(p.x, p.y + p.vy * dt + 5), corner = side === end;
    return { vx: side || corner ? -p.vx : p.vx, vy: end || corner ? -p.vy : p.vy };
  }

  private bounce(p: Projectile, to: { vx: number; vy: number }): void {
    p.vx = to.vx;
    p.vy = to.vy;
    p.bounces!--;
    p.life += FORM.bounceLife;
    sfx.thud();
    this.g.fx.burst('spark', p.x, p.y, 8);
  }

  /** Ricochet: from an enemy the shot flies to the next one in sight, or anywhere back. */
  private bounceOff(p: Projectile, e: Foe): void {
    const next = this.g.enemiesNear(p.x, p.y, FORM.bounceRange).find((q) => !p.hits.has(q) && q.vulnerable && this.g.grid.lineClear(p.x, p.y + 5, q.x, q.cy + 5, 2, true));
    const a = next ? Math.atan2(next.cy - p.y, next.x - p.x) : Math.atan2(-p.vy, -p.vx) + Math.random() * 1.6 - 0.8, speed = Math.hypot(p.vx, p.vy);
    this.bounce(p, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
    p.hits.clear();
    p.hits.add(e);
  }

  /** Blast Tips: a small explosion that does not tell friends from enemies. It opens cracked walls. */
  burst(p: Pick<Shot, 'x' | 'y' | 'damage'>, struck?: Foe): void {
    const { tipRadius: radius, tipDamage, tipHurt } = FORM, me = this.g.player;
    sfx.blast('hero');
    this.g.fx.blast(p.x, p.y, radius);
    this.g.props.blast(p.x, p.y, radius);
    for (const e of this.g.enemiesNear(p.x, p.y, radius)) if (e !== struck && e.vulnerable) me.strike(e, p.damage * tipDamage, Math.atan2(e.cy - p.y, e.x - p.x), 90, false, true);
    if (!me.forgiven && Math.hypot(me.x - p.x, me.cy - p.y) < radius - 2) me.hurt(tipHurt, p.x, p.y, 'tips');
    this.g.breach(p.x, p.y);
  }

  /** Small Cannon: a bomb that does not wait. It opens cracked walls, but is too small for iron chests. */
  private shellBlast({ x, y, damage, shell }: Projectile): void {
    const me = this.g.player, belt = me.has('belt'), radius = BOMB.radius * shell!;
    sfx.explosion('hero');
    this.g.fx.blast(x, y, radius);
    this.g.fx.burst('ember', x, y, 14);
    this.g.shake('thud');
    if (shell! >= 1) this.g.leaveDecal({ x, y, kind: 'scorch', seed: Math.floor(Math.random() * 1e6) });
    for (const e of this.g.enemiesNear(x, y, radius)) if (e.vulnerable) me.strike(e, damage * (belt ? ART.beltBlast : 1), Math.atan2(e.cy - y, e.x - x), CANNON_PUSH, true);
    if (!belt && !me.forgiven && Math.hypot(me.x - x, me.cy - y) < radius - me.slack) me.hurt(BOMB.playerDamage, x, y, 'bomb');
    this.g.props.blast(x, y, radius);
    this.g.shop?.scare();
    this.g.breach(x, y);
  }

  /** Mirror Shield: the shot turns around and works for the hero. */
  private reflect(p: Projectile): void {
    this.turnShot(p, { vx: -p.vx * 1.4, vy: -p.vy * 1.4, damage: ART.mirrorDamage, homing: 0 });
    sfx.parry();
  }

  /** Riposte: a shot that was cut flies back to whoever fired it, or to the nearest enemy. */
  private riposte(p: Projectile): void {
    const far = (e: Foe) => Math.hypot(e.x - p.x, e.cy - p.y) + (e.kind === p.by ? 0 : 1000), foe = this.g.enemies.filter((e) => e.vulnerable).sort((a, b) => far(a) - far(b))[0];
    const a = foe ? Math.atan2(foe.cy - p.y, foe.x - p.x) : this.g.player.aim, { riposteSpeed: speed, riposteDamage, riposteTurn } = FORM;
    this.turnShot(p, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, damage: riposteDamage * this.g.player.might, homing: riposteTurn, target: foe });
    sfx.riposte();
  }

  private turnShot(p: Projectile, to: Pick<Shot, 'vx' | 'vy' | 'damage' | 'homing' | 'target'>): void {
    Object.assign(p, to, { fromPlayer: true, knockback: 90, life: 2, look: p.look ?? 'shot-bolt' });
    p.image.setTint(0xbfe8ff);
    this.g.fx.burst('spark', p.x, p.y, 12);
    this.g.freeze(0.04);
  }

  private hitEnemies(p: Projectile): void {
    for (const e of this.g.enemies) {
      if (!e.vulnerable || p.hits.has(e) || Math.hypot(e.x - p.x, e.cy - p.y) > e.radius + (p.radius ?? (p.look ? 5 : 3))) continue;
      p.hits.add(e);
      if (p.poisons) {
        e.poison();
        sfx.poison();
        this.g.fx.flare('poison-mark', e.x, e.y - e.body.top - 4, 0.6, { from: 0.6 });
      }
      if (!p.explode && !p.shell) this.g.player.strike(e, p.damage, Math.atan2(p.vy, p.vx), p.knockback, p.heavy ?? p.pierce, p.ignites ?? p.heavy ?? p.pierce);
      if (p.bursts) this.burst(p, e);
      // Bosses are too heavy, and one bolt of a fan is enough
      if (p.drag && p.pierce && !e.dead && e !== this.g.boss && !this.list.some((q) => q.dragged.has(e))) p.dragged.set(e, p.drag.range * e.body.weight);
      if (p.pierce) continue;
      if (p.bounces && !p.shell) this.bounceOff(p, e); else p.dead = true;
      return;
    }
  }

  /** Whoever a heavy bolt has hit flies with it, until the way ends or a wall stops them. A pit stops them too, but does not hurt. */
  private dragAlong(p: Projectile, dx: number, dy: number): void {
    const length = Math.hypot(dx, dy);
    for (const [e, left] of p.dragged) {
      const { x, y } = e;
      if (!e.dead) e.step(dx, dy);
      const stuck = !e.dead && Math.hypot(e.x - x, e.y - y) < length / 2;
      if (stuck && this.g.grid.boxHits(e.x + dx, e.y - 3 + dy, e.body.half, 3, true)) e.hitWall(p.damage * p.drag!.crash, Math.atan2(dy, dx), p.drag!.stun);
      if (stuck || e.dead || left <= length) p.dragged.delete(e); else p.dragged.set(e, left - length);
    }
  }

  /** Every shot of the enemies falls to dust. */
  silence(): void {
    for (const p of this.list) {
      if (p.fromPlayer || p.dead) continue;
      p.dead = true;
      this.g.fx.burst(p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 8);
    }
  }

  clear(): void {
    this.list.forEach((p) => p.image.destroy());
    this.list = [];
  }

  /** Arrows are only wood; everything else glows. */
  light(L: Lighting): void {
    for (const p of this.list) if (!isSolid(p)) L.add(p.x, p.y, p.look === 'shot-fireball' ? 'torch' : 'small', 0.9);
  }

  /** Destroys enemy shots inside a swing or near a blade. riposte: sends them back instead. */
  parry(inside: (x: number, y: number) => boolean, riposte = false): void {
    for (const p of this.list) {
      if (p.fromPlayer || p.dead || !inside(p.x, p.y)) continue;
      if (riposte) { this.riposte(p); continue; }
      p.dead = true;
      sfx.parry();
      this.g.fx.burst(p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 8);
      this.g.fx.burst('spark', p.x, p.y, 5);
      this.g.freeze(0.03);
    }
  }

  parryAt(x: number, y: number, radius: number): void {
    this.parry((px, py) => Math.hypot(px - x, py - y) < radius);
  }

  /** Turns a shot towards the nearest enemy by at most the given angle. */
  private steer(p: Projectile, maxTurn: number): void {
    const target = p.target && !p.target.dead ? p.target : this.g.enemiesNear(p.x, p.y, p.ghost ? 400 : 110).find((e) => !p.hits.has(e));
    if (!target) return;
    const speed = Math.hypot(p.vx, p.vy), now = Math.atan2(p.vy, p.vx);
    const turn = Phaser.Math.Angle.Wrap(Math.atan2(target.cy - p.y, target.x - p.x) - now);
    const a = now + Phaser.Math.Clamp(turn, -maxTurn, maxTurn);
    p.vx = Math.cos(a) * speed;
    p.vy = Math.sin(a) * speed;
  }

  /** Spell explosion: hurts, ignites and opens cracked walls. */
  private explode(x: number, y: number, blast: NonNullable<Shot['explode']>): void {
    sfx.explosion('spells');
    this.g.fx.blast(x, y, blast.radius);
    this.g.shake('thud');
    this.g.props.blast(x, y, blast.radius);
    for (const e of this.g.enemiesNear(x, y, blast.radius)) {
      e.ignite();
      this.g.player.strike(e, blast.damage, Math.atan2(e.cy - y, e.x - x), blast.knockback, true);
    }
    this.g.breach(x, y);
  }
}
