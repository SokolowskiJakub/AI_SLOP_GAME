import Phaser from 'phaser';
import { dressHero, ROLL_ORIGIN } from '../art/outfit';
import { DRESSED, scaleOf } from '../art/images';
import { POSE } from '../art/poses';
import { forgetShaft, paintShaft, SHAFT, STAIRS, WAY_OUT } from '../art/shaft';
import { lightCanvas } from '../art/textures';
import { actionOf } from '../core/bindings';
import { steering } from '../core/controls';
import { playMusic, switchSound } from '../core/music';
import { Rng } from '../core/rng';
import type { ArtifactId } from '../data/artifacts';
import { FLOORS } from '../data/floors';
import type { TrackId } from '../data/scores';
import type { FormId } from '../data/transformations';
import type { WeaponId } from '../data/weapons';
import { DESCENTS, LEDGES, type Descent, type Pose } from '../game/descents';
import { Fx } from '../game/Fx';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';

/** Closer than in the rooms, because here there is only the hero to look at. */
const CLOSE = 6, W = VIEW_W / CLOSE, H = VIEW_H / CLOSE;
/** Seconds: when the name of the floor begins to show, the whole scene, how long it goes dark, also when it is skipped, and the time in which a key does not skip it yet. */
const TIME = { name: 1.95, end: 3.25, dark: 0.28, cut: 0.14, deaf: 0.35 } as const;
/** The darkness reaches a bit further than the view, for the moments when it shakes. */
const HEM = 8, GLOOM = 0.9;
const MOTES = 34;

export interface Way {
  weapon: WeaponId;
  worn: ReadonlySet<ArtifactId>;
  forms: ReadonlySet<FormId>;
  /** The hero may have become smaller. */
  size: number;
  /** The floor they go down to, counted from 0. */
  floor: number;
  seed: number;
  track: TrackId;
  /** Called at the very end. seen: the name of the floor has been on the screen long enough to read it. */
  done: (seen: boolean) => void;
}

/** The hero goes down to the next floor: three seconds in the shaft between them, seen from the side. Any key ends it. */
export class DescentScene extends Phaser.Scene {
  fx!: Fx;
  hero!: Phaser.GameObjects.Image;
  rng!: Rng;
  forms!: ReadonlySet<FormId>;
  /** The number of the floor below, counted from 1, as in the names of the textures. */
  to = 2;
  /** Two flights of steps, from the top down, and the ledge under the way in. */
  stairs: Phaser.GameObjects.Image[][] = [];
  landing: Phaser.GameObjects.Image[] = [];
  private way!: Way;
  private act!: Descent;
  private t = 0; private before = 0;
  private next = 0;
  private closing = 0; private seen = false; private over = false;
  /** The middle of the view. */
  private eye = 0;
  private quake = { px: 0, time: 1, at: -9 };
  private stopHum: (() => void) | undefined;
  private dark!: Phaser.Textures.CanvasTexture;
  private darkness!: Phaser.GameObjects.Image;
  private fog!: Phaser.GameObjects.TileSprite;
  private lamp!: HTMLCanvasElement; private small!: HTMLCanvasElement; private wide!: HTMLCanvasElement;
  private torches: { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }[] = [];
  private glows: Phaser.GameObjects.Image[] = [];
  private aura: Phaser.GameObjects.Image | null = null;
  private motes: { image: Phaser.GameObjects.Image; x: number; y: number; speed: number; phase: number }[] = [];
  private name!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private hud = false;

  constructor() {
    super('descent');
  }

  create(way: Way): void {
    // The engine keeps what a scene was given and would hand it over again next time
    this.scene.settings.data = {};
    this.way = way;
    this.t = this.before = this.next = this.closing = 0;
    this.seen = this.over = false;
    this.quake = { px: 0, time: 1, at: -9 };
    this.stairs = [];
    this.torches = [];
    this.motes = [];
    this.aura = null;
    this.forms = way.forms;
    this.to = way.floor + 1;
    this.rng = new Rng(way.seed + way.floor * 31);
    this.hud = this.scene.isActive('hud');
    if (this.hud) this.scene.sleep('hud');
    this.scene.pause('game').setVisible(false, 'game');

    const from = this.to - 1, { light } = FLOORS[way.floor].shaft!, tint = Phaser.Display.Color.HexStringToColor(light).color;
    paintShaft(this, from, this.to, way.seed);
    this.add.image(0, 0, 'shaft').setOrigin(0).setScale(0.5);
    this.fx = new Fx(this);
    this.hero = this.add.image(0, 0, DRESSED, 'f0').setDepth(100);
    const { built, begin } = DESCENTS[way.weapon];
    this.landing = (built === 'stairs' ? [0] : [0, 1]).map((i) => this.put(`shaft-ledge-${from}`, SHAFT.left + 14.5 + i * 14, SHAFT.top + 4, 20 - i));
    if (built === 'stairs') this.buildStairs(from);
    if (built === 'ledges') for (const [x, y] of LEDGES) for (const i of [0, 1]) this.put(`shaft-ledge-${y < SHAFT.meet ? from : this.to}`, x < W / 2 ? SHAFT.left + 14.5 + i * 14 : SHAFT.right - 14.5 - i * 14, y + 4, 20 - i);
    this.act = begin(this);

    for (const [x, y] of [[212, 74], [250, SHAFT.ground - 46]]) this.torches.push({
      sprite: this.add.image(x, y, 'torch', 'f0').setScale(scaleOf('torch')).setDepth(12),
      glow: this.add.image(x, y - 6, 'glow').setTint(0xe8a93c).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setDepth(9004),
    });
    this.lamp = lightCanvas(100);
    this.small = lightCanvas(54);
    this.wide = lightCanvas(120);
    this.dark = this.textures.createCanvas('shaft-dark', W + HEM * 2, H + HEM * 2)!;
    this.darkness = this.add.image(0, 0, 'shaft-dark').setOrigin(0).setDepth(9000);
    this.fog = this.add.tileSprite(0, 0, W + HEM * 2, H + HEM * 2, 'fog').setOrigin(0).setTint(tint).setDepth(9002);
    // The light of the floor below: close to the way out, and far above it
    this.glows = [[1.1, SHAFT.ground - 16], [4.6, SHAFT.ground - 20]].map(([scale, y]) => this.add.image(scale < 2 ? WAY_OUT : 160, y, 'glow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setDepth(9003));
    if (this.act.aura !== undefined) this.aura = this.add.image(0, 0, 'glow').setTint(this.act.aura).setBlendMode(Phaser.BlendModes.ADD).setScale(0.95).setAlpha(0.45).setDepth(90);
    this.motes = Array.from({ length: MOTES }, (_, i) => ({
      image: this.add.image(0, 0, 'px').setTint(i % 3 ? tint : 0xffffff).setScale(i % 4 ? 0.5 : 0.75).setDepth(9004),
      x: this.rng.range(SHAFT.left + 4, SHAFT.right - 4), y: this.rng.next(), speed: this.rng.range(0.05, 0.16), phase: this.rng.range(0, 6),
    }));
    // Written in the pixels of the screen, so the letters stay sharp
    this.name = this.add.text(160, 0, T.floorName(way.floor), { fontFamily: FONT_TITLE, fontSize: '132px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 14 }).setOrigin(0.5).setScale(1 / CLOSE).setAlpha(0).setDepth(9600);
    this.hint = this.add.text(0, 0, steering() === 'pad' ? T.descent.button : T.descent.key, { fontFamily: FONT, fontSize: '26px', color: '#a596a0', stroke: '#0b0910', strokeThickness: 6 }).setOrigin(1, 1).setScale(1 / CLOSE).setAlpha(0).setDepth(9600);

    this.eye = H / 2;
    this.cameras.main.setBackgroundColor('#040409').setZoom(CLOSE).fadeIn(260, 7, 5, 11);
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.input.on('pointerdown', () => this.skip());
    // A new run begins while somebody is still on the way down
    const game = this.scene.get('game'), leave = () => { this.scene.stop(); };
    game.events.once('shutdown', leave);
    this.events.once('shutdown', () => {
      game.events.off('shutdown', leave);
      this.hush();
      this.textures.remove('shaft-dark');
      forgetShaft(this);
      if (!this.over && this.hud) this.scene.wake('hud');
    });
    this.move(0);
  }

  private buildStairs(from: number): void {
    const { step, count, rise, first, second, middle } = STAIRS, look = () => `f${this.rng.int(0, 3)}`;
    const flight = (floorNo: number, x: number, y: number, way: 1 | -1) => Array.from({ length: count }, (_, i) =>
      this.put(`shaft-stair-${floorNo}`, x + way * step * (i + 0.5), y + rise * (i + 1) + 7.5, 8, look()));
    this.stairs = [flight(from, first, SHAFT.top, 1), flight(this.to, second, middle, -1)];
    // The last steps go into the ground
    for (const image of this.stairs[1]) image.setCrop(0, 0, image.width, Math.max(0, (SHAFT.ground - 2 - image.y + image.displayHeight / 2) * 2));
    this.put(`shaft-ledge-${this.to}`, SHAFT.right - 14.5, middle + 4, 9);
  }

  /** A drawing in the size it has in the rooms. */
  put(key: string, x: number, y: number, depth: number, frame?: string): Phaser.GameObjects.Image {
    return this.add.image(x, y, key, frame).setScale(0.5).setDepth(depth);
  }

  /** Something to draw on, pixel by pixel. */
  gfx(depth: number): Phaser.GameObjects.Graphics { return this.add.graphics().setDepth(depth); }

  /** True once in every so many seconds; shift tells apart those that should not fall together. */
  every(seconds: number, shift = 0): boolean {
    const at = (t: number) => Math.floor((t + shift * 0.017) / seconds);
    return at(this.t) !== at(this.before);
  }

  shake(px: number, time: number): void { this.quake = { px, time, at: this.t }; }

  /** A sound that lasts, and has to stop when the scene does. */
  hum(stop: (() => void) | undefined): void { this.hush(); this.stopHum = stop; }
  hush(): void { this.stopHum?.(); this.stopHum = undefined; }

  private onKey({ code, repeat }: KeyboardEvent): void {
    if (repeat || /^(Alt|Meta|Control|Shift|F\d|PrintScreen|CapsLock)/.test(code)) return;
    const action = actionOf(code);
    if (action === 'sound') switchSound();
    else if (action === 'screen') this.scale.toggleFullscreen();
    else this.skip();
  }

  /** The key that opened the stairs must not close the scene at once. */
  skip(): void {
    if (this.t > TIME.deaf) this.close(TIME.cut);
  }

  private close(seconds: number): void {
    if (this.closing) return;
    this.closing = seconds;
    this.seen = this.t > TIME.name + 0.8;
    this.hush();
    this.cameras.main.fadeOut(seconds * 1000, 7, 5, 11);
  }

  override update(_time: number, deltaMs: number): void {
    if (this.over) return;
    const dt = Math.min(deltaMs / 1000, 1 / 20);
    // The room is drawn for the last time before this scene stops it, so the hero is dressed only now
    if (!this.t) dressHero(this, this.way.weapon, this.way.worn, this.way.forms);
    this.before = this.t;
    this.t += dt;
    this.move(dt);
    if (this.t > 0.9) playMusic(this.way.track, false);
    if (this.t >= TIME.end - TIME.dark) this.close(TIME.dark);
    if (this.closing && (this.closing -= dt) <= 0) this.finish();
  }

  private finish(): void {
    this.over = true;
    const { way, seen } = this;
    if (this.hud) this.scene.wake('hud');
    this.scene.resume('game').setVisible(true, 'game').stop();
    way.done(seen);
  }

  private move(dt: number): void {
    const { t, act, hero } = this, at = act.pose(t);
    for (; this.next < act.cues.length && act.cues[this.next][0] <= t; this.next++) act.cues[this.next][1](act.pose(act.cues[this.next][0]));
    this.place(at);
    if (dt) act.update?.(t, at);
    // The view runs a little behind the hero and stops at the ground
    const aim = Phaser.Math.Clamp(at.y + 6, H / 2, SHAFT.h - H / 2), tremble = this.quake.px * Math.max(0, 1 - (t - this.quake.at) / this.quake.time) ** 2;
    this.eye += (aim - this.eye) * Math.min(1, dt * 11);
    const x = W / 2 + Math.sin(t * 83) * tremble, y = this.eye + Math.sin(t * 97 + 1) * tremble;
    this.cameras.main.centerOn(x, y);
    this.shine(at, Math.floor(y - H / 2) - HEM);
    this.name.setPosition(W / 2, this.eye - 42 + (1 - this.shown) * 5).setAlpha(this.shown);
    this.hint.setPosition(W - 4, this.eye + H / 2 - 4).setAlpha(0.75 * Phaser.Math.Clamp((t - 0.5) / 0.3, 0, 1));
    this.aura?.setPosition(hero.x, at.y - 12);
  }

  private get shown(): number { const q = Phaser.Math.Clamp((this.t - TIME.name) / 0.35, 0, 1); return q * q * (3 - 2 * q); }

  private place({ x, y, frame, left = false, turn = 0, alpha = 1 }: Pose): void {
    const { hero, way: { size } } = this, scale = scaleOf(DRESSED) * size, still = frame === POSE.stand, side = left ? -1 : 1;
    hero.setFrame(`f${frame}`).setFlipX(left).setAlpha(alpha).setScale(scale, scale * (still ? 1 + Math.sin(this.t * 3) * 0.018 : 1));
    if (frame === POSE.roll) hero.setOrigin(0.5, ROLL_ORIGIN).setPosition(x, y - 7).setAngle(turn);
    else hero.setOrigin(0.5, 1).setPosition(x, y + 1).setAngle(turn * side);
  }

  /** The darkness with the lights cut out of it, the fog, the glow from below and whatever flies in it. top: the first row of the world that is seen. */
  private shine(at: Pose, top: number): void {
    const { t } = this, c = this.dark.context, deep = Phaser.Math.Clamp((this.eye - H / 2) / (SHAFT.h - H), 0, 1);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W + HEM * 2, H + HEM * 2);
    c.globalAlpha = GLOOM;
    c.fillStyle = '#040409';
    c.fillRect(0, 0, W + HEM * 2, H + HEM * 2);
    c.globalCompositeOperation = 'destination-out';
    const cut = (light: HTMLCanvasElement, x: number, y: number, strength: number) => { c.globalAlpha = strength; c.drawImage(light, Math.round(x + HEM - light.width / 2), Math.round(y - top - light.width / 2)); };
    cut(this.lamp, at.x, at.y - 12, 1);
    this.torches.forEach(({ sprite, glow }, i) => {
      const flicker = 0.85 + Math.sin(t * 9 + i * 4) * 0.06 + Math.sin(t * 23 + i * 7) * 0.05;
      sprite.setFrame(`f${Math.floor(t * 8 + i) % 3}`);
      glow.setAlpha(flicker * 0.34);
      cut(this.small, sprite.x, sprite.y - 4, flicker);
    });
    cut(this.wide, WAY_OUT, SHAFT.ground - 12, 0.9);
    this.dark.refresh();
    this.darkness.setPosition(-HEM, top);
    this.fog.setPosition(-HEM, top).setAlpha(0.05 + deep * 0.13).setTilePosition(t * 9, top * 0.8 - t * 14);
    const beat = 1 + Math.sin(t * 2.6) * 0.08;
    this.glows[0].setAlpha(0.5 * beat);
    this.glows[1].setAlpha(0.2 * beat);
    for (const { image, x, y, speed, phase } of this.motes) {
      const q = (y + t * speed) % 1;
      image.setPosition(x + Math.sin(t * 1.7 + phase) * 5, SHAFT.ground - q * 260).setAlpha(Math.sin(q * Math.PI) * (0.5 + 0.4 * Math.sin(t * 5 + phase)));
    }
  }
}
