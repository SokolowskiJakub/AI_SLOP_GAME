import Phaser from 'phaser';
import { weathered } from '../art/decay';
import { DENSITY, scaleOf } from '../art/images';
import { HEM, lies, quiet } from '../art/lying';
import type { Rng } from '../core/rng';
import { sfx } from '../core/sfx';
import type { ArtifactId } from '../data/artifacts';
import { BREAK_CHANCE } from '../data/loot';
import { isChest, KEG, LOOKS, PROPS, SPIKES, type PropKind } from '../data/props';
import type { GameScene } from '../scenes/GameScene';
import type { PropSpot } from '../world/dungeon';
import { COLS, TILE } from '../world/grid';
import type { Burst } from './Fx';
import type { Blocker, Lighting } from './Lighting';

interface Prop {
  spot: PropSpot;
  /** Centre of the base. */
  x: number;
  y: number;
  image: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
  /** What is left of an artifact that burned in a chest. */
  ash?: Phaser.GameObjects.Image;
  phase: number;
  /** Powder keg: seconds until the explosion. */
  fuse?: number;
  /** Spikes: 0 means waiting, then the time in the cycle since someone stepped on them. */
  cycle: number;
}

const FIRE = 0xd0702f;
/** Things that lie flat: on the slabs, but under molten metal, runes and everything else that spreads over the floor. */
const LYING = 3.9;
/** What flies out of broken things other than wood. */
const SPLINTERS: Partial<Record<PropKind, Burst>> = { jar: 'clay', cocoon: 'bone', eggs: 'ichor', books: 'paper', bookpile: 'paper', geode: 'soul', urns: 'stone', pod: 'ichor', claymould: 'clay', coalheap: 'stone', coalbarrow: 'stone' };
/** Things with more than one drawing in a strip. */
const ANIMATED: readonly PropKind[] = ['keeper', 'warbell', 'gambler', 'obelisk', 'prisoner', 'witch', 'cleric', 'trough', 'vat', 'maiden'];
/** Used things that keep their drawing: they only stop glowing, or show another frame of it. */
const UNCHANGED: readonly PropKind[] = ['obelisk', 'vat', 'maiden'];
/** Used things: most have a drawing of their own. */
const openedName = ({ kind, blown }: PropSpot): string => (UNCHANGED.includes(kind) ? kind : `${closedName(kind)}-${blown ? 'blown' : 'open'}`);
/** Among the odd chests there is a mimic, and until it blinks nobody can tell it from a plain one. */
const closedName = (kind: PropKind): string => (kind === 'oddchest' ? 'chest' : kind);
/** For this many milliseconds light falls out from under the lid of a chest before it opens. */
const AJAR = 170;
/** The drawing of a thing on this floor. The room and the tile decide which one, so nothing changes when the hero returns. */
function lookOf({ kind, c, r }: PropSpot, floor: number, seed: number): string {
  const looks = LOOKS[kind]?.[floor];
  if (!looks) return closedName(kind);
  const mix = Math.imul(seed ^ (c * 73856093) ^ (r * 19349663), 0x9e3779b1);
  return looks[((mix ^ (mix >>> 15)) >>> 0) % looks.length];
}

/** Large things face the middle of the room, small ones lie either way. */
function turned({ kind, c, r }: PropSpot): boolean {
  const { w, breaks, solid } = PROPS[kind];
  return breaks || !solid || kind === 'rock' || kind === 'rubble' ? (c * 5 + r * 11 + c * r) % 7 < 3 : c + w / 2 > COLS / 2;
}

/** Furnishings of the current room: breaking, keg explosions, spikes, chests and brazier light. */
export class Props {
  private list: Prop[] = [];

  constructor(private g: GameScene) {}

  build(spots: PropSpot[]): void {
    this.clear();
    for (const spot of spots) {
      if (spot.gone) continue;
      const def = PROPS[spot.kind];
      const x = (spot.c + def.w / 2) * TILE, y = (spot.r + 1) * TILE;
      const flat = !def.solid && !def.upright, raised = def.raised ?? 0;
      const name = spot.open ? openedName(spot) : lookOf(spot, this.g.floor, this.g.room.seed), own = weathered(name, this.g.floor + 1), still = lies(spot.kind);
      const image = this.g.add.image(x, y - raised + (still ? HEM / DENSITY : 0), still ? quiet(this.g, own, spot.kind, this.g.floor + 1) : own, ANIMATED.includes(name as PropKind) ? 'f0' : undefined).setOrigin(0.5, 1).setScale(1 / DENSITY).setDepth(flat ? LYING : raised ? y - 0.5 : y - 1).setFlipX(turned(spot));
      const p: Prop = { spot, x, y: y - TILE / 2, image, phase: Math.random() * 10, cycle: 0 };
      if (def.light && !spot.open && !spot.dark) p.glow = this.g.add.image(x, y - (def.flame ?? 10), 'glow').setTint(def.glow ?? FIRE).setBlendMode(Phaser.BlendModes.ADD).setDepth(9005).setScale(def.light === 'torch' ? 1 : 0.5);
      if (def.solid) for (let i = 0; i < def.w; i++) this.g.grid.set(spot.c + i, spot.r, true);
      if (spot.lost) p.ash = this.ashes(p, spot.lost);
      this.list.push(p);
    }
  }

  /** The middles of all things of these kinds. */
  spotsOf(kinds: readonly PropKind[]): { x: number; y: number }[] {
    return this.list.filter((p) => kinds.includes(p.spot.kind)).map(({ x, y }) => ({ x, y }));
  }

  /** The middles of all flames that light a part of the room. */
  get flames(): { x: number; y: number }[] {
    return this.list.filter((p) => p.glow && PROPS[p.spot.kind].light === 'torch').map((p) => ({ x: p.glow!.x, y: p.glow!.y }));
  }

  /** The picture of a thing, for those who move it. */
  imageOf(kind: PropKind): { spot: PropSpot; image: Phaser.GameObjects.Image } | undefined {
    return this.list.find((p) => p.spot.kind === kind);
  }

  imagesOf(kind: PropKind): Phaser.GameObjects.Image[] { return this.list.filter((p) => p.spot.kind === kind).map((p) => p.image); }

  picture(spot: PropSpot): Phaser.GameObjects.Image | undefined {
    return this.list.find((p) => p.spot === spot)?.image;
  }

  /** Takes a thing away without a trace: something else has taken its place. */
  take(spot: PropSpot): void {
    const p = this.list.find((q) => q.spot === spot);
    if (p) this.remove(p);
  }

  /** Everything tall enough to stop the light of the lamp. */
  get blockers(): Blocker[] {
    return this.list.filter((p) => PROPS[p.spot.kind].tall).map((p) => ({ x: p.x, y: p.y, hw: (PROPS[p.spot.kind].w * TILE) / 2 - 2, hh: TILE / 2 - 2 }));
  }

  clear(): void {
    for (const p of this.list) { p.image.destroy(); p.glow?.destroy(); p.ash?.destroy(); }
    this.list = [];
  }

  /** A weapon hit: breaks everything within the swing; mining: rocks too, with the Pickaxe. */
  strike(inSwing: (x: number, y: number, radius: number) => boolean, mining = false): void {
    for (const p of [...this.list]) {
      const { breaks, mined, w } = PROPS[p.spot.kind];
      if ((!breaks && !(mined && mining)) || !inSwing(p.x, p.y, 7 * w)) continue;
      if (breaks) this.smash(p); else this.crush(p);
    }
  }

  /** A shot, a charge or anything else that ran into an obstacle. Tells whether something broke. mining: as above. */
  smashAt(x: number, y: number, reach = 2, mining = false): boolean {
    const can = ({ breaks, mined }: { breaks?: boolean; mined?: boolean }) => breaks || (mined && mining);
    const hit = this.list.find((p) => can(PROPS[p.spot.kind]) && Math.abs(p.x - x) < (PROPS[p.spot.kind].w * TILE) / 2 + reach && Math.abs(p.y - y) < TILE / 2 + reach);
    if (hit) { if (PROPS[hit.spot.kind].breaks) this.smash(hit); else this.crush(hit); }
    return !!hit;
  }

  /** An explosion; only gunpowder crushes rocks, spells are too weak for that. */
  blast(x: number, y: number, radius: number, mining = false): void {
    for (const p of [...this.list]) {
      const { breaks, mined } = PROPS[p.spot.kind];
      if (Math.hypot(p.x - x, p.y - y) >= radius + 6) continue;
      if (breaks) this.smash(p);
      else if (mined && mining) this.crush(p);
    }
  }

  private crush(p: Prop): void {
    this.remove(p);
    sfx.crumble();
    this.g.fx.burst('stone', p.x, p.y, 22);
    if (p.spot.kind !== 'ore') return;
    this.g.fx.burst('soul', p.x, p.y, 16);
    this.g.dropLoot(p.x, p.y + 4, this.luck(p));
  }

  private smash(p: Prop): void {
    if (p.spot.kind === 'keg') { p.fuse ??= KEG.fuse; return; }
    this.remove(p);
    sfx.smash();
    this.g.fx.burst(SPLINTERS[p.spot.kind] ?? 'wood', p.x, p.y - 2, 16);
    const { kind, holds } = p.spot;
    if (kind === 'geode') { this.g.dropLoot(p.x, p.y + 4, this.luck(p)); return; }
    if (holds === 'foe') { this.g.release(p.x, p.y + 4); return; }
    if (holds && holds !== 'mimic') { this.g.dropLoose(holds, p.x, p.y + 4); return; }
    if (PROPS[kind].empty) return;
    const luck = this.luck(p);
    if (luck.chance(BREAK_CHANCE)) this.g.dropLoot(p.x, p.y + 4, luck);
  }

  /** What hides in a thing depends on where it stands, not on what was broken before it. */
  private luck({ spot }: Prop): Rng { return this.g.luck(`${spot.kind} ${spot.c} ${spot.r}`); }

  private remove(p: Prop): void {
    p.spot.gone = true;
    p.image.destroy();
    p.glow?.destroy();
    for (let i = 0; i < PROPS[p.spot.kind].w; i++) this.g.grid.set(p.spot.c + i, p.spot.r, false);
    this.list = this.list.filter((q) => q !== p);
  }

  update(dt: number): void {
    const hero = this.g.player;
    for (const p of [...this.list]) {
      // Tall things fade when they cover the hero.
      if (p.image.displayHeight > 22) {
        const hides = Math.abs(hero.x - p.x) < p.image.displayWidth / 2 + 3 && hero.y < p.image.y - 6 && hero.y > p.image.y - p.image.displayHeight - 2;
        p.image.setAlpha(hides ? 0.45 : 1);
      }
      if (p.fuse !== undefined) this.burn(p, dt);
      else if (p.spot.kind === 'spikes') this.updateSpikes(p, dt);
    }
  }

  private burn(p: Prop, dt: number): void {
    p.fuse! -= dt;
    p.image.setTint(Math.sin(p.fuse! * 45) > 0 ? 0xff9a6a : 0xffffff);
    this.g.fx.burst('ember', p.x, p.y - 12, 1);
    if (p.fuse! > 0) return;
    this.remove(p);
    this.g.mineBlast(p.x, p.y, KEG);
  }

  private updateSpikes(p: Prop, dt: number): void {
    const { delay, up, rest, damage, playerDamage } = SPIKES, hero = this.g.player;
    const on = (x: number, y: number) => Math.abs(x - p.x) < 9 && Math.abs(y - 2 - p.y) < 9;
    const walkers = this.g.enemies.filter((e) => !e.dead && on(e.x, e.y));
    const heroOn = !hero.dead && !hero.dodging && !hero.has('ironBoots') && on(hero.x, hero.y);
    if (p.cycle === 0) {
      if (!heroOn && !walkers.length) return;
      sfx.warn('world');
    }
    const before = p.cycle;
    p.cycle += dt;
    if (before < delay && p.cycle >= delay) {
      p.image.setTexture('spikes-up');
      sfx.spikes();
      for (const e of walkers) e.hurt(damage, Math.random() * 6.28, 40, false);
    }
    if (p.cycle >= delay && p.cycle < delay + up && heroOn) hero.hurt(playerDamage, p.x, p.y, 'spikes');
    if (before < delay + up && p.cycle >= delay + up) p.image.setTexture('spikes');
    if (p.cycle >= delay + up + rest) p.cycle = 0;
  }

  /** A bomb has opened this chest. Whatever burned in it flies out once more and falls to ashes. */
  blow(spot: PropSpot, lost?: ArtifactId): { x: number; y: number } {
    const p = this.list.find((q) => q.spot === spot)!, { fx, tweens } = this.g;
    Object.assign(spot, { open: true, blown: true, lost });
    p.image.setTexture(openedName(spot));
    fx.burst('stone', p.x, p.y, 24);
    fx.burst('spark', p.x, p.y - 6, 14);
    if (!lost) return p;
    const relic = this.g.add.image(p.x, p.y - 12, lost).setScale(scaleOf(lost)).setDepth(9012);
    tweens.add({ targets: relic, y: p.y - 34, duration: 420, ease: 'Quad.easeOut' });
    tweens.addCounter({
      from: 0, to: 1, delay: 420, duration: 700,
      onUpdate: (t) => {
        if (!relic.active) return;
        const q = t.getValue()!, tone = Math.round(255 - q * 225);
        relic.setTint((tone << 16) | (Math.round(tone * (1 - q * 0.35)) << 8) | Math.round(tone * (1 - q * 0.5)));
        if (Math.random() < 0.5) fx.burst('ember', relic.x + Math.random() * 12 - 6, relic.y + Math.random() * 10 - 5, 1);
      },
      onComplete: () => {
        if (!relic.active) return;
        fx.burst('dust', relic.x, relic.y, 26);
        relic.destroy();
        if (this.list.includes(p)) p.ash = this.ashes(p, lost);
      },
    });
    return p;
  }

  /** The black shape of a burned artifact in front of its chest. */
  private ashes({ x, y }: Prop, id: ArtifactId): Phaser.GameObjects.Image {
    return this.g.add.image(x + 13, y + 9, id).setOrigin(0.5, 1).setScale(scaleOf(id) * 0.9, scaleOf(id) * 0.7).setTint(0x5d525c).setTintMode(Phaser.TintModes.FILL).setDepth(y + 8);
  }

  /** A closed chest within reach; iron: only one that is locked. */
  chestNear(x: number, y: number, reach: number, iron = false): PropSpot | null {
    const near = this.list.find((p) => (iron ? p.spot.kind === 'strongbox' : isChest(p.spot.kind)) && !p.spot.open && Math.hypot(p.x - x, p.y - y) < reach);
    return near?.spot ?? null;
  }

  open(spot: PropSpot): { x: number; y: number } {
    const p = this.list.find((q) => q.spot === spot)!;
    spot.open = true;
    const open = () => { if (p.image.active) p.image.setTexture(openedName(spot), ANIMATED.includes(spot.kind) ? 'f0' : undefined); };
    if (isChest(spot.kind)) { p.image.setTexture(`${closedName(spot.kind)}-ajar`); this.g.time.delayedCall(AJAR, open); }
    else open();
    p.glow?.destroy();
    p.glow = undefined;
    this.g.fx.burst('spark', p.x, p.y - 6, 18);
    return { x: p.x, y: p.y };
  }

  /** The light of a thing goes out for good. */
  snuff(spot: PropSpot): void {
    const p = this.list.find((q) => q.spot === spot);
    spot.dark = true;
    p?.glow?.destroy();
    if (p) p.glow = undefined;
  }

  /** glow: how strongly flames shine in this room, 1 is normal. */
  light(L: Lighting, time: number, glow = 1): void {
    for (const p of this.list) {
      const { light: size, flame = 10 } = PROPS[p.spot.kind], up = flame - 10;
      const flicker = 0.85 + Math.sin(time * 9 + p.phase) * 0.06 + Math.sin(time * 23 + p.phase * 2) * 0.05;
      if (size && !p.spot.open && !p.spot.dark) {
        L.add(p.x, p.y - 4 - up, size, flicker);
        p.glow!.setAlpha(flicker * 0.3 * glow);
        if (size === 'torch' && Math.random() < 0.06) this.g.fx.burst('ember', p.x, p.y - 10 - up, 1);
      }
      if (p.fuse !== undefined) L.add(p.x, p.y, 'torch', 0.8);
      // Closed chests glimmer faintly, so they can be found after a fight.
      if (this.g.room.cleared && !p.spot.open && isChest(p.spot.kind)) L.add(p.x, p.y, 'small', 0.75);
    }
  }
}
