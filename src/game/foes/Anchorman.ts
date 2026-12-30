import Phaser from 'phaser';
import { scaleOf } from '../../art/images';
import { FOE_POSE as POSE } from '../../art/poses';
import { sfx } from '../../core/sfx';
import { ENEMIES, type EnemyKind } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import { Enemy } from '../Enemy';
import type { FoeState } from '../Foe';
import type { Lighting } from '../Lighting';

const C = ENEMIES.anchorman, { anchor: ANCHOR, smash: SMASH } = C;
/** Poses that only he has: with an arm stretched out after the throw and pulling the chain. */
const THROWN = 1, PULLING = 2;
/** Height of his hands, speed of the anchor on its way back and the distance from which he strikes. */
const HAND = 11, BACK = 420, CLOSE = 24;
/** Length of a link of the chain, and from the middle of the anchor to the edge of its picture, which begins with the same links. */
const LINK = 7.5, RING = 12;

/** Throws his anchor at the hero, pulls the chain and strikes whoever comes with it. */
export class Anchorman extends Enemy {
  /** out: flies; held: stuck in the hero; stuck: in the floor; back: on its way home. */
  private anchor: { x: number; y: number; far: number; now: 'out' | 'held' | 'stuck' | 'back' } | null = null;
  /** The number of dodges the hero had made when the anchor caught them. */
  private grip = 0;
  private smashing = false;
  private image: Phaser.GameObjects.Image;
  private links: Phaser.GameObjects.Image[] = [];

  constructor(g: GameScene, kind: EnemyKind, x: number, y: number) {
    super(g, kind, x, y);
    this.image = g.add.image(x, y, 'anchor').setScale(scaleOf('anchor')).setVisible(false);
  }

  private get hand(): [number, number] { return [this.x + (this.faceLeft ? -7 : 7), this.y - HAND]; }

  protected enter(state: FoeState, t: number): void {
    super.enter(state, t);
    this.smashing = false;
    if (this.anchor && state !== 'strike') this.anchor.now = 'back';
  }

  protected act(dt: number, dist: number): void {
    const p = this.prey;
    this.reel(dt);
    switch (this.state) {
      case 'move': {
        const sees = this.g.grid.lineClear(this.x, this.y - 3, p.x, p.y - 3, ANCHOR.half, true);
        if (!sees || dist > CLOSE) this.chase(dt, C.speed);
        if (this.cooldown > 0 || this.anchor) break;
        if (dist < C.attackRange) this.swing();
        else if (sees && dist < ANCHOR.reach * 0.9 && this.beginWindup(C.windup)) sfx.warn();
        break;
      }
      case 'windup':
        if (this.t > (this.smashing ? SMASH.windup * 0.5 : C.lock)) this.dir = this.angleToPlayer();
        if (this.t <= 0) if (this.smashing) this.smash(dist); else this.cast();
        break;
      case 'strike':
        if (this.anchor) this.pull(dt, dist);
        else if (this.t <= 0) this.enter('recover', C.recover);
        break;
      default:
        if (this.t <= 0) { this.cooldown = C.cooldown * (0.8 + Math.random() * 0.4); this.enter('move', 0); }
    }
  }

  protected angleToPlayer(): number { return Math.atan2(this.prey.cy - this.y + HAND, this.prey.x - this.x); }

  private cast(): void {
    this.enter('strike', 9);
    this.anchor = { x: this.x + Math.cos(this.dir) * 8, y: this.y - HAND + Math.sin(this.dir) * 8, far: 8, now: 'out' };
    sfx.anchor();
  }

  /** Everything the anchor does while he is busy with it. */
  private pull(dt: number, dist: number): void {
    const a = this.anchor!, p = this.prey, { player, grid, props, fx } = this.g;
    if (a.now === 'out') {
      const steps = Math.ceil((ANCHOR.speed * dt) / 4), far = (ANCHOR.speed * dt) / steps;
      for (let i = 0; i < steps; i++) {
        a.x += Math.cos(this.dir) * far;
        a.y += Math.sin(this.dir) * far;
        a.far += far;
        if (Math.hypot(p.x - a.x, p.cy - a.y) < ANCHOR.half + 7 - p.slack && p.hurt(C.damage, this.x, this.y, this.kind)) {
          a.now = p === player ? 'held' : 'back';
          this.grip = player.shakes;
          this.t = ANCHOR.hold;
          return;
        }
        const wall = grid.stopsShot(a.x, a.y + HAND - 3) && !props.smashAt(a.x, a.y + HAND - 3, ANCHOR.half);
        if (!wall && a.far < ANCHOR.reach) continue;
        a.now = 'stuck';
        this.t = C.recover;
        sfx.slam();
        fx.burst('stone', a.x, a.y + HAND - 4, 10);
        return;
      }
    } else if (a.now === 'held') {
      const torn = player.shakes !== this.grip, angle = Math.atan2(this.y - player.y, this.x - player.x);
      if (torn) { fx.burst('spark', a.x, a.y, 12); return this.enter('recover', C.recover); }
      player.tow(Math.cos(angle) * ANCHOR.pull * dt, Math.sin(angle) * ANCHOR.pull * dt);
      Object.assign(a, { x: player.x, y: player.cy });
      if (dist < CLOSE) this.swing();
      else if (this.t <= 0) this.enter('recover', 0.4);
    } else if (this.t <= 0) this.enter('recover', 0.3);
  }

  /** The anchor returns along the floor whatever he does. */
  private reel(dt: number): void {
    const a = this.anchor;
    if (a?.now !== 'back') return;
    const [x, y] = this.hand, d = Math.hypot(x - a.x, y - a.y), far = BACK * dt;
    if (d <= far + 4) { this.anchor = null; return; }
    a.x += ((x - a.x) / d) * far;
    a.y += ((y - a.y) / d) * far;
  }

  private swing(): void {
    this.anchor = null;
    if (!this.beginWindup(SMASH.windup)) return;
    this.smashing = true;
    sfx.warn();
  }

  private smash(dist: number): void {
    this.enter('strike', 0.15);
    this.lash(dist, C.strikeRange, C.halfArc, SMASH.damage, 90);
    sfx.slam();
    this.g.shake('thud');
    this.g.fx.burst('dust', this.x + Math.cos(this.dir) * 18, this.y + Math.sin(this.dir) * 14, 14);
  }

  protected warn(gfx: Phaser.GameObjects.Graphics): void {
    if (this.smashing) this.cone(gfx, C.strikeRange, C.halfArc, 1 - Math.max(0, this.t) / SMASH.windup);
    else this.lane(gfx, ANCHOR.reach, ANCHOR.half, 1 - Math.max(0, this.t) / C.windup);
  }

  protected get pose(): number {
    if (this.anchor && this.state === 'strike') return this.anchor.now === 'out' ? THROWN : PULLING;
    if (this.anchor && !this.staggered && this.state === 'recover') return PULLING;
    return this.state === 'recover' && !this.staggered && this.cooldown > 0 ? POSE.stand : super.pose;
  }

  protected draw(dt: number): void {
    super.draw(dt);
    const a = this.anchor, [x, y] = this.hand;
    this.image.setVisible(!!a);
    if (a) this.image.setPosition(a.x, a.y).setRotation(Math.atan2(a.y - y, a.x - x)).setDepth(a.y + HAND);
    this.drawChain();
  }

  /** Links from his hand to the ring of the anchor; a loose chain hangs down in the middle. */
  private drawChain(): void {
    const a = this.anchor, [x, y] = this.hand, d = a ? Math.hypot(a.x - x, a.y - y) : 0, long = Math.max(0, d - RING), n = Math.ceil(long / LINK);
    while (this.links.length < n) this.links.push(this.g.add.image(0, 0, 'rust-chain').setScale(scaleOf('rust-chain')));
    this.links.forEach((link, i) => link.setVisible(i < n));
    if (!a || !n) return;
    const cos = (a.x - x) / d, sin = (a.y - y) / d, slack = a.now === 'held' ? 1 : Math.min(6, long * 0.08);
    for (let i = 0; i < n; i++) {
      // The last one ends at the ring, and the first one may begin in his fist
      const at = long - (n - i - 0.5) * LINK, q = Math.max(0, at / long), sag = Math.sin(q * Math.PI) * slack, slope = (Math.cos(q * Math.PI) * Math.PI * slack) / long;
      this.links[i].setPosition(x + cos * at, y + sin * at + sag).setRotation(Math.atan2(sin + slope, cos)).setDepth(y + HAND + sin * at - 0.1);
    }
  }

  light(L: Lighting): void {
    super.light(L);
    const a = this.anchor, [x, y] = this.hand;
    if (a) for (const q of [0, 0.35, 0.7, 1]) L.add(x + (a.x - x) * q, y + (a.y - y) * q, 'small', 0.6);
  }

  vanish(gone: boolean): void {
    super.vanish(gone);
    this.anchor = null;
    for (const part of [this.image, ...this.links]) part.setVisible(false);
  }

  destroy(): void {
    super.destroy();
    for (const part of [this.image, ...this.links]) part.destroy();
  }
}
