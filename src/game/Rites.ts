import type Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { sfx } from '../core/sfx';
import type { ArtifactId } from '../data/artifacts';
import { PROPS, type PropKind } from '../data/props';
import { PENANCE, penanceArtifact, penanceCost, VAT, type Trifle } from '../data/rites';
import { BREACH_REACH } from '../data/secrets';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { PropSpot, Room } from '../world/dungeon';
import { TILE } from '../world/grid';
import { nextLine } from './Chatter';
import { Speech } from './Speech';

/** How close to the thing the hero has to stand. */
const REACH = 24;

/** The thing in the middle of a room where the hero gives something up. */
export abstract class Rite {
  protected readonly spot: PropSpot;
  protected readonly image: Phaser.GameObjects.Image;
  /** Seconds until whatever has been begun is done; then this happens. */
  busy = 0;
  private then: () => void = () => {};

  constructor(protected g: GameScene, protected room: Room, kind: PropKind) {
    const { spot, image } = g.props.imageOf(kind)!;
    this.spot = spot;
    this.image = image;
  }

  /** What F would do here; null when the hero is too far away or nothing is left to do. */
  get prompt(): { x: number; y: number; text: string } | null {
    const p = this.g.player, { x, y } = this.image, half = (PROPS[this.spot.kind].w * TILE) / 2;
    if (this.spot.open || this.busy > 0 || Math.max(0, Math.abs(p.x - x) - half) + Math.abs(p.y - y - 4) > REACH) return null;
    return { x, y: y + 10, text: this.offer };
  }

  protected abstract get offer(): string;
  abstract use(): void;
  /** Something has exploded in the room. */
  blasted(_x: number, _y: number): void {}
  destroy(): void { this.settle(); }

  protected wait(time: number, then: () => void): void {
    this.busy = time;
    this.then = then;
  }

  update(dt: number): void { if (this.busy > 0 && (this.busy -= dt) <= 0) this.then(); }

  /** Whoever leaves in the middle of something still gets the result. */
  settle(): void {
    if (this.busy <= 0) return;
    this.busy = 0;
    this.then();
  }
}

/** Frames of the vat, how long a thing flies into it, and how high it goes on the way. */
const COLD = 0, HOT = 1, BOILS = 2, BROKEN = 3, FLIGHT = { time: 0.5, high: 34 };

/** The melting vat of the Foundry: one artifact goes in, and the hero chooses one of those that come out. */
export class Vat extends Rite {
  /** What is on its way into the vat, and where from. */
  private flying: { image: Phaser.GameObjects.Image; x: number; y: number; t: number } | null = null;

  constructor(g: GameScene, room: Room) {
    super(g, room, 'vat');
    this.image.setFrame(`f${this.spot.open ? BROKEN : g.partable('melt').length ? HOT : COLD}`);
  }

  protected get offer(): string { return this.g.partable('melt').length ? T.vat.melt : T.vat.empty; }

  use(): void {
    if (!this.prompt) return;
    if (!this.g.partable('melt').length) { sfx.locked(); return; }
    this.g.offerOwn('melt');
  }

  /** The artifact flies in, the vat boils over, and then it is good for nothing. */
  melt(id: ArtifactId, reveal: () => void): void {
    const { g, image } = this, { x, y } = image, p = g.player;
    this.flying = { image: g.own(g.add.image(p.x, p.y - 20, id).setScale(scaleOf(id)).setDepth(9012)), x: p.x, y: p.y - 20, t: 0 };
    sfx.vatmelt();
    this.wait(VAT.time, () => {
      g.props.open(this.spot);
      image.setFrame(`f${BROKEN}`);
      sfx.vatgive();
      g.fx.burst('metal', x, y - 30, 40);
      g.fx.burst('stone', x, y - 10, 24);
      g.fx.nova(x, y - 24, 90, 0xffb45a);
      g.shake('slam');
      reveal();
    });
  }

  update(dt: number): void {
    super.update(dt);
    const { g, image, flying: f } = this, { x, y } = image;
    if (f) {
      const q = Math.min(1, (f.t += dt) / FLIGHT.time);
      f.image.setPosition(f.x + (x - f.x) * q, f.y + (y - 34 - f.y) * q - Math.sin(Math.PI * q) * FLIGHT.high).setAngle(q * 200);
      if (q === 1) {
        f.image.destroy();
        this.flying = null;
        image.setFrame(`f${BOILS}`);
        g.fx.burst('metal', x, y - 36, 40);
        g.shake('thud');
      }
    }
    if (!this.spot.open && Math.random() < dt * (this.busy > 0 ? 40 : 5)) g.fx.burst('metal', x + Math.random() * 34 - 17, y - 34, 1);
  }
}

/** The last frame of the Iron Maiden, and how many uses each of the ones before it lasts. */
const WRECK = 4, WEAR = 2;

/** The Iron Maiden: takes blood and gives trifles, now and then something better, until she falls apart. */
export class Penance extends Rite {
  private speech: Speech;

  constructor(g: GameScene, room: Room) {
    super(g, room, 'maiden');
    this.speech = new Speech(g, this.image.x, this.image.y - 50, true, 170);
    this.show();
  }

  private show(): void { this.image.setFrame(`f${this.spot.open ? WRECK : Math.min(WRECK - 1, Math.floor(this.room.uses / WEAR))}`); }

  private get cost(): number { return penanceCost(this.room.uses); }

  /** The last half of a heart stays, but whoever has armor to hold them together may give up that one as well. */
  private get able(): boolean { const { hp, armor } = this.g.player; return hp > this.cost || (hp > 0 && armor > 0); }

  protected get offer(): string { return this.able ? T.penance.pay(Math.min(this.cost, this.g.player.hp)) : T.penance.weak; }

  use(): void {
    if (!this.prompt) return;
    const { g, room, image: { x, y } } = this, p = g.player;
    if (!this.able) { sfx.locked(); this.speech.say(T.penance.bare); return; }
    p.hp = Math.max(0, p.hp - this.cost);
    const heard = !room.uses++ && g.remember('penance');
    sfx.maiden();
    g.shake('thud');
    g.fx.burst('blood', p.x, p.cy, 24);
    g.fx.burst('blood', x, y - 16, 30);
    g.events.emit('player-hurt');
    if (!p.hp) g.events.emit('hint', T.penance.edge);
    else if (heard) g.events.emit('hint', T.penance.heard);
    this.wait(PENANCE.busy, () => this.give());
  }

  private fall(): void {
    const { g, image: { x, y } } = this;
    g.props.open(this.spot);
    this.show();
    sfx.maidenbreak();
    g.shake('slam');
    g.fx.burst('stone', x, y - 14, 40);
    g.fx.burst('dust', x, y - 14, 30);
  }

  /** An explosion next to her leaves nothing, not even what she was hiding. The Witch likes that, but only from somebody who has not bled here. */
  blasted(x: number, y: number): void {
    const { g, room, spot, image } = this;
    if (spot.open || Math.hypot(image.x - x, image.y - 8 - y) > BREACH_REACH) return;
    // Whoever has already paid still gets what they paid for, and she may fall apart from that alone
    this.settle();
    if (spot.open) return;
    this.fall();
    g.events.emit('hint', !room.uses && g.remember('ruin') ? T.penance.ruined : T.penance.blown);
  }

  private give(): void {
    const { g, room: { uses }, image: { x, y } } = this, luck = g.luck('penance'), at = { x, y: y + 22 };
    if (luck.chance(PENANCE.wear * uses)) {
      this.fall();
      g.events.emit('hint', T.penance.broken);
      return g.giveArtifact(at.x, at.y, true);
    }
    this.show();
    if (luck.chance(penanceArtifact(uses))) { this.speech.say(nextLine(T.penance.gifts)); return g.giveArtifact(at.x, at.y); }
    const trifle = luck.weighted<Trifle>(PENANCE.trifles);
    if (trifle === 'nothing') { this.speech.say(nextLine(T.penance.nothing)); g.fx.burst('dust', x, y - 4, 14); return; }
    g.dropLoose(trifle, at.x + (uses % 3 - 1) * 16, at.y);
  }

  update(dt: number): void {
    super.update(dt);
    this.speech.update(dt);
    // She trembles while she thinks it over
    this.image.setX((this.spot.c + 1) * TILE + (this.busy > 0 ? Math.sin(this.busy * 70) * 0.8 : 0));
  }

  destroy(): void {
    super.destroy();
    this.speech.destroy();
  }
}
