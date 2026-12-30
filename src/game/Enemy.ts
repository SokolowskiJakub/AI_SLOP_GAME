import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { beatOf, FOE_POSE as POSE, STEPS, walkFrame, walksUpright } from '../art/poses';
import { sfx } from '../core/sfx';
import { ENEMIES, HP_PER_DEPTH, STAGGER, VISION, type EnemyKind } from '../data/balance';
import { HP_PER_FLOOR } from '../data/floors';
import type { GameScene } from '../scenes/GameScene';
import { flash } from './Fx';
import { Foe, type FoeBody, type FoeState } from './Foe';
import { BILE } from './Hazards';

interface Look extends Pick<FoeBody, 'gore' | 'decal' | 'half' | 'weight' | 'top'> {
  /** Steps per second, 0 for a statue that neither hops nor breathes, and width of the shadow. */
  rate: number;
  shadow: number;
  /** Height of the body centre above the feet, if it is not where a hero has it. */
  tall?: number;
  /** How high it floats above the floor. */
  float?: number;
}

const LOOK: Record<EnemyKind, Look> = {
  skeleton: { gore: 'bone', decal: 'bone', half: 4, weight: 1, top: 21, rate: 8.7, shadow: 1 },
  cultist: { gore: 'violet', decal: 'scorch', half: 4, weight: 1, top: 21, rate: 7.6, shadow: 1 },
  ghoul: { gore: 'ichor', decal: 'ichor', half: 6, weight: 0.35, top: 18, rate: 8, shadow: 1.5 },
  spitter: { gore: 'ichor', decal: 'ichor', half: 6, weight: 0.45, top: 23, rate: 6.7, shadow: 1.35 },
  knight: { gore: 'stone', decal: 'bone', half: 5, weight: 0.4, top: 23, rate: 9.4, shadow: 1.2 },
  skitter: { gore: 'ichor', decal: 'ichor', half: 4, weight: 1.4, top: 13, rate: 14, shadow: 1.1 },
  host: { gore: 'bone', decal: 'ichor', half: 5, weight: 0.5, top: 23, rate: 6.7, shadow: 1.1 },
  weaver: { gore: 'ichor', decal: 'ichor', half: 7, weight: 0.45, top: 25, rate: 8, shadow: 2.1 },
  drowner: { gore: 'water', decal: 'blood', half: 5, weight: 0.6, top: 23, rate: 2.5, shadow: 1.2 },
  toller: { gore: 'blood', decal: 'blood', half: 4, weight: 1, top: 22, rate: 8.5, shadow: 1 },
  prism: { gore: 'crystal', decal: 'scorch', half: 5, weight: 0.8, top: 25, rate: 3, shadow: 0.9, float: 3 },
  mimic: { gore: 'wood', decal: 'blood', half: 7, weight: 0.4, top: 21, rate: 9, shadow: 1.5 },
  flyingbook: { gore: 'paper', decal: 'scorch', half: 5, weight: 1.2, top: 27, rate: 11, shadow: 0.9, tall: 15, float: 9 },
  librarian: { gore: 'paper', decal: 'scorch', half: 5, weight: 0.6, top: 28, rate: 4, shadow: 1, tall: 11, float: 2 },
  mourner: { gore: 'stone', decal: 'bone', half: 5, weight: 0.25, top: 26, rate: 0, shadow: 1.2, tall: 10 },
  lamplighter: { gore: 'blood', decal: 'blood', half: 4, weight: 0.9, top: 28, rate: 8.5, shadow: 1 },
  boneroller: { gore: 'ichor', decal: 'ichor', half: 7, weight: 0.4, top: 18, rate: 9, shadow: 1.7 },
  tombmoth: { gore: 'dust', decal: 'scorch', half: 4, weight: 1.4, top: 26, rate: 16, shadow: 0.8, tall: 14, float: 9 },
  jellyfish: { gore: 'water', decal: 'scorch', half: 5, weight: 0.7, top: 27, rate: 3.5, shadow: 0.9, tall: 13, float: 5 },
  anchorman: { gore: 'water', decal: 'blood', half: 6, weight: 0.3, top: 27, rate: 6.5, shadow: 1.4 },
  bellowsman: { gore: 'blood', decal: 'blood', half: 5, weight: 0.4, top: 26, rate: 7, shadow: 1.3 },
  casting: { gore: 'metal', decal: 'scorch', half: 6, weight: 0.35, top: 27, rate: 9, shadow: 1.4 },
  fallingbell: { gore: 'bronze', decal: 'scorch', half: 7, weight: 0.1, top: 27, rate: 0, shadow: 1.6, tall: 9 },
  grinder: { gore: 'blood', decal: 'blood', half: 6, weight: 0.4, top: 28, rate: 6, shadow: 1.7 },
  smith: { gore: 'blood', decal: 'blood', half: 5, weight: 0.6, top: 25, rate: 8, shadow: 1.2 },
  meltpot: { gore: 'metal', decal: 'scorch', half: 6, weight: 0.5, top: 21, rate: 9, shadow: 1.4 },
  apprentice: { gore: 'metal', decal: 'scorch', half: 4, weight: 1.4, top: 20, rate: 13, shadow: 0.9 },
  armless: { gore: 'bronze', decal: 'bone', half: 5, weight: 0.6, top: 27, rate: 7, shadow: 1.1 },
  headless: { gore: 'bronze', decal: 'bone', half: 5, weight: 0.6, top: 24, rate: 7, shadow: 1.1 },
};

/** Numbers of close combat and of a leap. */
interface Duel { speed: number; attackRange: number; strikeRange: number; halfArc: number; windup: number; recover: number; damage: number }
interface Leap { speed: number; damage: number; chargeDistance: number; chargeSpeed: number; chargeTime: number; windup: number; recover: number; cooldown: number }

/** What one hit does to the attack of an enemy: any hit breaks it, only a heavy one does, or none. A skeleton is safe only while it swings. */
const NERVE: Record<EnemyKind, 'any' | 'heavy' | 'none'> = {
  skeleton: 'heavy', cultist: 'any', ghoul: 'none', spitter: 'heavy', knight: 'none',
  skitter: 'any', host: 'heavy', weaver: 'heavy', drowner: 'heavy', toller: 'any', prism: 'heavy', mimic: 'heavy',
  flyingbook: 'any', librarian: 'heavy', mourner: 'heavy', lamplighter: 'any', boneroller: 'heavy', tombmoth: 'any', jellyfish: 'heavy', anchorman: 'heavy',
  bellowsman: 'heavy', casting: 'heavy', fallingbell: 'none', grinder: 'heavy', smith: 'any', meltpot: 'heavy', apprentice: 'any', armless: 'heavy', headless: 'heavy',
};
/** Those whose ways are described here; everybody else has a class in foes/. */
type Common = 'skeleton' | 'cultist' | 'ghoul' | 'spitter' | 'knight' | 'skitter' | 'host' | 'weaver' | 'drowner' | 'toller' | 'prism' | 'mimic';
/** Those who leap at the hero with a small jump. */
const JUMPERS: readonly EnemyKind[] = ['skitter', 'mimic', 'apprentice'];
/** Those who choose their side by themselves before they jump. */
const LEAPERS: readonly EnemyKind[] = ['ghoul', 'skitter', 'mimic', 'tombmoth', 'apprentice', 'armless'];
type Shooter = 'cultist' | 'spitter' | 'weaver' | 'toller' | 'prism' | 'flyingbook' | 'librarian' | 'bellowsman' | 'grinder' | 'meltpot';
/** Height of a crystal's eye above its feet. */
const EYE = 14;

/** Drawings of the mimic that only it has: waking up, with its jaws wide open, and dead. */
const STIR = 6, GAPE = 7, REMAINS = 8;
/** Ghouls that sleep and one that is getting up. */
const SLEEP = { every: 1.3, wakes: 2, time: 0.5 };

/** How high enemies of this kind float above the floor. */
export const floatOf = (kind: EnemyKind): number => LOOK[kind].float ?? 0;

/** Regular enemies. Those with ways of their own are in foes/. */
export class Enemy extends Foe {
  protected strafe = Math.random() < 0.5 ? 1 : -1;
  protected strafeT = 0;
  protected anim = Math.random() * 4;
  protected struck = false;
  /** Thrown off balance by a hit. */
  protected staggered = false;
  private alert: Phaser.GameObjects.Image;
  /** The sign of a Smith over whoever he has worked on. */
  private badge?: Phaser.GameObjects.Image;
  /** The drawing it has now. */
  private look: string;
  /** How long a drowner has been under. */
  private dive = 0;
  /** Seconds left until a sleeper has got up. */
  private rising = 0;
  /** Light gathering in the eye of a crystal. */
  private star?: Phaser.GameObjects.Image;

  constructor(g: GameScene, readonly kind: EnemyKind, x: number, y: number, readonly sleeper = false) {
    const { hp, radius, xp } = ENEMIES[kind], { shadow, tall = 7, gore, decal, half, weight, top } = LOOK[kind];
    super(g, kind, x, y, { hp: hp * (1 + HP_PER_DEPTH * Math.max(0, g.room.depth - 1) + HP_PER_FLOOR * g.floor), radius, xp, tall, gore, decal, half, weight, top });
    this.look = kind;
    this.asleep = sleeper;
    this.cooldown = 0.5 + Math.random() * 0.8;
    this.shadow.setScale(shadow, 1);
    this.alert = g.add.image(x, y, 'alert').setDepth(9100).setVisible(false);
    if (kind === 'prism') this.star = g.add.image(x, y, 'crystal-star', 'f0').setScale(scaleOf('crystal-star') * 0.65).setDepth(9046).setVisible(false);
  }

  /** Changes the drawing, together with what glows on it. */
  protected wear(look: string): void {
    if (look === this.look) return;
    this.look = look;
    this.eyes.setTexture(`${look}-eyes`, 'f0');
  }

  /** Under the floor nothing can hit it. */
  private get submerged(): boolean { return this.kind === 'drowner' && this.state === 'move' && !this.frozen; }
  get vulnerable(): boolean { return super.vulnerable && !this.submerged; }

  protected get weakness(): number { return this.kind === 'ghoul' && this.state === 'stun' ? ENEMIES.ghoul.stunnedDamage : 1; }

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.staggered = false;
    this.alert.setVisible(state === 'windup');
  }

  protected think(dt: number, dist: number): void {
    if (this.kind === 'knight') this.faceLeft = Math.cos(this.dir) < 0;
    else if (this.state !== 'strike' && this.state !== 'stun' && !(this.state === 'windup' && LEAPERS.includes(this.kind))) this.faceLeft = this.prey.x < this.x;
    this.act(dt, dist);
  }

  /** Its ways: what it does now, awake and on its own feet. */
  protected act(dt: number, dist: number): void { this[this.kind as Common](dt, dist); }

  protected beginWindup(t: number): boolean {
    if (!this.g.canAttack()) return false;
    this.dir = this.angleToPlayer();
    this.enter('windup', t);
    return true;
  }

  /**
   * Whether a leap has a free way. The last steps do not count: a hero with their back to a wall leaves too little room
   * for a wide body, and an enemy that got that close would never attack.
   */
  protected clearLeap(dist: number, half: number): boolean {
    const p = this.prey, share = Math.max(0, 1 - 14 / Math.max(1, dist));
    return !share || this.g.grid.lineClear(this.x, this.y - 3, this.x + (p.x - this.x) * share, this.y - 3 + (p.y - this.y) * share, half);
  }

  protected angleToPlayer(): number {
    const p = this.prey;
    return this.kind === 'prism' ? Math.atan2(p.cy - this.y + EYE, p.x - this.x) : super.angleToPlayer();
  }

  private skeleton(dt: number, dist: number): void { this.duel(dt, dist, ENEMIES.skeleton); }
  private host(dt: number, dist: number): void { this.duel(dt, dist, ENEMIES.host); }

  /** Comes up when the hero is close or when it runs out of breath, and stays up for a while. */
  private drowner(dt: number, dist: number): void {
    const c = ENEMIES.drowner, was = this.state;
    if (was === 'move') {
      this.dive += dt;
      this.burnT = 0;
      if (this.dive > c.breath) { this.surface(); return this.enter('recover', c.gasp); }
    }
    this.duel(dt, dist, c);
    if (was !== 'move' && this.state === 'move') { this.dive = 0; this.surface(); }
    if (was === 'move' && this.state === 'windup') this.surface();
  }

  private surface(): void {
    sfx.splash();
    this.g.fx.burst('water', this.x, this.y - 3, 16);
  }

  private skitter(dt: number, dist: number): void { this.leaper(dt, dist, ENEMIES.skitter, 0.7); }
  private mimic(dt: number, dist: number): void { this.leaper(dt, dist, ENEMIES.mimic, 0.25); }

  /** Runs in zigzags and leaps from a few steps away. sway: how wide the zigzags are. */
  protected leaper(dt: number, dist: number, c: Leap, sway: number): void {
    const p = this.prey;
    switch (this.state) {
      case 'move':
        this.strafeT += dt;
        this.chase(dt, c.speed, Math.sin(this.strafeT * 6 + this.strafe) * sway);
        if (dist < c.chargeDistance && this.cooldown <= 0 && this.clearLeap(dist, this.kind === 'mimic' ? 6 : 4) && this.beginWindup(c.windup)) sfx.warn();
        break;
      case 'windup':
        if (this.t > c.windup * 0.4) { this.dir = this.angleToPlayer(); this.faceLeft = p.x < this.x; }
        if (this.t <= 0) { this.struck = false; this.enter('strike', c.chargeTime); sfx.leap(); }
        break;
      case 'strike': {
        const wall = this.walk(dt, this.dir, c.chargeSpeed);
        if (!this.struck && Math.hypot(p.x - this.x, p.cy - this.cy) < this.radius + 6 - p.slack) this.struck = p.hurt(c.damage, this.x, this.y, this.kind);
        if (wall || this.struck || this.t <= 0) this.enter('recover', c.recover);
        break;
      }
      default:
        if (this.t > 0) return;
        // A blow does not make it wait for the next leap any longer
        if (!this.staggered) this.cooldown = c.cooldown * (0.7 + Math.random() * 0.6);
        this.enter('move', 0);
    }
  }

  private knight(dt: number, dist: number): void {
    const c = ENEMIES.knight;
    // The shield follows the hero slowly, so it can be walked around.
    if (this.state === 'move') this.turnTo(dt, c.turn);
    this.duel(dt, dist, c);
  }

  /** One slash in front of it; lunge: how hard it throws itself forward. */
  protected lash(dist: number, range: number, halfArc: number, damage: number, lunge: number): void {
    const p = this.prey, turn = Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.dir);
    this.kx += Math.cos(this.dir) * lunge;
    this.ky += Math.sin(this.dir) * lunge;
    this.g.fx.slash(this.x, this.cy, this.dir, false, range / 34.6);
    if (Math.hypot(p.x - this.x, p.cy - this.cy) < range - p.slack && (Math.abs(turn) < halfArc || dist < 8)) p.hurt(damage, this.x, this.y, this.kind);
  }

  /** Close combat: walks up, winds up and slashes. */
  protected duel(dt: number, dist: number, c: Duel): void {
    switch (this.state) {
      case 'move':
        if (dist > c.attackRange - 4) this.chase(dt, c.speed);
        if (dist < c.attackRange && this.cooldown <= 0 && this.beginWindup(c.windup)) sfx.warn();
        break;
      case 'windup':
        // The first half of the swing still tracks the player, the second does not.
        if (this.t > c.windup * 0.5) this.dir = this.angleToPlayer();
        if (this.t <= 0) {
          this.enter('strike', 0.12);
          if (this.kind === 'skeleton') sfx.swing('foes'); else sfx.heavy('foes');
          this.lash(dist, c.strikeRange, c.halfArc, c.damage, this.kind === 'knight' || this.kind === 'drowner' ? 240 : 120);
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
    const c = ENEMIES.cultist;
    this.shoot(dt, dist, c, () => {
      this.g.shots.add({
        x: this.x + Math.cos(this.dir) * 9, y: this.cy + Math.sin(this.dir) * 9,
        vx: Math.cos(this.dir) * c.orbSpeed, vy: Math.sin(this.dir) * c.orbSpeed,
        fromPlayer: false, by: this.kind, damage: c.damage, pierce: false, knockback: 0,
      });
      sfx.orb();
    });
  }

  private weaver(dt: number, dist: number): void {
    const c = ENEMIES.weaver, { speed, life } = c.web;
    this.shoot(dt, dist, c, () => {
      const x = this.x + (this.faceLeft ? -13 : 13), y = this.y - 15, a = Math.atan2(this.prey.cy - y, this.prey.x - x);
      this.g.shots.add({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, fromPlayer: false, by: this.kind, damage: c.damage, pierce: false, knockback: 0, look: 'web-ball', life });
      sfx.web();
    });
  }

  private toller(dt: number, dist: number): void {
    const c = ENEMIES.toller;
    this.shoot(dt, dist, c, () => {
      this.g.hazards.ring(this.kind, this.x, this.y - 3, c.ring);
      sfx.chime();
    });
  }

  private prism(dt: number, dist: number): void {
    const c = ENEMIES.prism, p = this.prey;
    this.shoot(dt, dist, c, () => {
      const [x, y] = this.aimEnd(), y0 = this.y - EYE;
      this.g.fx.beam(this.x, y0, x, y);
      this.g.props.smashAt(x, y + 5, 4);
      sfx.beam();
      // Distance of the hero from the beam
      const t = Phaser.Math.Clamp(((p.x - this.x) * (x - this.x) + (p.cy - y0) * (y - y0)) / (Math.hypot(x - this.x, y - y0) ** 2 || 1), 0, 1);
      if (Math.hypot(p.x - this.x - (x - this.x) * t, p.cy - y0 - (y - y0) * t) < c.beam.half + 5 - p.slack / 2) p.hurt(c.damage, this.x, this.y, this.kind);
    });
  }

  /** Where the beam of a crystal ends: on a wall, on furniture or at the end of its range. */
  private aimEnd(): [number, number] {
    const cos = Math.cos(this.dir), sin = Math.sin(this.dir), y0 = this.y - EYE;
    let d = 8;
    // The floor under the beam is what stops it, the same as with arrows
    while (d < ENEMIES.prism.beam.length && !this.g.grid.stopsShot(this.x + cos * d, y0 + sin * d + (d > 20 ? 5 : EYE - 3))) d += 4;
    return [this.x + cos * d, y0 + sin * d];
  }

  private spitter(dt: number, dist: number): void {
    const c = ENEMIES.spitter, p = this.prey;
    this.shoot(dt, dist, c, () => {
      const from = { x: this.x + (this.faceLeft ? -9 : 9), y: this.y - 16 };
      this.g.hazards.zone(this.kind, p.x + Math.random() * 16 - 8, p.y - 3 + Math.random() * 12 - 6, c.spit, BILE, { from });
      this.g.fx.play('bile-spray', from.x, from.y, 2, 0.16, { flip: this.faceLeft, angle: -0.5, originX: 0 });
      this.g.fx.burst('ichor', from.x, from.y, 12);
      sfx.orb();
    });
  }

  /** Fighting from a distance: circles around the hero and attacks when it can see them. fire: gives the time of an attack that goes on for a while. */
  protected shoot(dt: number, dist: number, c: (typeof ENEMIES)[Shooter], fire: () => number | void): void {
    const p = this.prey;
    switch (this.state) {
      case 'move': {
        const sees = this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, 3, true);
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
        if (!('lock' in c) || this.t > c.lock) this.dir = this.angleToPlayer();
        if (this.t <= 0) {
          const lasts = fire();
          this.cooldown = c.cooldown * (0.85 + Math.random() * 0.4);
          this.enter(lasts ? 'strike' : 'recover', lasts || c.recover);
        }
        break;
      default:
        if (this.t <= 0) this.enter('move', 0);
    }
  }

  private ghoul(dt: number, dist: number): void {
    const c = ENEMIES.ghoul, p = this.prey;
    switch (this.state) {
      case 'move':
        this.chase(dt, c.speed);
        if (dist < c.chargeDistance && this.cooldown <= 0 && this.clearLeap(dist, 6) && this.beginWindup(c.windup)) sfx.growl();
        break;
      case 'windup':
        if (this.t > c.windup * 0.4) { this.dir = Math.atan2(p.y - this.y, p.x - this.x); this.faceLeft = p.x < this.x; }
        if (this.t <= 0) { this.struck = false; this.enter('strike', c.chargeTime); sfx.heavy('foes'); }
        break;
      case 'strike': {
        let wall = this.walk(dt, this.dir, c.chargeSpeed);
        // Barrels and crates do not stop a charge, they just break.
        if (wall && this.g.props.smashAt(this.x + Math.cos(this.dir) * 10, this.y - 3 + Math.sin(this.dir) * 8, 5)) wall = false;
        this.g.fx.burst('dust', this.x, this.y, 1);
        if (!this.struck && Math.hypot(p.x - this.x, p.cy - this.cy) < this.radius + 7 - p.slack) this.struck = p.hurt(c.damage, this.x, this.y, this.kind);
        if (wall) {
          this.enter('stun', c.stun);
          this.kx = -Math.cos(this.dir) * 90;
          this.ky = -Math.sin(this.dir) * 90;
          sfx.slam();
          this.g.shake('thud');
          this.g.fx.burst('dust', this.x, this.y - 4, 14);
        } else if (this.t <= 0) this.enter('recover', c.recover);
        break;
      }
      default:
        if (this.state === 'stun' && Math.random() < dt * 9) this.g.fx.burst('spark', this.x + Math.random() * 14 - 7, this.y - 17, 1);
        if (this.t <= 0) { this.cooldown = 0.9 + Math.random() * 0.8; this.enter('move', 0); }
    }
  }

  protected flinch(heavy: boolean): void {
    const nerve = NERVE[this.kind], walkingBones = this.kind === 'skeleton' && this.state === 'move';
    if (nerve === 'none' || (nerve === 'heavy' && !heavy && !walkingBones)) return;
    if (heavy ? !this.reels(STAGGER.heavy) : this.firm > 0) return;
    this.cooldown = Math.max(this.cooldown, 0.35);
    // A drowner that came up does not go back under any sooner when it is hit
    this.enter('recover', Math.max(this.kind === 'drowner' ? this.t : 0, heavy ? STAGGER.heavy : STAGGER.light));
    this.staggered = true;
  }

  /** The knight's shield is up while it walks. */
  private get guarding(): boolean { return this.kind === 'knight' && this.state === 'move' && !this.frozen; }

  hurt(damage: number, angle: number, knockback: number, heavy: boolean, sly = false, critical = false): void {
    const c = ENEMIES.knight;
    if (this.dead || sly || !this.guarding || Math.cos(angle - this.dir) > -Math.cos(c.guardArc)) return super.hurt(damage, angle, knockback, heavy, sly, critical);
    sfx.block('foes');
    this.g.fx.burst('spark', this.x + Math.cos(this.dir) * 8, this.cy + Math.sin(this.dir) * 6, heavy ? 24 : 12);
    if (heavy && this.reels(c.broken)) this.enter('stun', c.broken);
    super.hurt(damage * (heavy ? 0.6 : c.guarded), angle, knockback * 0.4, heavy, sly, critical);
  }

  protected die(angle: number): void {
    if (this.kind === 'spitter') {
      const { x, y, faceLeft } = this;
      const corpse = this.g.add.image(x, y + 1, 'spitter', `f${POSE.special}`).setOrigin(0.5, 1).setScale(this.sprite.scaleX, this.sprite.scaleY).setFlipX(faceLeft).setDepth(y);
      this.g.hazards.zone(this.kind, x, y - 3, ENEMIES.spitter.burst, BILE, { corpse });
    }
    if (this.kind === 'host') {
      const { brood, hatch } = ENEMIES.host;
      for (let i = 0; i < brood; i++) {
        const x = this.x + (i * 2 - brood + 1) * 9;
        this.g.hatch('skitter', this.g.grid.boxHits(x, this.y - 3, 5, 4) ? this.x : x, this.y, hatch + i * 0.2);
      }
    }
    if (this.kind === 'mimic') this.g.leaveMimic(this.x, this.y, REMAINS, this.faceLeft);
    super.die(angle);
  }

  /** Somebody else has its body for a while: a charmed enemy. */
  vanish(gone: boolean): void {
    for (const part of [this.sprite, this.shadow, this.eyes]) part.setVisible(!gone);
    if (gone) this.alert.setVisible(false);
    if (gone) this.star?.setVisible(false);
    if (gone) this.badge?.setVisible(false);
  }

  destroy(): void {
    super.destroy();
    this.alert.destroy();
    this.star?.destroy();
    this.badge?.destroy();
  }

  /** The mimic stands up with its jaws open; whoever slept gets up first. */
  rise(): void {
    this.asleep = false;
    this.rising = SLEEP.time;
    this.enter('recover', SLEEP.time + Math.random() * 0.25);
  }

  protected get pose(): number {
    if (this.kind === 'mimic' && this.rising > 0) return this.rising > SLEEP.time * 0.6 ? STIR : GAPE;
    if (this.submerged) return Math.floor(this.anim) % 2 ? POSE.stepB : POSE.stepA;
    // After an attack it stands in the open, breathing
    if (this.kind === 'drowner' && this.state === 'recover' && !this.staggered) return this.t > ENEMIES.drowner.recover - 0.3 && this.t < ENEMIES.drowner.recover ? POSE.strike : POSE.stand;
    switch (this.state) {
      case 'windup': return POSE.windup;
      case 'strike': return this.kind === 'ghoul' && Math.floor(this.anim) % 2 ? POSE.stepA : POSE.strike;
      case 'stun': return POSE.special;
      case 'recover': return this.staggered ? POSE.special : this.t > 0.2 ? POSE.strike : POSE.stand;
      default: return !this.moving ? POSE.stand : walksUpright(this.kind) ? walkFrame(this.anim * (STEPS / 4)) : beatOf(this.kind)[Math.floor(this.anim) % 4];
    }
  }

  /** How long its leap takes. */
  private get jump(): number { const c = ENEMIES[this.kind]; return 'chargeTime' in c ? c.chargeTime : 1; }

  /** How high it is above the floor now. */
  protected get lift(): number { return floatOf(this.kind); }

  protected draw(dt: number): void {
    const charging = this.state === 'strike' && this.kind === 'ghoul';
    this.anim += dt * (this.moving ? LOOK[this.kind].rate * (charging ? 1.6 : 1) : 2);
    const pulse = this.state === 'windup' && this.t < 0.16;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : pulse ? 0xff6b5a : null);
    if (this.flashT <= 0 && !pulse && this.afflicted) this.sprite.setTint(this.pallor);
    const shake = this.state === 'windup' ? Math.sin(this.t * 70) * 0.8 : 0, size = scaleOf(this.kind);
    // Steps are a small hop, unless they are drawn, and standing still is breathing
    const leap = this.state === 'strike' && JUMPERS.includes(this.kind) ? Math.sin((1 - this.t / this.jump) * Math.PI) * 9 : 0;
    const float = this.lift && this.lift + Math.sin(this.g.clock * 2.6 + this.strafe * this.maxHp) * 1.5;
    const statue = !LOOK[this.kind].rate, hop = statue ? 0 : this.submerged || float ? float : leap || (this.moving && !walksUpright(this.kind) ? Math.abs(Math.sin(this.anim * 1.57)) * 1.2 : 0), breath = this.moving || statue ? 0 : Math.sin(this.anim * 1.6) * 0.02;
    // Curled up on the floor, breathing, or on the way up
    this.rising -= dt;
    const lies = this.sleeper && (this.asleep || this.rising > 0), frame = !lies ? this.pose : this.asleep ? Math.floor(this.anim / 2 / SLEEP.every) % 2 : SLEEP.wakes;
    this.sprite.setTexture(lies ? 'asleep' : this.look, `f${frame}`);
    this.sprite.setPosition(this.x + shake, this.y + 1 - hop).setFlipX(this.faceLeft).setDepth(this.y).setScale(size, size * (1 + breath))
      .setAngle(this.staggered ? (this.faceLeft ? 6 : -6) : 0);
    this.shadow.setPosition(this.x, this.y).setVisible(!this.submerged);
    if (this.star) {
      const q = this.state === 'windup' ? 1 - this.t / ENEMIES.prism.windup : -1;
      this.star.setVisible(q >= 0).setPosition(this.x, this.y - EYE).setFrame(`f${Phaser.Math.Clamp(Math.floor(q * 3), 0, 2)}`).setAngle(q * 90);
    }
    // Bile rises before it is spat out
    if (this.kind === 'spitter' && this.state === 'windup' && Math.random() < dt * 16) this.g.fx.burst('ichor', this.x + (this.faceLeft ? -7 : 7), this.y - 15, 1);
    this.showAlert(this.x, this.y - this.body.top - 5);
  }

  /** The marks over its head: that it is about to strike and that a Smith has worked on it. */
  protected showAlert(x: number, y: number): void {
    this.alert.setPosition(x, y);
    if (this.forged) this.badge ??= this.g.add.image(this.x, this.y, 'smith-mark').setScale(scaleOf('smith-mark')).setDepth(9047);
    this.badge?.setVisible(this.forged).setPosition(this.x - 11, this.y - this.body.top + 1 + Math.sin(this.g.clock * 5) * 0.8);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void {
    if (this.asleep) return;
    const away = Math.hypot(this.g.player.x - this.x, this.g.player.y - this.y);
    const glow = this.attacking || this.g.player.has('eye') ? 1 : Phaser.Math.Clamp((VISION.eyes * this.g.player.mods.vision - away) / 40, 0, 1);
    this.showEyes(this.state === 'stun' || this.flashT > 0 ? 0 : glow);
    if (this.state === 'windup') this.warn(gfx, 1 - Math.max(0, this.t) / ENEMIES[this.kind].windup);
    // The covered side of a knight
    if (this.guarding && away < this.g.player.visionRadius) {
      const { guardArc } = ENEMIES.knight;
      gfx.lineStyle(1.5, 0x9fb6c8, 0.55).beginPath().arc(this.x, this.cy, 13, this.dir - guardArc * 0.8, this.dir + guardArc * 0.8).strokePath();
    }
    if (!this.submerged) this.healthBar(gfx);
  }

  /** What shows where its attack is going to land; q grows from 0 to 1. */
  protected warn(gfx: Phaser.GameObjects.Graphics, q: number): void {
    const c = ENEMIES[this.kind];
    if ('chargeSpeed' in c) this.lane(gfx, c.chargeSpeed * c.chargeTime, this.kind === 'skitter' || this.kind === 'apprentice' ? 5 : 8, q);
    else if ('strikeRange' in c) this.cone(gfx, c.strikeRange, c.halfArc, q);
    else if ('ring' in c) this.wave(gfx, c.ring.max, q);
    else if ('beam' in c) {
      const locked = this.t <= c.lock, [x, y] = this.aimEnd();
      gfx.lineStyle(locked ? 2.5 : 1, 0xff4a3a, locked ? 0.85 : 0.3 + q * 0.3).lineBetween(this.x, this.y - EYE, x, y);
    }
  }
}
