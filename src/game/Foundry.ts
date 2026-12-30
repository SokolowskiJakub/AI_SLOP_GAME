import type Phaser from 'phaser';
import { BANK, bankFrame, BANKS, POOL, STREAM } from '../art/banks';
import { furnaceDoors } from '../art/decay';
import { DENSITY } from '../art/images';
import { area } from '../art/pixels';
import { sfx } from '../core/sfx';
import { CHANNEL, VENT } from '../data/balance';
import type { Culprit } from '../data/culprits';
import type { GameScene } from '../scenes/GameScene';
import { course, spouts, type Reach } from '../world/channels';
import { COLS, FLOOR, ROWS, TILE } from '../world/grid';
import type { Foe } from './Foe';
import { Heat, heatAt } from './Heat';
import type { Lighting } from './Lighting';

/** Seconds from an empty channel to the first glow, and then as long as each state lasts. */
interface Timing { dry: number; warn: number; hot: number; crust: number; front: number; damage: number }
/** A piece of the bank, one of its shapes, and the part of a side that is left between round corners. */
interface Edge { image: Phaser.GameObjects.Image; shape: number; crop?: [from: number, length: number] }
interface Cell extends Reach { image: Phaser.GameObjects.TileSprite; hot: boolean; banks: Edge[]; glowing?: boolean }
/** A lion head in the wall, the metal that runs out of it and what piles up below. The first tile of the channel tells how hot it is. */
interface Mouth { x: number; image: Phaser.GameObjects.Image; stream: Phaser.GameObjects.Image; pool: Phaser.GameObjects.Image; under: Cell; glow: Phaser.GameObjects.Image }
/** Molten metal on its way: through the channels of a room again and again, or once across the hall of the Bellfounder. */
interface Stream {
  by: Culprit;
  cells: Cell[];
  /** The number of the last tile on its way. */
  far: number;
  time: Timing;
  age: number;
  once: boolean;
  /** What glows before the metal comes. */
  heat: Heat;
  /** The shadow of the rails in an empty channel. */
  rim: Phaser.GameObjects.Graphics;
  mouths: Mouth[];
  /** A ladle on chains instead of a lion. */
  ladle?: { x: number; image: Phaser.GameObjects.Image };
  /** What to do when the metal has set. */
  done?: () => void;
}
type Phase = 'shut' | 'weak' | 'strong' | 'blow';
interface Vent { x: number; y: number; phase: Phase; t: number; puff: number; image: Phaser.GameObjects.Image }

/** Everything lies on the slabs, under the furniture and whoever walks there. */
const DEPTH = 4;
/** How fast the metal flows, in world pixels per second, and how long a tile needs to fill. */
const SPEED = 26, FILL = 0.09;
/** The next state of a vent. */
const NEXT: Record<Phase, Phase> = { shut: 'weak', weak: 'strong', strong: 'blow', blow: 'shut' };
const FRAME: Record<Phase, string> = { shut: 'f0', weak: 'f1', strong: 'f2', blow: 'f3' };
/** Seconds between two clouds of steam, and how far from the middle of the grate they rise. */
const PUFF = 0.11, GRATE = 9;
/** Upper edge of the lion heads, and how far below it the metal comes out. */
const MOUTH = 11.5, LIP = 13.5;
/** Drops of metal and sparks per second just before it comes. */
const DRIPS = 16, SPARKS = 26;
/** The lowest point of a ladle, how far above it waits, and how far beside its middle the metal runs out. */
const LADLE = { low: 46, up: 58, lip: 14.5 };

const between = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);

/** What makes the Foundry dangerous: channels with molten metal and vents with steam. Both rest as soon as the fight is over. */
export class Foundry {
  private streams: Stream[] = [];
  vents: Vent[] = [];
  /** Tiles with bright metal at this moment, and all those it flows through. */
  private molten = new Uint8Array(COLS * ROWS);
  private bed = new Uint8Array(COLS * ROWS);
  private burned = new WeakMap<Foe, number>();
  private doors: number[] = [];
  private clock = 0;

  constructor(private g: GameScene) {}

  clear(): void {
    for (const s of this.streams) this.drop(s);
    for (const v of this.vents) v.image.destroy();
    this.streams = [];
    this.vents = [];
    this.molten.fill(0);
  }

  /** Puts the channels and vents of the current room in their places. */
  build(): void {
    this.clear();
    const { room, floor } = this.g, { channels = [], vents = [] } = room;
    this.doors = furnaceDoors(room, floor + 1);
    if (channels.length) {
      const stream = this.add('metal', course(channels), CHANNEL, false);
      stream.age = CHANNEL.dry * (0.25 + Math.random() * 0.4);
      stream.mouths = spouts(channels).map((x) => this.mouth(x, stream.cells));
    }
    this.vents = vents.map(([c, r]) => {
      const x = (c + 0.5) * TILE, y = (r + 0.5) * TILE;
      return { x, y, phase: 'shut', t: 1 + between(VENT.shut) * Math.random(), puff: 0, image: this.g.add.image(x, y, 'vent', 'f0').setScale(1 / DENSITY).setDepth(DEPTH) };
    });
  }

  private mouth(x: number, cells: Cell[]): Mouth {
    const put = (key: string, y: number, depth: number, frame?: string) => this.g.add.image(x, y, key, frame).setOrigin(0.5, 0).setScale(1 / DENSITY).setDepth(depth);
    const first = cells.filter(({ d, c }) => !d && Math.abs((c + 0.5) * TILE - x) < TILE * 2), wide = Math.min(POOL.widths.length, first.length);
    // The metal covers the chin of the lion, and the stream falls on the metal
    return {
      x, under: first[0], image: put('spout', MOUTH, DEPTH + 0.62), glow: put('spout-pour', MOUTH, DEPTH + 0.63).setCrop(0, 0, 99, LIP * DENSITY).setVisible(false),
      pool: put(`metal-pool-${wide}`, FLOOR.r0 * TILE - POOL.up / DENSITY, DEPTH + 0.64, 'f0').setVisible(false), stream: put('metal-stream', MOUTH + LIP, DEPTH + 0.66, 'f0').setVisible(false),
    };
  }

  private add(by: Culprit, way: Reach[], time: Timing, once: boolean, done?: () => void): Stream {
    const { add } = this.g, taken = new Set(way.map(({ c, r }) => r * COLS + c)), rim = add.graphics().setDepth(DEPTH + 0.5);
    const cells = way.map((reach): Cell => ({
      ...reach, hot: false, banks: this.banks(reach, taken, once),
      image: add.tileSprite(reach.c * TILE, reach.r * TILE, TILE, TILE, 'metal').setOrigin(0).setTileScale(1 / DENSITY).setDepth(DEPTH).setVisible(false),
    }));
    // The bank throws a shadow into the channel, deepest under its upper edge
    for (const { c, r } of way) {
      const x = c * TILE, y = r * TILE, edge = (dc: number, dr: number) => !taken.has((r + dr) * COLS + c + dc);
      if (edge(0, -1)) rim.fillStyle(0x0a0608, 0.85).fillRect(x, y, TILE, 2).fillStyle(0x0a0608, 0.4).fillRect(x, y + 2, TILE, 2);
      if (edge(0, 1)) rim.fillStyle(0x0a0608, 0.7).fillRect(x, y + TILE - 1, TILE, 1);
      if (edge(-1, 0)) rim.fillStyle(0x0a0608, 0.75).fillRect(x, y, 1.5, TILE);
      if (edge(1, 0)) rim.fillStyle(0x0a0608, 0.75).fillRect(x + TILE - 1.5, y, 1.5, TILE);
    }
    const far = Math.max(0, ...way.map(({ d }) => d)), stream: Stream = { by, cells, far, time, age: 0, once, rim, mouths: [], done, heat: new Heat(this.g, way, far, once, DEPTH + 0.3) };
    this.streams.push(stream);
    return stream;
  }

  /** The banks of one tile: a crust on a bare floor, the inside of the rails in a channel. */
  private banks({ c, r }: Reach, taken: ReadonlySet<number>, bare: boolean): Edge[] {
    const out: Edge[] = [], free = (dc: number, dr: number) => !taken.has((r + dr) * COLS + c + dc), cx = (c + 0.5) * TILE, cy = (r + 0.5) * TILE, half = TILE / 2;
    const put = (key: string, x: number, y: number, angle: number, ox: number, oy: number, crop?: Edge['crop']) =>
      out.push({ shape: c * 7 + r * 13 + angle / 90, crop, image: this.g.add.image(x, y, key, 'f0').setOrigin(ox, oy).setAngle(angle).setScale(1 / DENSITY).setDepth(DEPTH + 0.6).setVisible(false) });
    // From the upper side clockwise; each one is the upper side turned around the middle of the tile
    for (const [i, [dx, dy]] of ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).entries()) {
      const [ax, ay] = [-dy, dx], before = free(-ax, -ay), after = free(ax, ay), here = free(dx, dy);
      // A round corner takes the place of the end of a side
      const from = bare && before ? BANK.round : 0, length = BANK.side - from - (bare && after ? BANK.round : 0);
      // Channels run on under the walls
      if (here && (bare || (r + dy >= FLOOR.r0 && r + dy <= FLOOR.r1 && c + dx >= FLOOR.c0 && c + dx <= FLOOR.c1))) put(BANKS.side, cx + dx * half, cy + dy * half, i * 90, 0.5, BANK.out / (BANK.out + BANK.into), [from, length]);
      const x = cx + (dx - ax) * half, y = cy + (dy - ay) * half;
      if (bare && here && before) put(BANKS.corner, x, y, i * 90, BANK.out / (BANK.out + BANK.round), BANK.out / (BANK.out + BANK.round));
      if (!here && !before && free(dx - ax, dy - ay)) put(BANKS.notch, x, y, i * 90, 0, 0);
    }
    return out;
  }

  private drop(s: Stream): void {
    for (const cell of s.cells) this.wipe(cell);
    for (const { image, stream, pool, glow } of s.mouths) for (const o of [image, stream, pool, glow]) o.destroy();
    s.heat.destroy();
    s.ladle?.image.destroy();
    s.rim.destroy();
  }

  private wipe({ image, banks }: Cell): void {
    image.destroy();
    for (const bank of banks) bank.image.destroy();
  }

  /** Pours metal once across the room, from the top wall down in two columns; it flows around whatever stands there. */
  pour(by: Culprit, c: number, time: Omit<Timing, 'dry' | 'front'>, done?: () => void): void {
    const way: Reach[] = [];
    for (const x of [c, c + 1]) for (let r = FLOOR.r0; r <= FLOOR.r1; r++) if (!this.g.grid.isSolid(x, r)) way.push({ c: x, r, d: r - FLOOR.r0, dx: 0, dy: 1 });
    const stream = this.add(by, way, { ...time, dry: 0, front: CHANNEL.front }, true, done), x = (c + 1) * TILE;
    stream.rim.setVisible(false);
    stream.ladle = { x, image: this.g.add.image(x + LADLE.lip, LADLE.low - LADLE.up, 'ladle').setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(8980) };
  }

  /** Nobody holds the ladles any more: what has not come down stays up there, and the rest sets at once. */
  halt(): void {
    this.streams = this.streams.filter((s) => {
      const { dry, warn, hot, front } = s.time, start = dry + warn;
      if (!s.once) return true;
      if (s.age < start) { this.drop(s); return false; }
      s.cells = s.cells.filter((cell) => { const there = s.age >= start + cell.d * front; if (!there) this.wipe(cell); return there; });
      s.age = Math.max(s.age, start + hot + s.far * front);
      return true;
    });
    this.molten.fill(0);
  }

  /** Whether bright metal covers this place. */
  scalds(x: number, y: number): boolean {
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    return c >= 0 && r >= 0 && c < COLS && r < ROWS && this.molten[r * COLS + c] > 0;
  }

  get flowing(): boolean { return this.molten.includes(1); }

  update(dt: number): void {
    this.clock += dt;
    this.molten.fill(0);
    this.bed.fill(0);
    this.streams = this.streams.filter((s) => {
      if (this.run(s, dt)) return true;
      this.drop(s);
      return false;
    });
    for (const v of this.vents) this.blow(v, dt);
    if (this.flowing) this.burn(dt);
  }

  /** Tells whether the stream goes on. */
  private run(s: Stream, dt: number): boolean {
    const { dry, warn, hot, crust, front } = s.time, start = dry + warn, end = start + hot + s.far * front, before = s.age;
    s.age += dt;
    // After a fight what flows may cool down, but nothing new comes
    if (this.g.room.cleared && !s.once && s.age < start) { s.age = Math.min(before, dry); this.rest(s); return true; }
    if (before < dry && s.age >= dry) sfx.warn('world');
    if (before < start && s.age >= start) { sfx.metalflow(); for (const { x } of s.mouths) this.g.fx.burst('metal', x, 2 * TILE + 2, 10); }
    if (before < end && s.age >= end) sfx.metalset();
    if (s.ladle) {
      const down = Math.min(1, s.age / (start * 0.6), (end + crust - s.age) / 0.7), tips = s.age >= start - 0.06 && s.age < start + hot;
      s.ladle.image.setTexture(tips ? 'ladle-pour' : 'ladle').setY(LADLE.low - LADLE.up * (1 - down) ** 2 + (tips ? 4 : 0));
      if (tips && Math.random() < dt * 24) this.g.fx.burst('metal', s.ladle.x, LADLE.low, 1);
    }
    this.warm(s, dt);
    for (const cell of s.cells) {
      if (s.age >= dry && s.age < end) this.bed[cell.r * COLS + cell.c] = 1;
      this.show(s, cell, s.age - start - cell.d * front);
    }
    for (const m of s.mouths) this.pile(m, s.age >= start && s.age < start + hot);
    if (s.age < end + crust) return true;
    s.done?.();
    if (s.once) return false;
    s.age = 0;
    return true;
  }

  /** How much of the warning is behind, from 0 to 1. */
  private warned({ age, time: { dry, warn } }: Stream): number { return Math.max(0, Math.min(1, (age - dry) / warn)); }

  /** Before the metal comes, its way gets hot, sparks rise from it, and the first drops fall out of the mouths. */
  private warm(s: Stream, dt: number): void {
    const q = this.warned(s), soon = q > 0 && q < 1;
    s.heat.show(q, this.clock);
    for (const { x, glow } of s.mouths) {
      glow.setVisible(soon).setAlpha(Math.min(1, q * 1.4));
      if (soon && Math.random() < dt * DRIPS * q) this.g.fx.burst('metal', x, MOUTH + LIP + 1, 1);
    }
    if (!soon || Math.random() >= dt * SPARKS * q) return;
    const { c, r, d } = s.cells[Math.floor(Math.random() * s.cells.length)];
    if (heatAt(q, d / (s.far + 1)) > 0.5) this.g.fx.burst('ember', (c + Math.random()) * TILE, (r + Math.random()) * TILE, 1);
  }

  private rest(s: Stream): void {
    s.heat.show(0, 0);
    for (const m of s.mouths) m.glow.setVisible(false);
    for (const cell of s.cells) { cell.hot = false; cell.image.setVisible(false); for (const bank of cell.banks) bank.image.setVisible(false); }
    for (const m of s.mouths) this.pile(m, false);
  }

  /** The metal under a mouth has the state of the tile in front of it. */
  private pile({ image, stream, pool, under }: Mouth, runs: boolean): void {
    image.setTexture(runs ? 'spout-pour' : 'spout');
    stream.setVisible(runs).setFrame(`f${Math.floor(this.clock * 11) % STREAM.frames}`);
    pool.setVisible(under.image.visible).setAlpha(under.image.alpha).setFrame(under.hot ? 'f0' : 'f1');
  }

  /** t: seconds since the metal reached this tile. */
  private show(s: Stream, cell: Cell, t: number): void {
    this.pave(s, cell, t);
    // The rails of a channel warm up together with its bed
    const { image, banks } = cell, q = this.warned(s), warm = !s.once && t < 0 && q > 0 ? heatAt(q, cell.d / (s.far + 1)) * 0.75 : 0, glowing = cell.hot || warm > 0;
    for (const bank of banks) bank.image.setVisible(image.visible || warm > 0).setAlpha(warm || image.alpha);
    if (cell.glowing === glowing) return;
    cell.glowing = glowing;
    for (const { image, shape, crop } of banks) {
      image.setFrame(bankFrame(s.once ? 'crust' : 'gutter', glowing, shape));
      if (crop) image.setCrop(crop[0], 0, crop[1], BANK.out + BANK.into);
    }
  }

  /** The metal itself on one tile. */
  private pave({ time: { hot, crust } }: Stream, cell: Cell, t: number): void {
    const { image, c, r, dx, dy } = cell;
    if (t >= 0 && !cell.hot && t < hot) this.g.fx.burst('metal', (c + 0.5) * TILE, (r + 0.5) * TILE, 2);
    cell.hot = t >= 0 && t < hot;
    image.setVisible(t >= 0 && t < hot + crust);
    if (!image.visible) return;
    if (cell.hot) {
      this.molten[r * COLS + c] = 1;
      const run = this.clock * SPEED;
      image.setTexture('metal').setAlpha(Math.min(1, 0.35 + t / FILL)).setTilePosition((c * TILE - dx * run) * DENSITY, (r * TILE - dy * run) * DENSITY);
      if (Math.random() < 0.012) this.g.fx.burst('metal', (c + Math.random()) * TILE, (r + Math.random()) * TILE, 1);
      return;
    }
    const q = (t - hot) / crust;
    image.setTexture(q < 0.55 ? 'metal-crust' : 'metal-set').setTilePosition(c * TILE * DENSITY, r * TILE * DENSITY).setAlpha(q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45);
  }

  /** Bright metal does not ask who steps into it. */
  private burn(dt: number): void {
    const p = this.g.player;
    if (!p.dead && !p.dodging && !p.flying && !p.has('ironBoots') && this.scalds(p.x, p.y - 2)) {
      const { by, time } = this.streams.find((s) => s.cells.some(({ c, r, hot }) => hot && c === Math.floor(p.x / TILE) && r === Math.floor((p.y - 2) / TILE)))!;
      const [dx, dy] = this.out(p.x, p.y - 2);
      if (p.hurt(time.damage, p.x - dx * 10, p.y - dy * 10, by)) this.g.fx.burst('metal', p.x, p.y - 2, 14);
    }
    for (const e of this.g.enemies) {
      if (e.dead || e.afloat || !this.scalds(e.x, e.y - 2)) continue;
      if (e.fireproof) { e.heat(); continue; }
      if (!e.vulnerable) continue;
      const wait = (this.burned.get(e) ?? 0) - dt;
      this.burned.set(e, wait > 0 ? wait : CHANNEL.every);
      if (wait > 0) continue;
      e.ignite();
      e.drain(CHANNEL.foe, '#ffb45a', 'metal');
    }
  }

  /** The shortest way out of the channel, also from where the metal has not come yet. */
  private out(x: number, y: number): [number, number] {
    const clear = (x: number, y: number) => !this.bed[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)] && !this.g.grid.solidAt(x, y);
    for (let d = 4; d < 80; d += 4) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (clear(x + dx * d, y + dy * d)) return [dx, dy];
    return [0, 0];
  }

  private blow(v: Vent, dt: number): void {
    v.t -= dt;
    if (this.g.room.cleared && v.phase !== 'blow') { v.phase = 'shut'; v.t = 1; v.image.setFrame('f0'); return; }
    if (v.t <= 0) {
      v.phase = NEXT[v.phase];
      v.t = v.phase === 'shut' ? between(VENT.shut) : VENT[v.phase];
      v.image.setFrame(FRAME[v.phase]);
      if (v.phase === 'blow') { sfx.steam(); v.puff = 0; }
    }
    if (v.phase === 'strong' && Math.random() < dt * 20) this.g.fx.burst('ember', v.x + Math.random() * 16 - 8, v.y - 2, 1);
    if (v.phase !== 'blow') return;
    v.puff -= dt;
    if (v.puff <= 0) {
      v.puff = PUFF;
      // Every cloud has its foot between the bars
      const a = Math.random() * 6.28, d = Math.random() * GRATE;
      this.g.fx.play('steam', v.x + Math.cos(a) * d, v.y + 3 + Math.sin(a) * d * 0.7, 4, 0.85, { scale: 0.7 + Math.random() * 0.5, originY: 1, flip: Math.random() < 0.5, depth: 8990 });
    }
    const push = (x: number, y: number): [number, number] => {
      const dx = x - v.x, dy = (y - v.y) * 1.2, d = Math.hypot(dx, dy) || 1, force = d < VENT.reach ? VENT.push * (1 - (d / VENT.reach) * 0.6) * dt : 0;
      return [(dx / d) * force, (dy / d) * force];
    };
    const p = this.g.player;
    if (!p.dead && !p.dodging) { const [dx, dy] = push(p.x, p.y - 2); if (dx || dy) p.tow(dx, dy); }
    for (const e of this.g.enemies) { const [dx, dy] = push(e.x, e.y - 2); if (dx || dy) e.shove(dx, dy); }
  }

  /** Warnings of the vents, seen in the dark as well. Metal that is about to come gives light of its own. */
  draw(over: Phaser.GameObjects.Graphics): void {
    for (const v of this.vents) {
      if (v.phase !== 'weak' && v.phase !== 'strong') continue;
      const q = v.phase === 'weak' ? 0.4 * (1 - v.t / VENT.weak) : 0.4 + 0.6 * (1 - v.t / VENT.strong);
      over.fillStyle(0xffc890, 0.15 + 0.4 * q);
      area(over, v.x, v.y, VENT.reach * q, [], { round: true, inner: VENT.reach * q - 1, flat: 1 / 1.2 });
    }
  }

  light(L: Lighting): void {
    const flicker = 0.85 + Math.sin(this.clock * 8) * 0.07;
    for (const s of this.streams) {
      const q = this.warned(s);
      if (q > 0) for (const { x } of s.mouths) L.add(x, 26, 'small', q * flicker);
      if (q > 0 && q < 1) for (const { c, r, d } of s.cells) if ((c + r) % 2 === 0) L.add((c + 0.5) * TILE, (r + 0.5) * TILE, 'small', 0.5 + 0.4 * heatAt(q, d / (s.far + 1)));
      if (s.ladle) L.add(s.ladle.x + LADLE.lip, s.ladle.image.y - 14, 'torch', 0.8);
      for (const { c, r, hot } of s.cells) if (hot && (c + r) % 2 === 0) L.add((c + 0.5) * TILE, (r + 0.5) * TILE, 'small', 0.9);
    }
    for (const v of this.vents) L.add(v.x, v.y, 'small', { shut: 0.3, weak: 0.6, strong: 0.95, blow: 0.8 }[v.phase]);
    for (const x of this.doors) { L.add(x + 3, 26, 'small', flicker); L.add(x + 3, 40, 'small', flicker * 0.5); }
  }
}
