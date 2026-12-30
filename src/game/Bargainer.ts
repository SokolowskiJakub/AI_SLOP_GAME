import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
import type { GiftId, GuestId } from '../data/bargains';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { Room } from '../world/dungeon';
import { Chatter, nextLine } from './Chatter';

/** Frames of both strips: four of what they do all day, then listening, holding out a hand, a bargain struck and a refusal. The tired Cleric is the last one. */
const FRAME = { idle: 0, listen: 4, offer: 5, done: 6, refuse: 7 };
/** How long one frame of their work lasts, how long a feeling lasts, and how often a thing has a line of its own. */
const PACE: Record<GuestId, number> = { witch: 0.22, cleric: 0.62 }, FEELING = 1.9, OWN_LINE = 0.7;

/** The Witch over her cauldron, or the Cleric in his prayer. */
export class Bargainer {
  private chatter: Chatter;
  private clock = 0;
  private feeling = { frame: 0, t: 0 };
  private bubbles = 1.5;
  /** Seconds until the candle of the Cleric goes out. */
  private candleT = 0;

  constructor(private g: GameScene, private room: Room, readonly kind: GuestId, private image: Phaser.GameObjects.Image) {
    this.chatter = new Chatter(g, image.x + (kind === 'witch' ? 22 : 16), image.y - 30);
    this.feeling = { frame: FRAME.listen, t: FEELING };
    const voice = T.sayings[kind];
    if (!this.spent) { this.chatter.greet(room, g.friend === kind ? { ...voice, hello: voice.friend } : voice); return; }
    this.dim();
    this.chatter.say(nextLine(T.sayings.cleric.tired));
  }

  /** The Cleric has given away everything he had. */
  private get spent(): boolean { return this.kind === 'cleric' && this.room.uses > 0; }

  private dim(): void {
    const { spot } = this.g.props.imageOf('cleric')!;
    if (!spot.dark) this.g.props.snuff(spot);
  }

  private feel(frame: number, text: string, time = FEELING): void {
    this.feeling = { frame, t: time };
    this.chatter.say(text);
  }

  /** A thing has changed hands. cursed: and somebody will regret it. */
  sold(id: GiftId, cursed: boolean): void {
    const { witch, cleric } = T.sayings, own = Math.random() < OWN_LINE;
    this.room.uses++;
    this.g.friend ??= this.kind;
    if (this.kind === 'witch') {
      if (cursed) sfx.curse(); else sfx.bargain();
      sfx.witchlaugh();
      this.feel(FRAME.done, own ? witch.things[id as keyof typeof witch.things] : nextLine(cursed ? witch.cursed : witch.sold));
      return;
    }
    sfx.blessing();
    this.feel(FRAME.done, own ? cleric.things[id as keyof typeof cleric.things] : nextLine(cleric.given), 2.4);
    this.candleT = 2.4;
  }

  refuse(): void {
    sfx.nomoney();
    this.feel(FRAME.refuse, nextLine(T.sayings.witch.poor));
  }

  update(dt: number): void {
    const { g, image, kind } = this;
    this.clock += dt;
    this.feeling.t -= dt;
    if (this.candleT > 0 && (this.candleT -= dt) <= 0) { sfx.candleout(); g.fx.burst('dust', image.x + 8, image.y - 22, 10); this.dim(); }
    if (kind === 'witch' && (this.bubbles -= dt) <= 0) { sfx.cauldron(); this.bubbles = 5 + Math.random() * 5; }
    if (kind === 'witch' && Math.random() < dt * 5) g.fx.burst('ichor', image.x - 6 + Math.random() * 14, image.y - 14, 1);
    // They look up from their work to say something, but the tired Cleric only whispers
    if (this.chatter.update(dt, this.spent ? T.sayings.cleric.tired : T.sayings[kind].talk) && !this.spent) this.feeling = { frame: FRAME.listen, t: FEELING };
    if (this.feeling.t > 0) image.setFrame(`f${this.feeling.frame}`);
    else if (this.spent) image.setFrame(`f${FRAME.refuse}`);
    else if (g.browsing) image.setFrame(`f${FRAME.offer}`);
    else image.setFrame(`f${FRAME.idle + (Math.floor(this.clock / PACE[kind]) % 4)}`);
  }

  destroy(): void { this.chatter.destroy(); }
}
