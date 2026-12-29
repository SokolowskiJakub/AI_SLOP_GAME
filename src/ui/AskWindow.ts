import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel } from './frames';

const W = 1120, H = 470, X = (VIEW_W - W) / 2, Y = (VIEW_H - H) / 2;

/** A question before something that cannot be undone. The safe answer is chosen at first. The scene that opens it sends it the keys and closes it. */
export class AskWindow {
  private root: Phaser.GameObjects.Container;
  private answers: { plate: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }[];
  private at = 1;

  constructor(scene: Phaser.Scene, title: string, about: string, yes: string, no: string, private done: (yes: boolean) => void) {
    const text = (x: number, y: number, value: string, size: number, color: string, font = FONT) => scene.add.text(x, y, value, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', lineSpacing: 8, wordWrap: { width: W - 120 } }).setOrigin(0.5);
    // The backdrop takes all clicks, so nothing underneath reacts to them
    const back = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.8).setOrigin(0).setInteractive();
    this.answers = [yes, no].map((answer, i) => {
      const x = VIEW_W / 2 + (i ? 250 : -250), y = Y + H - 100, plate = scene.add.image(x, y, 'menu-button').setName(i ? 'answer-no' : 'answer-yes').setInteractive();
      plate.on('pointerover', () => this.point(i));
      plate.on('pointerdown', () => this.done(!i));
      return { plate, label: text(x, y - 2, answer, 42, '#c2b6ab').setShadow(0, 3, '#07050b', 0) };
    });
    this.root = scene.add.container(0, 0, [back, panel(scene, X, Y, W, H), text(VIEW_W / 2, Y + 84, title, 88, '#efe6d2', FONT_TITLE), text(VIEW_W / 2, Y + 214, about, 34, '#c2b6ab'), ...this.answers.flatMap(({ plate, label }) => [plate, label])]).setDepth(5000).setName('ask');
    this.draw();
  }

  key(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (['ArrowLeft', 'KeyA'].includes(e.code)) this.point(0);
    else if (['ArrowRight', 'KeyD'].includes(e.code)) this.point(1);
    else if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) this.done(!this.at);
    else if (e.code === 'Escape') this.done(false);
  }

  private point(at: number): void {
    if (at === this.at) return;
    this.at = at;
    sfx.pickup();
    this.draw();
  }

  private draw(): void {
    this.answers.forEach(({ plate, label }, i) => {
      plate.setTexture(i === this.at ? 'menu-button-on' : 'menu-button');
      label.setColor(i === this.at ? '#ffe9a3' : '#c2b6ab');
    });
  }

  close(): void {
    this.root.destroy();
  }
}
