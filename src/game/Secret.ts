import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ALTAR_COST, GAMBLE, GENERATOR, type Generated, type SecretId } from '../data/secrets';
import { Rng } from '../core/rng';
import { PROPS } from '../data/props';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { PropSpot, Room } from '../world/dungeon';
import { TILE } from '../world/grid';
import { HEART_OF } from '../world/secrets';
import { Shade } from './Shade';
import { Speech } from './Speech';

const any = <K>(list: readonly K[]): K => list[Math.floor(Math.random() * list.length)];

/** What can be done in a hidden room: one thing used with F, and what comes out of it. */
export class Secret {
  readonly id: SecretId;
  private spot?: PropSpot;
  private image?: Phaser.GameObjects.Image;
  private speech: Speech;
  /** Middle and bottom edge of the thing. */
  private x = 0;
  private y = 0;
  /** Coins on the table of the gambler. */
  private stake: number = GAMBLE.bet;
  /** Seconds until the dice or the generator show what they have; then this happens. */
  busy = 0;
  private then: () => void = () => {};
  private blinkT = 2;

  constructor(private g: GameScene, private room: Room) {
    this.id = room.plan as SecretId;
    const kind = HEART_OF[this.id], main = kind && g.props.imageOf(kind);
    if (main) {
      this.spot = main.spot;
      this.image = main.image;
      this.x = main.image.x;
      this.y = main.image.y;
    }
    // Over the thing, or below the hero when it stands right under the wall
    const top = this.y - (this.image?.displayHeight ?? 0) - 3;
    this.speech = new Speech(g, this.x, top < 40 ? this.y + 66 : top, true, 170);
  }

  /** Whether the hero stands close enough to the thing to use it. */
  private get near(): boolean {
    const p = this.g.player, half = this.spot ? (PROPS[this.spot.kind].w * TILE) / 2 : 0;
    return !!this.spot && this.busy <= 0 && Math.max(0, Math.abs(p.x - this.x) - half) + Math.abs(p.y - this.y - 4) < 22;
  }

  /** What F would do here, or null. */
  get prompt(): { x: number; y: number; text: string } | null {
    if (!this.near || !this.g.room.cleared) return null;
    const text = this.offer();
    return text ? { x: this.x, y: this.y + 10, text } : null;
  }

  private offer(): string | null {
    const S = T.secret, p = this.g.player, done = !!this.spot!.open;
    switch (this.id) {
      case 'remains': return S.read;
      case 'altar': return done ? null : p.hp > ALTAR_COST ? S.sacrifice : S.weak;
      case 'shrine': return done ? null : S.pray;
      case 'gambler': return this.room.uses >= GAMBLE.throws ? null : this.stake > GAMBLE.bet ? S.double(this.stake) : S.bet(this.stake);
      case 'mirror': return done ? null : S.look;
      case 'smithy': return this.room.uses ? null : S.strike;
      case 'prisoner': return this.room.uses ? null : p.keys || p.has('keyring') ? S.free : S.chained;
      case 'generator': return this.room.uses >= GENERATOR.wishes ? null : S.wish;
      default: return null;
    }
  }

  /** The F key next to the thing. */
  use(): void {
    if (!this.prompt) return;
    const { g, x, y } = this, p = g.player, S = T.secret;
    switch (this.id) {
      case 'remains': this.speech.say(S.notes[new Rng(this.room.seed).int(0, S.notes.length - 1)], 7); sfx.choose(); return;
      case 'altar':
        if (p.hp <= ALTAR_COST) { sfx.locked(); return; }
        p.hp -= ALTAR_COST;
        g.remember('altar');
        sfx.altar();
        g.fx.burst('blood', p.x, p.cy, 26);
        g.shake('thud');
        g.props.open(this.spot!);
        g.fx.burst('blood', x, y - 24, 30);
        return this.wait(0.8, () => g.giveArtifact(x, y + 18));
      case 'shrine':
        if (p.hp >= p.maxHp && p.spells.every((id, i) => !id || p.spellFull(i))) { this.speech.say(S.needless); return; }
        p.heal(p.maxHp);
        p.fillSpells();
        g.remember('mercy');
        sfx.shrine();
        g.props.open(this.spot!);
        for (const at of [[x, y - 26], [p.x, p.cy]]) g.fx.burst('soul', at[0], at[1], 40);
        g.fx.ring(p.x, p.cy);
        return;
      case 'gambler': return this.bet();
      case 'mirror':
        g.props.open(this.spot!);
        sfx.smash();
        g.fx.burst('water', x, y - 20, 30);
        return g.startFight([new Shade(g, x, y + 16)]);
      case 'smithy':
        this.room.uses++;
        sfx.block();
        g.fx.burst('spark', x, y - 14, 40);
        g.shake('thud');
        // All its heat goes into the weapon
        return this.wait(0.45, () => { g.props.open(this.spot!); g.offerForge(); });
      case 'prisoner': {
        const free = p.has('keyring');
        if (!p.keys && !free) { sfx.locked(); return; }
        if (!free) p.keys--;
        this.room.uses++;
        sfx.unlock();
        g.fx.burst('spark', x, y - 8, 20);
        g.freePrisoner(this.spot!);
        g.remember('mercy');
        this.speech.say(any(S.freed));
        this.spot = undefined;
        return;
      }
      case 'generator':
        this.room.uses++;
        sfx.generator();
        this.image!.setFrame('f1');
        this.speech.say(S.generating(any(S.wishes)), GENERATOR.time + 0.3);
        return this.wait(GENERATOR.time, () => this.generate());
    }
  }

  private wait(time: number, then: () => void): void {
    this.busy = time;
    this.then = then;
  }

  /** One throw: the winnings can be put on the table again. */
  private bet(): void {
    const { g } = this, p = g.player, S = T.secret;
    if (p.coins < this.stake) { sfx.nomoney(); this.speech.say(S.noCoins); return; }
    p.coins -= this.stake;
    g.fx.gain(p.x, p.y - 28, -this.stake, 'coin', '#e8a93c');
    this.room.uses++;
    this.image!.setFrame('f1');
    this.speech.say(S.rolling, GAMBLE.time);
    sfx.dice();
    this.wait(GAMBLE.time, () => {
      const won = g.luck('dice').chance(GAMBLE.luck), last = this.room.uses >= GAMBLE.throws;
      this.image!.setFrame('f0');
      if (won) {
        this.stake *= 2;
        p.coins += this.stake;
        sfx.buy();
        g.fx.gain(p.x, p.y - 28, this.stake, 'coin', '#ffcf5a');
      } else {
        this.stake = GAMBLE.bet;
        sfx.nomoney();
      }
      this.speech.say(`${any(won ? S.won : S.lost)}${last ? ` ${S.enough}` : ''}`);
    });
  }

  private generate(): void {
    const { g, x, y } = this, S = T.secret, result: Generated = g.luck('wishes').weighted(GENERATOR.results), at = { x, y: y + 22 };
    this.image!.setFrame('f0');
    g.fx.burst('soul', x, y - 26, 30);
    g.shake('thud');
    if (result === 'coins') for (let i = 0; i < 5; i++) g.dropLoose(i ? 'silver' : 'gold', at.x + (i - 2) * 14, at.y + (i % 2) * 6);
    else if (result === 'foe') { g.hatch('skeleton', at.x, at.y, 0.4); g.startFight([]); }
    else if (result === 'artifact') g.giveArtifact(at.x, at.y);
    else g.dropLoose(result, at.x, at.y);
    const last = this.room.uses >= GENERATOR.wishes;
    if (last) g.props.open(this.spot!);
    this.speech.say(`${S.generated(S.results[result])}${last ? `\n${S.limit}` : ''}`, 4.5);
  }

  update(dt: number): void {
    this.speech.update(dt);
    if (this.busy > 0 && (this.busy -= dt) <= 0) this.then();
    if (this.id !== 'mimic') return;
    // One of the chests opens an eye when it thinks that nobody is looking
    const spy = this.room.props.find((p) => p.holds === 'mimic' && !p.gone);
    if (!spy) return;
    this.blinkT -= dt;
    this.g.props.picture(spy)?.setTexture(this.blinkT < 0 ? 'oddchest-eye' : 'chest');
    if (this.blinkT < -0.28) this.blinkT = 2.5 + Math.random() * 4;
  }

  /** Everybody who came out of something here is dead. */
  won(): void {
    if (this.id === 'mirror') this.g.giveArtifact(this.x, this.y + 26);
  }

  /** Whoever leaves in the middle of something still gets the result. */
  settle(): void {
    if (this.busy <= 0) return;
    this.busy = 0;
    this.then();
  }

  destroy(): void {
    this.settle();
    this.speech.destroy();
  }
}
