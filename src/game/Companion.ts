import Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { sfx } from '../core/sfx';
import { PRISONER } from '../data/secrets';
import type { GameScene } from '../scenes/GameScene';
import { heading } from '../world/grid';

/** Frames of the prisoner: chained, free, four steps of a run, wind-up and lash. */
const FRAME = { stand: 1, run: 2, windup: 6, lash: 7 };
const STEPS = 4, STRIDE = 26, FOLLOW = 26, LOST = 170;

/** The freed prisoner: walks with the hero, fights with his chain and leaves with the floor. Enemies take no notice of him. */
export class Companion {
  private image: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private wait = 0;
  /** Time left of the wind-up and of the lash. */
  private windup = 0;
  private lash = 0;
  private dir = 0;
  private left = false;
  private walked = 0;
  private moving = false;

  constructor(private g: GameScene, public x: number, public y: number) {
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.image = g.add.image(x, y, 'prisoner', `f${FRAME.stand}`).setOrigin(0.5, 1).setScale(1 / DENSITY);
  }

  /** Comes into a new room right behind the hero. */
  join(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.windup = this.lash = 0;
  }

  update(dt: number): void {
    const { g } = this, hero = g.player;
    this.moving = false;
    this.wait -= dt;
    if (Math.hypot(hero.x - this.x, hero.y - this.y) > LOST) this.join(hero.x, hero.y);
    if (this.lash > 0) this.lash -= dt;
    else if (this.windup > 0) { if ((this.windup -= dt) <= 0) this.strike(); }
    else {
      const foe = g.enemies.filter((e) => !e.dead && e.vulnerable && !e.asleep && Math.hypot(e.x - hero.x, e.y - hero.y) < PRISONER.sight && Math.hypot(e.x - this.x, e.y - this.y) < PRISONER.sight)
        .sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
      const d = foe ? Math.hypot(foe.x - this.x, foe.cy - this.cy) : 0;
      if (foe && d < PRISONER.reach - 6) {
        this.dir = Math.atan2(foe.cy - this.cy, foe.x - this.x);
        this.left = foe.x < this.x;
        if (this.wait <= 0) { this.windup = PRISONER.windup; this.wait = PRISONER.every; }
      } else if (foe && g.grid.lineClear(this.x, this.y - 3, foe.x, foe.y - 3, 5)) this.walk(dt, Math.atan2(foe.y - this.y, foe.x - this.x));
      else if (Math.hypot(hero.x - this.x, hero.y - this.y) > FOLLOW) this.walk(dt, heading(g.grid, g.flow, this.x, this.y - 3, hero.x, hero.y - 3, 5));
    }
    this.draw();
  }

  private get cy(): number { return this.y - 8; }

  private walk(dt: number, angle: number): void {
    const b = { x: this.x, y: this.y - 3 }, step = PRISONER.speed * dt;
    this.g.grid.move(b, Math.cos(angle) * step, Math.sin(angle) * step, 4, 3);
    this.walked += Math.hypot(b.x - this.x, b.y + 3 - this.y);
    this.x = b.x;
    this.y = b.y + 3;
    this.moving = true;
    if (Math.abs(Math.cos(angle)) > 0.2) this.left = Math.cos(angle) < 0;
  }

  /** The chain hits everybody in front of him. */
  private strike(): void {
    const { g } = this, damage = PRISONER.damage + PRISONER.perFloor * g.floor;
    this.lash = PRISONER.lash;
    sfx.spear();
    for (const e of g.enemies) {
      if (e.dead || !e.vulnerable || e.asleep) continue;
      const a = Math.atan2(e.cy - this.cy, e.x - this.x);
      if (Math.hypot(e.x - this.x, e.cy - this.cy) < PRISONER.reach + e.radius && Math.abs(Phaser.Math.Angle.Wrap(a - this.dir)) < PRISONER.halfArc) e.hurt(damage, a, PRISONER.knockback, false);
    }
  }

  private draw(): void {
    const frame = this.lash > 0 ? FRAME.lash : this.windup > 0 ? FRAME.windup : this.moving ? FRAME.run + (Math.floor((this.walked / STRIDE) * STEPS) % STEPS) : FRAME.stand;
    this.image.setPosition(this.x, this.y + 1).setDepth(this.y).setFrame(`f${frame}`).setFlipX(this.left);
    this.shadow.setPosition(this.x, this.y);
  }

  destroy(): void {
    this.image.destroy();
    this.shadow.destroy();
  }
}
