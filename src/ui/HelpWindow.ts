import type Phaser from 'phaser';
import { steering } from '../core/controls';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { keyList } from './ControlsWindow';
import { panel } from './frames';
import { follow, keyed } from './keyText';

const W = 1240, H = 820, X = (VIEW_W - W) / 2, Y = (VIEW_H - H) / 2;

/** How the story begins and what the keys do. The scene that opens it also closes it. */
export class HelpWindow {
  private root: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, close: () => void) {
    const text = (x: number, y: number, value: string, size: number, color: string, font = FONT) => scene.add.text(x, y, value, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', lineSpacing: 10 });
    const back = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.8).setOrigin(0).setInteractive();
    back.on('pointerdown', close);
    this.root = scene.add.container(0, 0, [
      back, panel(scene, X, Y, W, H),
      text(VIEW_W / 2, Y + 84, T.menu.help, 100, '#efe6d2', FONT_TITLE).setOrigin(0.5),
      text(VIEW_W / 2, Y + 232, T.intro.join('\n'), 34, '#a596a0').setOrigin(0.5),
      scene.add.image(VIEW_W / 2, Y + 350, 'menu-divider'),
      ...keyList(scene, steering(), X + 80, Y + 420, 560, 56, 35),
      follow(text(VIEW_W / 2, Y + H - 46, '', 30, '#e8a93c').setOrigin(0.5), () => keyed(T.menu.back, 'menu')),
    ]).setDepth(100).setName('help');
  }

  close(): void {
    this.root.destroy();
  }
}
