import type Phaser from 'phaser';
import { FONT, VIEW_H, VIEW_W } from '../view';

/** The slips (ui-note-1 to ui-note-3): width, and how much of it the text may take. */
const W = 1040, TEXT = 900, SLIPS = 3, PAD = 40;
/** The lower edge lies on the wall at the bottom of the room, where nothing happens. */
const FOOT = VIEW_H - 10;
/** Seconds of rolling out and in, and how long it stays: some time for every character, within these limits. */
const OUT = 0.26, IN = 0.18, STAY = { base: 1.5, letter: 0.034, least: 2.2, most: 5.5 };
/** Never quite opaque; when the hero is behind it, it steps aside even more. */
const CLEAR = 0.84, BEHIND = 0.3;

/** A short message on a slip of parchment that rolls out at the bottom of the screen and soon rolls back in. The next one takes its place. */
export class Parchment {
  readonly root: Phaser.GameObjects.Container;
  private slip: Phaser.GameObjects.Image;
  private rollers: Phaser.GameObjects.Image[];
  private label: Phaser.GameObjects.Text;
  /** How far it is rolled out, from 0 to 1, and seconds until it rolls in. */
  private open = 0;
  private left = 0;
  private half = 0;

  constructor(scene: Phaser.Scene) {
    this.slip = scene.add.image(0, 0, 'ui-note-1');
    this.rollers = [false, true].map((right) => scene.add.image(0, 0, 'ui-note-roller-1').setFlipX(right));
    this.label = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '30px', color: '#2c180b', align: 'center', wordWrap: { width: TEXT }, lineSpacing: -2 }).setOrigin(0.5);
    this.root = scene.add.container(VIEW_W / 2, 0, [this.slip, this.label, ...this.rollers]).setVisible(false);
  }

  /** What is written on it, also after it has rolled in. */
  get text(): string { return this.label.text; }

  /** seconds: how long it stays, if not as long as it takes to read it. */
  show(text: string, seconds = Math.min(STAY.most, Math.max(STAY.least, STAY.base + text.length * STAY.letter))): void {
    this.label.setText(text);
    const lines = Math.min(SLIPS, this.label.getWrappedText().length);
    this.slip.setTexture(`ui-note-${lines}`);
    for (const r of this.rollers) r.setTexture(`ui-note-roller-${lines}`);
    this.root.setY(FOOT - this.slip.height / 2);
    // As wide as the text needs; on one that is already open the new text only has to be uncovered
    this.half = Math.min(W / 2, this.label.width / 2 + PAD);
    this.open = Math.min(this.open, 0.3);
    this.left = seconds;
  }

  hide(): void {
    this.open = this.left = 0;
    this.root.setVisible(false);
  }

  /** hero: where the hero stands on the screen; covered: something else lies over it, from 0 to 1. */
  update(dt: number, hero: { x: number; y: number }, covered: number): void {
    this.left -= dt;
    this.open = this.left > 0 ? Math.min(1, this.open + dt / OUT) : Math.max(0, this.open - dt / IN);
    this.root.setVisible(this.open > 0);
    if (!this.open) return;
    const reach = Math.round(this.half * (1 - (1 - this.open) ** 3)), { label, slip } = this;
    slip.setCrop(W / 2 - reach, 0, reach * 2, slip.height);
    label.setCrop(Math.max(0, label.width / 2 - reach), 0, reach * 2, label.height);
    this.rollers.forEach((r, i) => r.setX((i ? 1 : -1) * reach));
    const behind = Math.abs(hero.x - this.root.x) < this.half + 30 && hero.y > this.root.y - slip.height / 2 - 10, wanted = behind ? BEHIND : 1;
    this.seen += (wanted - this.seen) * Math.min(1, dt * 10);
    this.root.setAlpha(this.seen * (1 - covered));
    slip.setAlpha(CLEAR);
  }

  private seen = 1;
}
