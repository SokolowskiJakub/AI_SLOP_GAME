import type Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { sfx } from '../core/sfx';
import { ART } from '../data/artifacts';
import { COAT_COINS, type Ware } from '../data/shop';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { PropSpot } from '../world/dungeon';
import { FLOOR, TILE } from '../world/grid';
import { Chatter, nextLine } from './Chatter';

/** Frames of the keeper: idle, one of the rats peeks out of the coat, welcome, a coin under the loupe, no money, panic. */
const FRAME = { idle: 0, peek: 1, welcome: 2, coin: 3, poor: 4, panic: 5 };
const FEELING_TIME = 1.8, PANIC_TIME = 0.9;
/** How many rats carry the coat, and how fast they run away. */
const RATS = 7, RAT_SPEED = 130;

/** The keeper of the shop: several rats in one coat, who are sure that nobody has noticed. */
export class Shop {
  private chatter: Chatter;
  private feelingT = 0;
  private peekT = 3;
  private panicT = 0;
  private rats: { image: Phaser.GameObjects.Image; vx: number; vy: number; phase: number }[] = [];
  private clock = 0;

  constructor(private g: GameScene, private spot: PropSpot, private image: Phaser.GameObjects.Image) {
    this.chatter = new Chatter(g, image.x + 17, image.y - 25);
    if (!this.open) { this.chatter.say(T.sayings.shop.gone); return; }
    sfx.shopbell();
    this.show(FRAME.welcome);
    this.chatter.greet(spot, T.sayings.shop);
  }

  /** Whether there is still somebody behind the counter. */
  get open(): boolean { return !this.spot.open && !this.panicT; }

  private show(frame: number): void {
    this.image.setFrame(`f${frame}`);
    this.feelingT = FEELING_TIME;
  }

  private feel(frame: number, text: string): void {
    this.show(frame);
    this.chatter.say(text);
  }

  /** ware: a small thing; an artifact has no line of its own. */
  sold(ware?: Ware): void {
    sfx.buy();
    this.feel(FRAME.coin, ware && Math.random() < 0.5 ? T.sayings.shop.wares[ware] : nextLine(T.sayings.shop.sold));
  }

  /** Pawn Ticket: at the counter the hero can sell something. */
  get prompt(): { x: number; y: number; text: string } | null {
    const { image, g: { trinkets } } = this;
    return this.open && trinkets.atCounter(image.x, image.y) && trinkets.pawnable.length ? { x: image.x, y: image.y + 26, text: T.shop.pawn(ART.pawnPrice) } : null;
  }
  pawned(): void {
    sfx.pawn();
    this.feel(FRAME.coin, nextLine(T.sayings.shop.pawned));
  }

  /** needless: the hero has the coins, but the thing would be of no use. */
  refuse(needless: boolean): void {
    sfx.nomoney();
    this.feel(FRAME.poor, nextLine(needless ? T.sayings.shop.needless : T.sayings.shop.poor));
  }

  /** A bomb: every rat runs its own way and takes something from the cushions. The coat stays. */
  scare(): void {
    if (!this.open) return;
    this.panicT = PANIC_TIME;
    this.image.setFrame(`f${FRAME.panic}`);
    this.chatter.say(T.sayings.shop.panic);
  }

  private scatter(): void {
    const { g, image, spot } = this, { x, y } = image;
    spot.open = true;
    image.setTexture('keeper-open');
    for (let i = 0; i < RATS; i++) {
      const a = (i / RATS) * Math.PI * 2 + 0.3, vx = Math.cos(a) * RAT_SPEED, vy = Math.sin(a) * RAT_SPEED * 0.8;
      this.rats.push({ image: g.add.image(x, y - 6, 'rat').setOrigin(0.5, 1).setScale(1 / DENSITY).setFlipX(vx < 0), vx, vy, phase: i });
    }
    g.fx.burst('dust', x, y - 12, 20);
    g.emptyShelves();
    for (let i = 0; i < COAT_COINS; i++) g.dropLoose('silver', x + (i - (COAT_COINS - 1) / 2) * 13, y + 26);
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.chatter.update(dt, this.open ? T.sayings.shop.talk : null)) this.show(FRAME.welcome);
    if (this.panicT > 0 && (this.panicT -= dt) <= 0) this.scatter();
    if (this.open && (this.feelingT -= dt) <= 0) {
      // Now and then one of the rats has to breathe
      if ((this.peekT -= dt) < -0.7) this.peekT = 3 + Math.random() * 5;
      this.image.setFrame(`f${this.peekT < 0 ? FRAME.peek : FRAME.idle}`);
    }
    this.rats = this.rats.filter((r) => {
      r.image.x += r.vx * dt;
      r.image.y += r.vy * dt;
      r.image.setDepth(r.image.y).setAngle(Math.sin(this.clock * 30 + r.phase) * 9);
      const { x, y } = r.image, inside = x > FLOOR.c0 * TILE && x < (FLOOR.c1 + 1) * TILE && y > FLOOR.r0 * TILE - 4 && y < (FLOOR.r1 + 1) * TILE;
      if (!inside) r.image.destroy();
      return inside;
    });
  }

  destroy(): void {
    this.chatter.destroy();
    for (const r of this.rats) r.image.destroy();
  }
}
