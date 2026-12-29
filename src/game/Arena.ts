import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ARENA } from '../data/arena';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import { onStand, type PropSpot, type Room } from '../world/dungeon';

/** How long the bell swings, how often it changes sides, and how close the hero has to stand to strike it. */
const SWING = { time: 2.2, beat: 0.17, reach: 30 };
/** Frames of the bell: still, to the left, to the right. */
const BEATS = [1, 0, 2, 0];

/** The arena: the bell, the count of the waves and the cage with the prize. */
export class Arena {
  readonly waves: number;
  /** The wave that is being fought, counted from one; the ones before it are beaten. */
  wave = 0;
  /** Seconds left to breathe before the next wave. */
  private restT = 0;
  private swingT = 0;
  private bell: { spot: PropSpot; image: Phaser.GameObjects.Image };
  private cage: PropSpot;
  /** The front of the cage, drawn over the prize. */
  private bars: Phaser.GameObjects.Image | null = null;

  constructor(private g: GameScene, private room: Room) {
    this.bell = g.props.imageOf('warbell')!;
    const { spot, image } = g.props.imageOf('prizecage')!;
    this.cage = spot;
    if (!spot.open) this.bars = g.own(g.add.image(image.x, image.y, 'prizecage-bars').setOrigin(image.originX, image.originY).setScale(image.scaleX, image.scaleY).setDepth(onStand(spot).y + 0.5));
    this.waves = room.waves.length;
  }

  /** Whether the waves are coming. */
  get open(): boolean { return this.wave > 0 && !this.room.cleared; }

  /** How much of the time to breathe has passed, from 0 to 1; null during a fight. */
  get rest(): number | null { return this.restT > 0 ? 1 - this.restT / ARENA.rest : null; }

  /** What F would do here, or null. The bell can be struck only once. */
  get prompt(): { x: number; y: number; text: string } | null {
    const p = this.g.player, { x, y } = this.bell.image;
    if (this.room.uses || !this.room.cleared || Math.hypot(p.x - x, (p.y - y) * 1.3) > SWING.reach) return null;
    return { x, y: y + 9, text: T.arena.ring };
  }

  ring(): void {
    if (!this.prompt) return;
    this.room.uses++;
    this.wave = 1;
    this.toll();
    this.g.shake('thud');
    this.g.callWaves();
    this.announce();
  }

  private toll(): void {
    this.swingT = SWING.time;
    sfx.arenabell();
    this.g.fx.ring(this.bell.image.x, this.bell.image.y - 14);
  }

  private announce(): void { this.g.events.emit('banner', T.arena.wave(this.wave, this.waves)); }

  /** Called while nobody is left in the arena; true once it is time for the next wave. */
  rested(dt: number): boolean {
    if (!this.restT) {
      this.restT = ARENA.rest;
      this.g.events.emit('hint', T.arena.rest[(this.wave - 1) % T.arena.rest.length]);
      this.g.breather();
      return false;
    }
    this.restT = Math.max(0, this.restT - dt);
    if (this.restT) return false;
    this.wave++;
    sfx.arenawave();
    this.announce();
    return true;
  }

  /** The last wave is beaten: the bars of the cage go down. */
  won(): void {
    const { x, y } = this.g.props.open(this.cage);
    this.bars?.destroy();
    sfx.arenawin();
    this.g.shake('slam');
    this.g.fx.burst('dust', x, y, 30);
    this.g.fx.burst('spark', x, y - 16, 40);
    this.g.events.emit('banner', T.arena.won);
    this.g.events.emit('hint', T.arena.prize);
  }

  update(dt: number): void {
    if (this.swingT <= 0) return;
    this.swingT -= dt;
    this.bell.image.setFrame(`f${this.swingT > 0 ? BEATS[Math.floor((SWING.time - this.swingT) / SWING.beat) % BEATS.length] : 0}`);
  }
}
