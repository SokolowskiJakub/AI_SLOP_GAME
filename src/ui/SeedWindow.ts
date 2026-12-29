import type Phaser from 'phaser';
import { SEED_LENGTH, seedOf, seedText, signsIn } from '../core/seed';
import { sfx, unlockAudio } from '../core/sfx';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel, setTrim, slot } from './frames';
import { keyed } from './keyText';

const W = 1200, H = 560, X = (VIEW_W - W) / 2, Y = (VIEW_H - H) / 2;
const BOX = 112, STEP = 128, DASH = 56, BOX_Y = Y + 320;

/** Here the player types the seed of the dungeon. The scene that opens it sends it the keys and closes it. */
export class SeedWindow {
  private root: Phaser.GameObjects.Container;
  private boxes: { frame: Phaser.GameObjects.Image; sign: Phaser.GameObjects.Text }[];
  private signs: string;

  /** done: the seed that was typed, or null for a random one. */
  constructor(scene: Phaser.Scene, seed: number | null, private done: (seed: number | null) => void, private cancel: () => void) {
    unlockAudio();
    this.signs = seed === null ? '' : signsIn(seedText(seed));
    const text = (x: number, y: number, value: string, size: number, color: string, font = FONT) => scene.add.text(x, y, value, { fontFamily: font, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5);
    // The backdrop takes all clicks, so nothing underneath reacts to them
    const back = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.8).setOrigin(0).setInteractive();
    this.boxes = Array.from({ length: SEED_LENGTH }, (_, i) => {
      const x = VIEW_W / 2 + (i - (SEED_LENGTH - 1) / 2) * STEP + (i < SEED_LENGTH / 2 ? -DASH : DASH) / 2;
      return { frame: slot(scene, x, BOX_Y, BOX), sign: text(x, BOX_Y - 2, '', 84, '#ffe9a3') };
    });
    this.root = scene.add.container(0, 0, [
      back, panel(scene, X, Y, W, H),
      text(VIEW_W / 2, Y + 84, T.seed.title, 100, '#efe6d2', FONT_TITLE),
      text(VIEW_W / 2, Y + 194, T.seed.about, 32, '#c2b6ab'),
      ...this.boxes.flatMap(({ frame, sign }) => [frame, sign]),
      scene.add.rectangle(VIEW_W / 2, BOX_Y, 26, 6, 0x7d6c84),
      text(VIEW_W / 2, Y + 432, T.seed.empty, 28, '#a596a0'),
      text(VIEW_W / 2, Y + H - 50, keyed(T.seed.hint, 'menu'), 30, '#e8a93c'),
    ]).setDepth(5000).setName('seed');
    window.addEventListener('paste', this.onPaste);
    this.draw();
  }

  close(): void {
    window.removeEventListener('paste', this.onPaste);
    this.root.destroy();
  }

  key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') this.cancel();
    else if (e.key === 'Enter') {
      if (this.signs && seedOf(this.signs) === null) sfx.locked(); else this.done(seedOf(this.signs));
    } else if (e.key === 'Backspace') this.write(this.signs.slice(0, -1));
    else if (e.key.length === 1) this.write(signsIn(this.signs + e.key));
  }

  private onPaste = (e: ClipboardEvent): void => this.write(signsIn(e.clipboardData?.getData('text') ?? ''));

  private write(signs: string): void {
    if (signs === this.signs) return;
    this.signs = signs;
    sfx.pickup();
    this.draw();
  }

  /** The box that waits for a sign is golden. */
  private draw(): void {
    this.boxes.forEach(({ frame, sign }, i) => {
      sign.setText(this.signs[i] ?? '');
      setTrim(frame, BOX, i === this.signs.length ? 'gold' : 'stone');
    });
  }
}
