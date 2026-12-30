import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { ENEMIES, type EnemyKind } from '../data/balance';
import { SPELLS } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';
import { Enemy } from './Enemy';
import { Foe, type Prey } from './Foe';
import type { Lighting } from './Lighting';

interface Wall { x: number; y: number; angle: number; age: number; damage: number; beat: number; flames: Phaser.GameObjects.Image[] }
interface Eye { x: number; y: number; age: number; damage: number; wait: number; image: Phaser.GameObjects.Image }
interface Chain { left: number; bound: Foe[]; links: Phaser.GameObjects.TileSprite[]; rings: Phaser.GameObjects.Image[] }
/** Where the hero was and how they were. */
interface Moment { t: number; x: number; y: number; hp: number; armor: number }

/** Colour of the chain and of the pain that runs along it. */
const LINK = 0x9fb6ff;
/** Seconds between two moments worth remembering. */
const TICK = 0.1;
/** Frames of the stone eye: shut, half open, open, shooting. */
const EYE = { shut: 0, half: 1, open: 2, flash: 3 };
const GAP = 9;

/** What spells leave in the room for a while: a wall of fire, an eye of stone, a chain, a rat, a double and the way back. */
export class Conjured {
  private walls: Wall[] = [];
  private eyes: Eye[] = [];
  private chain: Chain | null = null;
  private double: Double | null = null;
  private past: Moment[] = [];
  private clock = 0;

  constructor(private g: GameScene) {}

  /** Somebody the enemies take for the hero. */
  get decoy(): Prey | null { return this.double; }

  /** Nothing outlives a fight, and nobody goes back to another room. */
  clear(): void {
    for (const w of this.walls) for (const f of w.flames) f.destroy();
    for (const e of this.eyes) e.image.destroy();
    this.walls = [];
    this.eyes = [];
    this.unchain();
    this.double?.destroy();
    this.double = null;
    this.past = [];
  }

  /** The fight is over: what is still there fades away in smoke. */
  fightEnds(): void {
    for (const { x, y } of this.eyes) this.g.fx.burst('stone', x, y - 10, 14);
    if (this.double) this.g.fx.burst('soul', this.double.x, this.double.cy, 14);
    this.clear();
  }

  update(dt: number): void {
    this.clock += dt;
    this.remember();
    this.burn(dt);
    this.watch(dt);
    this.bind(dt);
    if (this.double && !this.double.update(dt)) this.burstDouble();
  }

  // --- Wall of Fire ----------------------------------------------------------

  /** Across the way the hero looks, and not through walls. */
  wall(x: number, y: number, angle: number, damage: number): void {
    const { length } = SPELLS.firewall, { g } = this, flames: Phaser.GameObjects.Image[] = [];
    const cos = Math.cos(angle), sin = Math.sin(angle), many = Math.round(length / GAP), sway = Math.abs(sin) * 3;
    for (let i = 0; i <= many; i++) {
      const d = (i / many - 0.5) * length, fx = x + cos * d + (i % 2 ? sway : -sway), fy = y + sin * d;
      if (g.grid.boxHits(fx, fy - 3, 2, 2, true)) continue;
      flames.push(g.add.image(fx, fy + 3, 'flame-wall', `f${i % 4}`).setOrigin(0.5, 1).setScale(0).setDepth(fy).setFlipX(i % 2 === 1));
      g.fx.burst('ember', fx, fy - 4, 4);
    }
    this.walls.push({ x, y, angle, age: 0, damage, beat: 0, flames });
    sfx.firewall();
  }

  private burn(dt: number): void {
    const { g } = this, { time, every, length, width } = SPELLS.firewall;
    this.walls = this.walls.filter((w) => {
      w.age += dt;
      w.beat -= dt;
      const left = time - w.age, size = Math.min(1, w.age * 6, left * 2.5);
      if (left <= 0) { for (const f of w.flames) f.destroy(); return false; }
      w.flames.forEach((f, i) => {
        f.setFrame(`f${Math.floor(w.age * 11 + i * 1.7) % 4}`).setScale(scaleOf('flame-wall') * size, scaleOf('flame-wall') * size * (1 + Math.sin(w.age * 9 + i * 2) * 0.1));
        if (Math.random() < dt * 1.5) g.fx.burst('ember', f.x, f.y - 10, 1);
      });
      const inside = (x: number, y: number, reach: number): boolean => {
        const dx = x - w.x, dy = y - w.y, cos = Math.cos(w.angle), sin = Math.sin(w.angle);
        return Math.abs(dx * cos + dy * sin) < length / 2 + 4 && Math.abs(dy * cos - dx * sin) < reach;
      };
      for (const p of g.shots.list) {
        if (p.fromPlayer || p.dead || !inside(p.x, p.y + 5, width)) continue;
        p.dead = true;
        g.fx.burst('ember', p.x, p.y, 8);
      }
      if (w.beat > 0) return true;
      w.beat = every;
      for (const e of g.enemies) {
        if (e.dead || !e.vulnerable || !inside(e.x, e.y - 3, width + e.radius)) continue;
        e.ignite();
        g.player.strike(e, w.damage, Math.random() * 6.28, 0, false, false, true);
      }
      return true;
    });
  }

  // --- Stone Eye ---------------------------------------------------------------

  eye(x: number, y: number, damage: number): void {
    const { g } = this;
    this.eyes.push({ x, y, age: 0, damage, wait: 0.5, image: g.add.image(x, y + 1, 'stone-eye', 'f0').setOrigin(0.5, 1).setScale(scaleOf('stone-eye')).setDepth(y) });
    g.fx.burst('stone', x, y - 6, 18);
    g.shake('thud');
    sfx.stoneeye();
  }

  private watch(dt: number): void {
    const { g } = this, { time, every, range, speed } = SPELLS.stoneEye;
    this.eyes = this.eyes.filter((e) => {
      e.age += dt;
      e.wait -= dt;
      const left = time - e.age, from = e.y - 15;
      if (left <= 0) { g.fx.burst('stone', e.x, e.y - 10, 20); e.image.destroy(); return false; }
      const target = g.enemiesNear(e.x, from, range).find((f) => f.vulnerable && !f.asleep && g.grid.lineClear(e.x, e.y - 3, f.x, f.y - 3, 2, true));
      if (target && e.wait <= 0) {
        e.wait = every;
        const a = Math.atan2(target.cy - from, target.x - e.x);
        g.shots.add({ x: e.x + Math.cos(a) * 9, y: from + Math.sin(a) * 9, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, fromPlayer: true, look: 'eye-bolt', damage: e.damage, pierce: false, knockback: 40 });
        g.fx.flare('eye-mist', e.x, from, 0.25, { scale: 0.8 });
        sfx.eyebolt();
      }
      const frame = e.age < 0.25 || left < 0.25 ? EYE.shut : !target || e.age < 0.45 ? EYE.half : e.wait > every - 0.12 ? EYE.flash : EYE.open;
      e.image.setFrame(`f${frame}`).setY(e.y + 1 + Math.max(0, 0.2 - e.age) * 60);
      return true;
    });
  }

  // --- Soul Chain ----------------------------------------------------------------

  chainUp(): void {
    this.unchain();
    this.chain = { left: SPELLS.soulChain.time, bound: [], links: [], rings: [] };
    sfx.soulchain();
  }

  private unchain(): void {
    for (const part of [...(this.chain?.links ?? []), ...(this.chain?.rings ?? [])]) part.destroy();
    this.chain = null;
  }

  /** Links with nobody to hold catch whoever turns up later. */
  private bind(dt: number): void {
    const { g, chain } = this, { count } = SPELLS.soulChain;
    if (!chain) return;
    chain.left -= dt;
    chain.bound = chain.bound.filter((e) => !e.dead && g.enemies.includes(e));
    if (chain.left <= 0) return this.unchain();
    if (chain.bound.length < count) {
      const me = g.player, [next] = g.enemies.filter((e) => !e.dead && e.vulnerable && !chain.bound.includes(e)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
      if (next) {
        chain.bound.push(next);
        g.fx.nova(next.x, next.cy, 20, LINK);
      }
    }
    while (chain.rings.length < count) chain.rings.push(g.add.image(0, 0, 'shackle').setScale(scaleOf('shackle')));
    while (chain.links.length < count) chain.links.push(g.add.tileSprite(0, 0, 8, 5, 'soul-chain').setOrigin(0, 0.5).setTileScale(scaleOf('soul-chain')).setDepth(9035));
    const { bound } = chain, fade = Math.min(1, chain.left * 2), n = bound.length;
    chain.rings.forEach((ring, i) => {
      const e = bound[i];
      ring.setVisible(!!e);
      if (e) ring.setPosition(e.x, e.y - 4).setDepth(e.y + 0.2).setAlpha(fade * (0.8 + Math.sin(this.clock * 8 + i) * 0.2));
    });
    // Two are joined by one chain, three stand in a circle
    chain.links.forEach((link, i) => {
      const a = bound[i], b = bound[(i + 1) % Math.max(1, n)], shown = n > 1 && i < (n === 2 ? 1 : n);
      link.setVisible(shown);
      if (!shown) return;
      const x0 = a.x, y0 = a.y - 4, x1 = b.x, y1 = b.y - 4;
      link.setPosition(x0, y0).setSize(Math.max(4, Math.hypot(x1 - x0, y1 - y0)), 5).setRotation(Math.atan2(y1 - y0, x1 - x0)).setAlpha(fade * 0.85);
      link.tilePositionX = this.clock * 30;
    });
  }

  /** Somebody has been hurt: whoever hangs on the same chain feels it, and loose links pull harder. */
  shared(e: Foe, dealt: number): void {
    const { chain } = this, { count, share, loose } = SPELLS.soulChain;
    if (!chain?.bound.includes(e)) return;
    const free = count - chain.bound.length;
    for (const other of [...chain.bound]) {
      const pain = dealt * (other === e ? loose * free : share);
      if (pain > 0 && !other.dead) other.drain(pain, '#9fb6ff', 'soul');
    }
  }

  /** The ghost of the Ring of Echoes: there is only one chain and one double, so they stay longer. */
  prolong(id: 'soulChain' | 'double', share: number): void {
    if (id === 'double') this.double?.stay(SPELLS.double.time * share);
    else if (this.chain) this.chain.left += SPELLS.soulChain.time * share;
    else { this.chainUp(); this.chain!.left = SPELLS.soulChain.time * share; }
  }

  // --- Undo --------------------------------------------------------------------------

  private remember(): void {
    const { g, past } = this, p = g.player, last = past[past.length - 1];
    if (p.dead || (last && this.clock - last.t < TICK)) return;
    // Nobody wants to come back in the middle of a jump or over a pit
    if (!p.dodging && g.canStand(p.x, p.y)) past.push({ t: this.clock, x: p.x, y: p.y, hp: p.hp, armor: p.armor });
    while (past.length && this.clock - past[0].t > SPELLS.undo.back) past.shift();
  }

  /** The hero goes back to where they were a few seconds ago, with the health they had. */
  undo(): void {
    const { g, past } = this, p = g.player, then = past[0];
    sfx.undo();
    g.fx.flare('undo-clock', p.x, p.cy, 0.6, { from: 0.1 });
    if (!then) return;
    for (const { x, y } of past.filter((_, i) => i % 3 === 0)) g.fx.burst('soul', x, y - 8, 2);
    p.hp = Math.max(p.hp, Math.min(then.hp, p.maxHp));
    p.armor = Math.max(p.armor, then.armor);
    p.blinkTo(then.x, then.y, SPELLS.undo.invulnerable);
    g.fx.flare('undo-clock', then.x, then.y - 8, 0.8, { scale: 1.1, from: 0.1 });
    g.fx.nova(then.x, then.y - 8, 34, 0xffcf5a);
    this.past = [];
  }

  // --- Hallucination -------------------------------------------------------------------

  /** The most dangerous enemy becomes a rat. A boss is too sure of itself for that and only gets dizzy. */
  hallucinate(share = 1): void {
    const { g } = this, time = SPELLS.hallucination.time * share, dizzy = SPELLS.hallucination.dizzy * share;
    sfx.hallucination();
    const cost = (e: Enemy) => ENEMIES[e.kind].cost * 1000 + e.hp;
    const [worst] = g.enemies.filter((e): e is Enemy => e instanceof Enemy && e.kind !== 'mimic' && !e.dead && e.vulnerable).sort((a, b) => cost(b) - cost(a));
    if (!worst) {
      for (const e of g.enemies) { e.daze(dizzy, dizzy); g.fx.flare('smoke-ring', e.x, e.cy, 0.7, { scale: 1.3, turn: 40 }); }
      return;
    }
    g.fx.flare('smoke-ring', worst.x, worst.cy, 0.6, { turn: 40 });
    g.fx.burst('violet', worst.x, worst.cy, 26);
    g.enemies = g.enemies.filter((e) => e !== worst);
    worst.vanish(true);
    g.enemies.push(new SpellRat(g, worst, time));
  }

  // --- Double ----------------------------------------------------------------------------

  copy(damage: number): void {
    this.double?.destroy();
    this.double = new Double(this.g, damage);
    this.g.fx.burst('soul', this.double.x, this.double.cy, 20);
    sfx.double();
  }

  private burstDouble(): void {
    const { g } = this, { x, cy, damage } = this.double!, { radius, knockback } = SPELLS.double;
    this.double!.destroy();
    this.double = null;
    g.fx.flare('double-burst', x, cy, 0.4, { scale: 1.5 });
    g.fx.nova(x, cy, radius, 0x5fe0c4);
    g.fx.burst('soul', x, cy, 26);
    g.shake('thud');
    sfx.explosion('spells');
    for (const e of g.enemiesNear(x, cy, radius)) g.player.strike(e, damage, Math.atan2(e.cy - cy, e.x - x), knockback, true);
    g.breach(x, cy);
  }

  light(L: Lighting, time: number): void {
    for (const w of this.walls) w.flames.forEach((f, i) => { if (i % 2 === 0) L.add(f.x, f.y - 8, 'torch', Math.min(1, w.age * 5) * (0.6 + Math.sin(time * 11 + i) * 0.06)); });
    for (const e of this.eyes) L.add(e.x, e.y - 14, 'torch', 0.55);
    for (const e of this.chain?.bound ?? []) L.add(e.x, e.cy, 'small', 0.7);
    if (this.double) L.add(this.double.x, this.double.cy, 'torch', 0.6);
  }
}

/** Looks like the hero and gets in the way. At the end of its time it explodes. */
class Double implements Prey {
  readonly slack = 0;
  readonly x: number; readonly y: number;
  private image: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private left: number = SPELLS.double.time;
  private shaken = 0;

  constructor(private g: GameScene, readonly damage: number) {
    const { sprite, x, y } = g.player;
    this.x = x;
    this.y = y;
    this.shadow = g.add.image(x, y, 'shadow').setDepth(6);
    this.image = g.add.image(x, y + 1, sprite.texture.key, 'f0').setOrigin(sprite.originX, sprite.originY).setScale(sprite.scaleX, sprite.scaleY).setFlipX(sprite.flipX).setDepth(y - 0.2).setTint(0x9ff0ff);
  }

  get cy(): number { return this.y - 8; }

  hurt(): boolean {
    if (this.shaken > 0) return false;
    this.shaken = 0.3;
    sfx.block('spells');
    this.g.fx.burst('soul', this.x, this.cy, 10);
    return true;
  }

  stay(time: number): void { this.left += time; }

  /** False when its time is up. */
  update(dt: number): boolean {
    this.left -= dt;
    this.shaken -= dt;
    // The closer to the end, the faster it flickers
    const beat = Math.sin(this.left * (this.left < 1.2 ? 40 : 9));
    this.image.setAlpha(0.72 + beat * 0.16).setX(this.x + (this.shaken > 0 ? Math.sin(this.shaken * 70) * 1.6 : 0));
    return this.left > 0;
  }

  destroy(): void {
    this.image.destroy();
    this.shadow.destroy();
  }
}

/** An enemy that takes itself for a rat: it runs around, harms nobody and has no shield, no trick and no friends. */
class SpellRat extends Foe {
  private anim = 0;
  private way = Math.random() * 6.28;
  private turnT = 0;

  constructor(g: GameScene, private owner: Enemy, private left: number) {
    super(g, owner.kind as EnemyKind, owner.x, owner.y, { ...owner.body, radius: Math.max(6, owner.radius - 1), half: 4, tall: 5, top: 14, weight: 1.6 }, 'spell-rat');
    Object.assign(this, { maxHp: owner.maxHp, hp: owner.hp, barHp: owner.hp });
    this.shadow.setScale(0.8, 0.8);
  }

  protected get weakness(): number { return SPELLS.hallucination.weak; }

  protected think(dt: number): void {
    const p = this.g.player, near = Math.hypot(p.x - this.x, p.y - this.y) < 60;
    this.left -= dt;
    this.turnT -= dt;
    if (this.left <= 0) return this.wake();
    if (this.state === 'stun' || this.state === 'recover') { if (this.t <= 0) this.enter('move', 0); return; }
    if (this.turnT <= 0) {
      this.turnT = 0.35 + Math.random() * 0.5;
      this.way = near ? Math.atan2(this.y - p.y, this.x - p.x) + Math.random() * 1.6 - 0.8 : Math.random() * 6.28;
    }
    if (this.walk(dt, this.way, near ? 78 : 52)) this.way += 1.9;
    this.faceLeft = Math.cos(this.way) < 0;
  }

  /** It was only a dream. The wounds are real. */
  private wake(): void {
    const { g, owner } = this, { x, y } = this;
    this.dead = true;
    super.destroy();
    Object.assign(owner, { x, y, hp: this.hp, barHp: this.hp });
    owner.vanish(false);
    owner.daze(0.6);
    g.enemies.push(owner);
    g.fx.burst('violet', x, owner.cy, 20);
  }

  /** The body it left behind goes with it. */
  destroy(): void {
    super.destroy();
    this.owner.destroy();
  }

  protected draw(dt: number): void {
    this.anim += dt * 12;
    const { sprite } = this, hit = this.flashT > 0;
    sprite.setFrame(`f${this.moving ? 1 + (Math.floor(this.anim) % 3) : 0}`).setPosition(this.x, this.y + 1).setDepth(this.y).setFlipX(this.faceLeft);
    if (hit) sprite.setTint(0xffa0a0); else sprite.clearTint();
    if (this.left < 1.2) sprite.setAlpha(Math.sin(this.left * 34) > 0 ? 1 : 0.55);
    this.shadow.setPosition(this.x, this.y);
  }

  drawOverlay(gfx: Phaser.GameObjects.Graphics): void { this.healthBar(gfx, true); }
}
