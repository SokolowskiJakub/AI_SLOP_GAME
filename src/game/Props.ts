import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import { BREAK_LOOT, KEG, PROPS, SPIKES } from '../data/props';
import type { GameScene } from '../scenes/GameScene';
import type { PropSpot } from '../world/dungeon';
import { TILE } from '../world/grid';
import type { Lighting } from './Lighting';

interface Prop {
  spot: PropSpot;
  /** Środek podstawy. */
  x: number;
  y: number;
  image: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
  phase: number;
  /** Beczka prochu: sekundy do wybuchu. */
  fuse?: number;
  /** Kolce: 0 czekają, dalej czas w cyklu od nadepnięcia. */
  cycle: number;
}

/** Wyposażenie bieżącej komnaty: rozbijanie, wybuchy beczek, kolce, skrzynie i światło koksowników. */
export class Props {
  private list: Prop[] = [];

  constructor(private g: GameScene) {}

  build(spots: PropSpot[]): void {
    this.clear();
    for (const spot of spots) {
      if (spot.gone) continue;
      const def = PROPS[spot.kind];
      const x = (spot.c + def.w / 2) * TILE, y = (spot.r + 1) * TILE;
      const flat = !def.solid;
      const key = spot.open ? `${spot.kind}-open` : spot.kind;
      const image = this.g.add.image(x, y, key).setOrigin(0.5, 1).setScale(scaleOf(key)).setDepth(flat ? 5 : y - 1);
      const p: Prop = { spot, x, y: y - TILE / 2, image, phase: Math.random() * 10, cycle: 0 };
      if (def.light) p.glow = this.g.add.image(x, y - 10, 'glow').setTint(0xd0702f).setBlendMode(Phaser.BlendModes.ADD).setDepth(9005).setScale(def.light === 'torch' ? 1 : 0.5);
      if (def.solid) for (let i = 0; i < def.w; i++) this.g.grid.set(spot.c + i, spot.r, true);
      this.list.push(p);
    }
  }

  clear(): void {
    for (const p of this.list) { p.image.destroy(); p.glow?.destroy(); }
    this.list = [];
  }

  /** Cios bronią: rozbija wszystko, co leży w zasięgu zamachu. */
  strike(inSwing: (x: number, y: number, radius: number) => boolean): void {
    for (const p of [...this.list]) if (PROPS[p.spot.kind].breaks && inSwing(p.x, p.y, 7)) this.smash(p);
  }

  /** Pocisk, szarża albo cokolwiek, co wpadło na przeszkodę. Mówi, czy coś pękło. */
  smashAt(x: number, y: number, reach = 2): boolean {
    const hit = this.list.find((p) => PROPS[p.spot.kind].breaks && Math.abs(p.x - x) < TILE / 2 + reach && Math.abs(p.y - y) < TILE / 2 + reach);
    if (hit) this.smash(hit);
    return !!hit;
  }

  blast(x: number, y: number, radius: number): void {
    for (const p of [...this.list]) if (PROPS[p.spot.kind].breaks && Math.hypot(p.x - x, p.y - y) < radius + 6) this.smash(p);
  }

  private smash(p: Prop): void {
    if (p.spot.kind === 'keg') { p.fuse ??= KEG.fuse; return; }
    this.remove(p);
    sfx.smash();
    this.g.fx.burst(p.spot.kind === 'urn' ? 'clay' : 'wood', p.x, p.y - 2, 16);
    const roll = Math.random();
    if (roll < BREAK_LOOT.souls) this.g.spawnSouls(p.x, p.y, 1);
    else if (roll < BREAK_LOOT.souls + BREAK_LOOT.heart) this.g.dropLoose('heart', p.x, p.y + 4);
    else if (roll < BREAK_LOOT.souls + BREAK_LOOT.heart + BREAK_LOOT.key) this.g.dropLoose('key', p.x, p.y + 4);
  }

  private remove(p: Prop): void {
    p.spot.gone = true;
    p.image.destroy();
    p.glow?.destroy();
    this.g.grid.set(p.spot.c, p.spot.r, false);
    this.list = this.list.filter((q) => q !== p);
  }

  update(dt: number): void {
    const hero = this.g.player;
    for (const p of [...this.list]) {
      // Wysokie rzeczy bledną, gdy zasłaniają bohatera.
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
    this.g.kegBlast(p.x, p.y);
  }

  private updateSpikes(p: Prop, dt: number): void {
    const { delay, up, rest, damage, playerDamage } = SPIKES, hero = this.g.player;
    const on = (x: number, y: number) => Math.abs(x - p.x) < 9 && Math.abs(y - 2 - p.y) < 9;
    const walkers = this.g.enemies.filter((e) => !e.dead && on(e.x, e.y));
    const heroOn = !hero.dead && !hero.dodging && on(hero.x, hero.y);
    if (p.cycle === 0) {
      if (!heroOn && !walkers.length) return;
      sfx.warn();
    }
    const before = p.cycle;
    p.cycle += dt;
    if (before < delay && p.cycle >= delay) {
      p.image.setTexture('spikes-up');
      sfx.spikes();
      for (const e of walkers) e.hurt(damage, Math.random() * 6.28, 40, false);
    }
    if (p.cycle >= delay && p.cycle < delay + up && heroOn) hero.hurt(playerDamage, p.x, p.y);
    if (before < delay + up && p.cycle >= delay + up) p.image.setTexture('spikes');
    if (p.cycle >= delay + up + rest) p.cycle = 0;
  }

  /** Zamknięta skrzynia w zasięgu ręki. */
  chestNear(x: number, y: number, reach: number): PropSpot | null {
    const near = this.list.find((p) => (p.spot.kind === 'chest' || p.spot.kind === 'strongbox') && !p.spot.open && Math.hypot(p.x - x, p.y - y) < reach);
    return near?.spot ?? null;
  }

  open(spot: PropSpot): { x: number; y: number } {
    const p = this.list.find((q) => q.spot === spot)!;
    spot.open = true;
    p.image.setTexture(`${spot.kind}-open`);
    this.g.fx.burst('spark', p.x, p.y - 6, 18);
    return { x: p.x, y: p.y };
  }

  light(L: Lighting, time: number): void {
    for (const p of this.list) {
      const size = PROPS[p.spot.kind].light;
      const flicker = 0.85 + Math.sin(time * 9 + p.phase) * 0.06 + Math.sin(time * 23 + p.phase * 2) * 0.05;
      if (size) {
        L.add(p.x, p.y - 4, size, flicker);
        p.glow!.setAlpha(flicker * 0.3);
        if (size === 'torch' && Math.random() < 0.06) this.g.fx.burst('ember', p.x, p.y - 10, 1);
      }
      if (p.fuse !== undefined) L.add(p.x, p.y, 'torch', 0.8);
      // Zamknięte skrzynie ledwo połyskują, żeby dało się je znaleźć po walce.
      if (this.g.room.cleared && !p.spot.open && (p.spot.kind === 'chest' || p.spot.kind === 'strongbox')) L.add(p.x, p.y, 'small', 0.75);
    }
  }
}
