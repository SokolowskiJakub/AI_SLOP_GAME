import type Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { FONT } from '../view';

/** The shortest time a line stays, and how much longer every letter keeps it. */
const TIME = 2.2, PER_LETTER = 0.045;

/** Words next to somebody, on a dark strip, for a few seconds. */
export class Speech {
  private root: Phaser.GameObjects.Container;
  private words: Phaser.GameObjects.Text;
  private back: Phaser.GameObjects.Rectangle;
  private left = 0;

  /** centred: over the given point instead of to the right of it. */
  constructor(g: GameScene, x: number, y: number, private centred = false, width = 128) {
    const across = centred ? 0.5 : 0, down = centred ? 1 : 0.5;
    this.words = g.add.text(centred ? 0 : 7, centred ? -2 : 0, '', { fontFamily: FONT, fontSize: '9px', color: '#efe6d2', align: centred ? 'center' : 'left', stroke: '#0b0910', strokeThickness: 2, resolution: 4, wordWrap: { width } }).setOrigin(across, down);
    this.back = g.add.rectangle(0, 0, 10, 10, 0x0b0910, 0.78).setOrigin(across, down);
    this.root = g.add.container(x, y, [this.back, this.words]).setDepth(9022).setVisible(false);
  }

  get speaking(): boolean { return this.left > 0; }

  say(text: string, time = TIME + text.length * PER_LETTER): void {
    this.words.setText(text);
    this.back.setSize(this.words.width + 14, this.words.height + (this.centred ? 4 : 5));
    this.root.setVisible(true);
    this.left = time;
  }

  update(dt: number): void {
    if ((this.left -= dt) <= 0) this.root.setVisible(false);
  }

  destroy(): void { this.root.destroy(); }
}
