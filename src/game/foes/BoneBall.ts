import type Phaser from 'phaser';
import { scaleOf } from '../../art/images';
import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import type { Foe } from '../Foe';
import type { Lighting } from '../Lighting';

const C = ENEMIES.boneroller, BALL = C.ball;
/** Half of the box that hits walls, and how soon after one swing the next one can bat it. */
const HALF = 6, AGAIN = 0.35;

/** What may roll: the ball of a beetle or the stone of a dead Grinder. */
const ROLLERS = {
  boneball: { by: 'boneroller', damage: C.damage, hits: BALL.damage, bounces: BALL.bounces, burst: 'bone', rubble: 'bone-rubble' },
  grindstone: { by: 'grinder', damage: ENEMIES.grinder.damage, hits: ENEMIES.grinder.stone, bounces: 1, burst: 'stone', rubble: 'grindstone-rubble' },
} as const;
export type Roller = keyof typeof ROLLERS;

/** Something round rolling over the floor. It bounces off walls and does not care whom it runs over, unless the hero has batted it away. */
export class BoneBall {
  private age = 0;
  private turn = Math.random() * 6;
  private left: number;
  private what: (typeof ROLLERS)[Roller];
  private speed: number = BALL.speed;
  /** The hero has sent it on its way, so it does them no harm. */
  batted = false;
  private battedAt = -1;
  private struck = new Set<Foe>();
  private image: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private quiet = sfx.boneroll();

  constructor(private g: GameScene, public x: number, public y: number, private dir: number, readonly owner: Foe, look: Roller = 'boneball') {
    this.what = ROLLERS[look];
    this.left = this.what.bounces;
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6).setScale(1.2);
    this.image = g.add.image(x, y, look).setScale(scaleOf(look));
  }

  private get cy(): number { return this.y - BALL.radius; }

  /** False when nothing is left of it. */
  update(dt: number): boolean {
    this.age += dt;
    const far = this.speed * dt, steps = Math.max(1, Math.ceil(far / 4));
    for (let i = 0; i < steps; i++) if (!this.roll(far / steps)) return false;
    this.turn += (far / BALL.radius) * (Math.cos(this.dir) < 0 ? -1 : 1);
    this.image.setPosition(this.x, this.cy).setRotation(this.turn).setDepth(this.y);
    this.shadow.setPosition(this.x, this.y);
    if (Math.random() < dt * 14) this.g.fx.burst('dust', this.x, this.y, 1);
    return true;
  }

  private roll(far: number): boolean {
    const { g } = this, p = g.player, dx = Math.cos(this.dir) * far, dy = Math.sin(this.dir) * far;
    const side = g.grid.boxHits(this.x + dx, this.y - 3, HALF, 3), end = g.grid.boxHits(this.x, this.y - 3 + dy, HALF, 3);
    // Barrels and crates break and let it through
    if ((side || end) && !g.props.smashAt(this.x + dx * 3, this.y - 3 + dy * 3, HALF)) {
      if (--this.left < 0) return this.burst();
      this.dir = Math.atan2(end ? -dy : dy, side ? -dx : dx);
      this.struck.clear();
      sfx.thud('foes');
      g.fx.burst(this.what.burst, this.x, this.cy, 5);
      return true;
    }
    this.x += dx;
    this.y += dy;
    if (!this.batted && !p.dead && Math.hypot(p.x - this.x, p.cy - this.cy) < BALL.radius + 5 - p.slack && p.hurt(this.what.damage, this.x, this.y, this.what.by)) return this.burst();
    for (const e of g.enemies) {
      if (!e.vulnerable || this.struck.has(e) || (e === this.owner && this.age < BALL.safe) || Math.hypot(e.x - this.x, e.cy - this.cy) > BALL.radius + e.radius) continue;
      this.struck.add(e);
      e.hurt(this.what.hits * (this.batted ? BALL.batted : 1), this.dir, 150, true);
      if (e.kind === 'boneroller') e.daze(C.stun);
    }
    return true;
  }

  /** The hero hits it: it flies the way they aim. */
  bat(angle: number): void {
    if (this.age - this.battedAt < AGAIN && this.battedAt >= 0) return;
    Object.assign(this, { dir: angle, batted: true, battedAt: this.age, left: BALL.bounces, speed: BALL.speed * BALL.batted });
    this.struck.clear();
    sfx.parry();
    this.image.setTint(0xffe2a8);
    this.g.fx.burst('spark', this.x, this.cy, 14);
    this.g.freeze(0.05);
  }

  /** Whatever hit it can reach this far. */
  get reach(): number { return BALL.radius; }

  private burst(): false {
    sfx.boneburst();
    this.g.fx.burst(this.what.burst, this.x, this.cy, 26);
    this.g.litter(this.what.rubble, this.x, this.y + 2, 5);
    this.destroy();
    return false;
  }

  light(L: Lighting): void { L.add(this.x, this.cy, 'small', 0.6); }
  /** Its middle, for a swing that may reach it. */
  get middle(): [number, number] { return [this.x, this.cy]; }

  destroy(): void {
    this.quiet?.();
    this.image.destroy();
    this.shadow.destroy();
  }
}
