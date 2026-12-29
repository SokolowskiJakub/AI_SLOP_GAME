import type Phaser from 'phaser';
import { T } from '../i18n';
import { FONT, VIEW_W } from '../view';
import { panel } from './frames';
import { follow, keyed } from './keyText';

const W = 560, H = 118, X = (VIEW_W - W) / 2, Y = 200, PAD = 34;

/** Fills up while R is held; when it is full, a new run begins. */
export class HoldBar {
  private root: Phaser.GameObjects.Container;
  private fill: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    const y = Y + 82, w = W - PAD * 2;
    this.fill = scene.add.rectangle(X + PAD, y, w, 14, 0xe8a93c).setOrigin(0, 0.5);
    this.root = scene.add.container(0, 0, [
      panel(scene, X, Y, W, H),
      follow(scene.add.text(VIEW_W / 2, Y + 42, '', { fontFamily: FONT, fontSize: '34px', color: '#efe6d2' }).setOrigin(0.5), () => keyed(T.newRun)),
      scene.add.rectangle(X + PAD - 3, y, w + 6, 20, 0x07050b).setOrigin(0, 0.5), this.fill,
    ]).setDepth(6000).setVisible(false);
  }

  /** From 0 to 1; null hides it. */
  show(part: number | null): void {
    this.root.setVisible(part !== null);
    this.fill.setScale(part ?? 0, 1);
  }
}
