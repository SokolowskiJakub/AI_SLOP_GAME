import type Phaser from 'phaser';
import { inWater } from '../art/decay';
import { DENSITY } from '../art/images';
import { FLOORS, type CritterKind } from '../data/floors';
import type { RoomKind } from '../world/dungeon';
import type { GameScene } from '../scenes/GameScene';
import { FLOOR, ROOM_W, TILE } from '../world/grid';

/** Above everything on the floor, under the darkness. */
const AIR = 8985;
/** The top of the north wall, where threads of spiders begin; where the rats run: the feet of the north and of the south wall, from corner to corner. */
const WEB_TOP = 14, LINES = [38, 222], CORNERS = [22, 458] as const;
/** Seconds before an animal that ran away dares to come back. */
const AWAY = [4, 11] as const;

const between = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A small animal. It never blocks the way, never hurts and cannot be hit. */
abstract class Critter {
  readonly image: Phaser.GameObjects.Image;
  here = false;
  private wait = 0;
  protected clock = Math.random() * 10;

  constructor(protected g: GameScene, readonly kind: CritterKind, depth: number) {
    this.image = g.add.image(0, 0, `life-${kind}`, 'f0').setScale(1 / DENSITY).setDepth(depth).setVisible(false);
  }

  /** calm: nobody fights in the room. */
  update(dt: number, calm: boolean): void {
    this.clock += dt;
    if (this.here) return this.live(dt, calm);
    this.wait -= dt;
    if (this.wait <= 0 && calm) this.enter();
  }

  enter(): void {
    this.here = this.arrive();
    this.image.setVisible(this.here);
    if (!this.here) this.wait = between(...AWAY);
  }

  protected leave(): void {
    this.here = false;
    this.wait = between(...AWAY);
    this.image.setVisible(false);
  }

  destroy(): void { this.image.destroy(); }

  /** Whether the hero is this close. */
  protected near(reach: number): boolean {
    return Math.hypot(this.g.player.x - this.image.x, this.g.player.y - this.image.y) < reach;
  }

  /** Finds a place to appear in; false if there is none now. */
  protected abstract arrive(): boolean;
  protected abstract live(dt: number, calm: boolean): void;
}

/** Runs along a wall, stops, sniffs and disappears in a hole in the corner as soon as somebody comes. */
class Rat extends Critter {
  private to = 0;
  private rest = 0;
  private scared = false;
  protected readonly pace = { walk: 52, flight: 135 };

  protected arrive(): boolean {
    const lines = LINES.filter((y) => !this.g.room.pits.some(([, r]) => r === Math.floor(y / TILE)));
    if (!lines.length) return false;
    const y = pick(lines);
    this.image.setOrigin(0.5, 1).setPosition(between(...CORNERS), y).setDepth(y - 1);
    this.scared = false;
    this.rest = between(0.5, 3);
    this.to = between(...CORNERS);
    return !this.near(90);
  }

  protected live(dt: number, calm: boolean): void {
    const { image } = this;
    if (!this.scared && (!calm || this.near(48))) {
      this.scared = true;
      this.to = CORNERS[image.x < this.g.player.x ? 0 : 1];
    }
    if (this.rest > 0 && !this.scared) {
      this.rest -= dt;
      image.setFrame('f0');
      if (Math.random() < dt * 0.5) image.toggleFlipX();
      return;
    }
    const way = this.to - image.x, step = (this.scared ? this.pace.flight : this.pace.walk) * dt;
    image.setFlipX(way < 0).setFrame(`f${1 + (Math.floor(this.clock * (this.scared ? 16 : 9)) % 3)}`);
    if (Math.abs(way) > step) { image.x += Math.sign(way) * step; return; }
    image.x = this.to;
    if (this.scared) return this.leave();
    this.rest = between(1, 4.5);
    this.to = between(...CORNERS);
  }
}

/** Lives in the fire, so it is even faster than a rat and leaves sparks behind. */
class Salamander extends Rat {
  protected readonly pace = { walk: 34, flight: 165 };

  protected live(dt: number, calm: boolean): void {
    super.live(dt, calm);
    if (this.here && Math.random() < dt * 2.5) this.g.fx.burst('ember', this.image.x, this.image.y - 3, 1);
  }
}

/** Circles around a flame; sometimes it sits down on the wall next to a torch. */
class Moth extends Critter {
  private home = { x: 0, y: 0, wall: false };
  private sits = 0;
  private wide = 1;

  protected arrive(): boolean {
    const homes = [...this.g.torches.map(({ sprite }) => ({ x: sprite.x, y: sprite.y - 10, wall: true })), ...this.g.props.flames.map((at) => ({ ...at, wall: false }))];
    if (!homes.length) return false;
    this.home = pick(homes);
    this.wide = between(0.7, 1.4);
    return true;
  }

  protected live(dt: number): void {
    const { image, home, wide } = this, t = this.clock * 1.6;
    if (this.sits > 0) { this.sits -= dt; image.setFrame('f0').setScale(1 / DENSITY); return; }
    const x = home.x + (Math.cos(t * 1.3) * 13 + Math.sin(t * 3.1) * 5) * wide, y = home.y + (Math.sin(t * 1.7) * 9 + Math.cos(t * 4.3) * 3) * wide;
    image.setPosition(x, y).setAngle(Math.sin(t * 2) * 25).setFrame('f1').setScale((0.35 + 0.65 * Math.abs(Math.sin(this.clock * 21))) / DENSITY, 1 / DENSITY);
    if (home.wall && y < 30 && Math.abs(x - home.x) > 8 && Math.random() < dt * 0.35) { this.sits = between(1.5, 5); image.setAngle(0); }
  }
}

/** Sleeps head down on the north wall and flies away when somebody wakes it. */
class Bat extends Critter {
  private flight: { side: number; y: number; t: number } | null = null;

  protected arrive(): boolean {
    const free: number[] = [];
    for (let c = FLOOR.c0; c <= FLOOR.c1; c++) {
      const x = (c + 0.5) * TILE;
      if (!this.g.grid.isSolid(c, FLOOR.r0) && Math.abs(x - ROOM_W / 2) > 44 && this.g.torches.every((torch) => Math.abs(torch.sprite.x - x) > 22)) free.push(x);
    }
    if (!free.length) return false;
    this.flight = null;
    this.image.setOrigin(0.5, 0).setPosition(pick(free), 12).setDepth(7).setFrame('f0').setAlpha(1).setFlipX(false);
    return !this.near(110);
  }

  protected live(dt: number, calm: boolean): void {
    const { image, flight } = this;
    if (!flight) {
      if (!calm || this.near(72) || Math.random() < dt * 0.03) {
        this.flight = { side: image.x < this.g.player.x ? -1 : 1, y: image.y + 8, t: 0 };
        image.setOrigin(0.5).setDepth(AIR);
      }
      return;
    }
    flight.t += dt;
    image.x += flight.side * (50 + Math.min(1, flight.t) * 75) * dt;
    image.y = flight.y + Math.sin(Math.min(1, flight.t / 0.9) * Math.PI) * 34 + Math.sin(flight.t * 9) * 5;
    image.setFrame(`f${[1, 2, 3, 2][Math.floor(flight.t * 15) % 4]}`);
    const edge = flight.side < 0 ? image.x : ROOM_W - image.x;
    image.setAlpha(Math.min(1, Math.max(0, edge / 24)));
    if (edge <= 0) this.leave();
  }
}

/** Crawls over the floor and flies away from under the feet. */
class Beetle extends Critter {
  private angle = 0;
  private flies = -1;

  protected arrive(): boolean {
    const c = Math.floor(between(FLOOR.c0, FLOOR.c1 + 1)), r = Math.floor(between(FLOOR.r0, FLOOR.r1 + 1));
    if (this.g.grid.isSolid(c, r)) return false;
    this.angle = between(0, Math.PI * 2);
    this.flies = -1;
    this.image.setPosition((c + 0.5) * TILE, (r + 0.5) * TILE).setDepth(6).setAlpha(1).setScale(1 / DENSITY);
    return !this.near(40);
  }

  protected live(dt: number, calm: boolean): void {
    const { image } = this;
    if (this.flies < 0) {
      if (!calm || this.near(26)) {
        this.flies = 0;
        this.angle = Math.atan2(image.y - this.g.player.y, image.x - this.g.player.x);
        image.setDepth(AIR);
        return;
      }
      this.angle += (Math.random() - 0.5) * dt * 9;
      const x = image.x + Math.cos(this.angle) * 9 * dt, y = image.y + Math.sin(this.angle) * 9 * dt;
      if (this.g.grid.solidAt(x + Math.cos(this.angle) * 5, y + Math.sin(this.angle) * 5)) this.angle += Math.PI * dt * 3;
      else image.setPosition(x, y);
      image.setRotation(this.angle).setFrame(`f${Math.floor(this.clock * 7) % 2}`);
      return;
    }
    this.flies += dt;
    // It opens its wing cases first
    if (this.flies < 0.18) { image.setRotation(this.angle).setFrame('f2'); return; }
    const up = this.flies - 0.18;
    image.setFrame('f3').setRotation(this.angle + Math.sin(this.clock * 40) * 0.2);
    image.x += Math.cos(this.angle) * 85 * dt;
    image.y += (Math.sin(this.angle) * 85 - 30) * dt;
    image.setScale((1 + up * 0.35) / DENSITY).setAlpha(Math.min(1, (1.2 - up) * 2));
    if (up > 1.2) this.leave();
  }
}

/** Swims in the flooded parts of the room and darts away from the hero. */
class Fish extends Critter {
  private angle = 0;
  private turn = 1;

  private swims(x: number, y: number): boolean {
    return inWater(x, y) && !this.g.grid.solidAt(x, y);
  }

  protected arrive(): boolean {
    this.angle = between(0, Math.PI * 2);
    this.image.setDepth(3).setAlpha(0.6);
    for (let i = 0; i < 30; i++) {
      const x = between(FLOOR.c0 * TILE, (FLOOR.c1 + 1) * TILE), y = between(FLOOR.r0 * TILE, (FLOOR.r1 + 1) * TILE);
      // Not in a puddle smaller than the fish
      if (![[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].every(([dx, dy]) => this.swims(x + dx, y + dy))) continue;
      this.image.setPosition(x, y);
      return true;
    }
    return false;
  }

  protected live(dt: number): void {
    const { image } = this, scared = this.near(38), speed = scared ? 62 : 13;
    if (scared) {
      const off = Math.atan2(image.y - this.g.player.y, image.x - this.g.player.x) - this.angle;
      this.angle += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, dt * 7);
    } else this.angle += Math.sin(this.clock * 0.9) * dt * 0.8;
    const dx = Math.cos(this.angle), dy = Math.sin(this.angle);
    const step = speed * dt;
    // The next step has to be wet as well: there may be a strip of dry floor between two pools
    if (this.swims(image.x + dx * 10, image.y + dy * 10) && this.swims(image.x + dx * step, image.y + dy * step)) {
      image.x += dx * step;
      image.y += dy * step;
      if (Math.random() < dt) this.turn = pick([-1, 1]);
    } else this.angle += this.turn * dt * 4;
    image.setRotation(this.angle).setFrame(`f${[0, 1, 3, 1][Math.floor(this.clock * (scared ? 16 : 5)) % 4]}`);
  }
}

/** Walks slowly with a small bell on its back and hides in it from everybody. */
class Crab extends Critter {
  private side = 1;
  private hides = 0;

  protected arrive(): boolean {
    const c = Math.floor(between(FLOOR.c0, FLOOR.c1 + 1)), r = pick([FLOOR.r0, FLOOR.r1, FLOOR.r1 - 1]);
    if (this.g.grid.isSolid(c, r) || Math.abs(c - 14.5) < 4) return false;
    this.side = pick([-1, 1]);
    this.image.setOrigin(0.5, 1).setPosition((c + 0.5) * TILE, (r + 1) * TILE - 2).setDepth((r + 1) * TILE - 3);
    return true;
  }

  protected live(dt: number, calm: boolean): void {
    const { image } = this;
    if (!calm || this.near(40)) this.hides = 1.6;
    this.hides -= dt;
    if (this.hides > 0) { image.setFrame('f3'); return; }
    // A few steps, then a rest
    if (Math.sin(this.clock * 0.8) < -0.1) { image.setFrame('f0'); return; }
    const x = image.x + this.side * 6 * dt;
    if (this.g.grid.solidAt(x + this.side * 8, image.y - 3) || Math.random() < dt * 0.05) this.side = -this.side;
    else image.x = x;
    image.setFlipX(this.side < 0).setFrame(`f${1 + (Math.floor(this.clock * 4) % 2)}`);
  }
}

/** Sits, puffs up and leaps to another place; from the hero it leaps away. */
class Frog extends Critter {
  private rest = 0;
  private hop = { t: 0, x0: 0, y0: 0, x1: 0, y1: 0 };

  protected arrive(): boolean {
    const c = Math.floor(between(FLOOR.c0, FLOOR.c1 + 1)), r = Math.floor(between(FLOOR.r0 + 1, FLOOR.r1 + 1));
    if (this.g.grid.isSolid(c, r)) return false;
    this.hop.t = 0;
    this.rest = between(0.3, 3);
    this.image.setOrigin(0.5, 1).setPosition((c + 0.5) * TILE, (r + 0.8) * TILE).setDepth((r + 0.8) * TILE).setFlipX(Math.random() < 0.5);
    return !this.near(40);
  }

  protected live(dt: number): void {
    const { image, hop } = this, time = 0.36;
    if (hop.t > 0) {
      hop.t -= dt;
      const q = 1 - Math.max(0, hop.t) / time, y = hop.y0 + (hop.y1 - hop.y0) * q;
      image.setPosition(hop.x0 + (hop.x1 - hop.x0) * q, y - Math.sin(q * Math.PI) * 11).setDepth(y).setFrame(`f${q < 0.5 ? 2 : 3}`);
      if (hop.t <= 0) this.rest = between(1.2, 5);
      return;
    }
    const scared = this.near(30);
    this.rest -= dt;
    // Now and then it puffs up its throat
    image.setFrame(`f${Math.sin(this.clock * 2.4) > 0.75 ? 1 : 0}`);
    if (this.rest > 0 && !scared) return;
    const a = scared ? Math.atan2(image.y - this.g.player.y, image.x - this.g.player.x) + between(-0.7, 0.7) : between(0, Math.PI * 2), far = between(18, 32);
    const x = image.x + Math.cos(a) * far, y = image.y + Math.sin(a) * far * 0.8;
    if (this.g.grid.boxHits(x, y - 3, 5, 3) || !this.g.grid.lineClear(image.x, image.y - 3, x, y - 3, 3)) { this.rest = 0.1; return; }
    this.hop = { t: time, x0: image.x, y0: image.y, x1: x, y1: y };
    image.setFlipX(x < image.x);
  }
}

/** Comes down from the vault on a thread by the north wall, hangs there for a while and climbs back; when somebody comes it is gone at once. */
class Spider extends Critter {
  private thread = this.g.add.image(0, WEB_TOP, 'px').setOrigin(0.5, 0).setTint(0xc9c4d2).setAlpha(0.45).setDepth(AIR).setVisible(false);
  private low = 0;
  private rest = 0;
  private up = false;

  protected arrive(): boolean {
    this.image.setPosition(Math.round(between(...CORNERS)), WEB_TOP);
    this.low = between(38, 78);
    this.rest = between(3, 9);
    this.up = false;
    const crowded = this.g.critters.list.some((other) => other !== this && other.here && other.kind === this.kind && Math.abs(other.image.x - this.image.x) < 70);
    return !crowded && !this.near(110);
  }

  protected live(dt: number, calm: boolean): void {
    const { image, thread } = this, scared = !calm || Math.hypot(this.g.player.x - image.x, this.g.player.cy - image.y) < 50;
    this.up ||= scared || this.rest <= 0;
    const moving = this.up || image.y < this.low;
    if (moving) image.y = this.up ? image.y - (scared ? 130 : 22) * dt : Math.min(this.low, image.y + 17 * dt);
    else this.rest -= dt;
    image.setFrame(scared ? 'f2' : moving && Math.floor(this.clock * 5) % 2 ? 'f1' : 'f0').setAngle(moving ? 0 : Math.sin(this.clock * 1.6) * 7);
    thread.setVisible(true).setPosition(image.x, WEB_TOP).setDisplaySize(0.5, Math.max(1, image.y - WEB_TOP - 5));
    if (image.y > WEB_TOP) return;
    thread.setVisible(false);
    this.leave();
  }

  override destroy(): void { super.destroy(); this.thread.destroy(); }
}

const KINDS: Record<CritterKind, new (g: GameScene, kind: CritterKind, depth: number) => Critter> = { rat: Rat, moth: Moth, bat: Bat, beetle: Beetle, fish: Fish, crab: Crab, frog: Frog, spider: Spider, salamander: Salamander };
type Animals = Partial<Record<CritterKind, readonly [number, number]>>;
/** Rooms with animals of their own. */
const GUESTS: Partial<Record<RoomKind, Animals>> = { witch: { frog: [2, 4], rat: [1, 2], moth: [1, 2] }, cleric: { moth: [2, 3] } };
/** Only hidden rooms are quiet enough for spiders. */
const SPIDERS = [1, 3] as const;

/**
 * Small animals in the background. Those on the floor flee from the hero and from any fight, so in a fight nobody takes them for enemies;
 * they come back some time after the room is quiet. They are only a look and use no luck of the seed.
 */
export class Critters {
  list: Critter[] = [];

  constructor(private g: GameScene) {}

  /** Lets the animals of this floor into the room. In rooms somebody looks after there are only moths, in the arena of a boss nothing. */
  fill(): void {
    this.clear();
    const { room } = this.g, tidy = room.kind === 'armory' || room.kind === 'shop' || room.theme === 'grimoire';
    if (room.kind === 'final') return;
    const animals: Animals = GUESTS[room.kind] ?? { ...FLOORS[this.g.floor].animals, ...(room.kind === 'secret' ? { spider: SPIDERS } : {}) };
    for (const [kind, [fewest, most]] of Object.entries(animals) as [CritterKind, [number, number]][]) {
      if (tidy && kind !== 'moth') continue;
      for (let i = Math.floor(between(fewest, most + 1)); i > 0; i--) {
        const critter = new KINDS[kind](this.g, kind, AIR);
        // A few tries, because a place may be taken or too close to the hero
        for (let tries = 0; tries < 6 && !critter.here; tries++) critter.enter();
        this.list.push(critter);
      }
    }
  }

  clear(): void {
    for (const critter of this.list) critter.destroy();
    this.list = [];
  }

  update(dt: number): void {
    const calm = this.g.room.cleared;
    for (const critter of this.list) critter.update(dt, calm);
  }
}
