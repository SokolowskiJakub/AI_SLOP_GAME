import type Phaser from 'phaser';
import { chooseScheme, onSteering, scheme, steering, type Steering } from '../core/controls';
import { padPresent, type Place } from '../core/pad';
import { sfx } from '../core/sfx';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel } from './frames';
import { keyed } from './keyText';

const W = 1300, H = 860, X = (VIEW_W - W) / 2, Y = (VIEW_H - H) / 2;
const WAYS: readonly Steering[] = ['mouse', 'arrows', 'pad'];
const PLATE = { y: Y + 196, step: 400, scale: 0.8 };
const LIST = { x: X + 100, y: Y + 440, w: 590, row: 54 };

/** The keys and what they do, in two columns. */
export function keyList(scene: Phaser.Scene, way: Steering, x: number, y: number, column: number, row: number, size: number): Phaser.GameObjects.Text[] {
  const list = T.controls[way], half = Math.ceil(list.length / 2);
  const text = (tx: number, ty: number, value: string, color: string) => scene.add.text(tx, ty, value, { fontFamily: FONT, fontSize: `${size}px`, color });
  return list.flatMap(([key, what], i) => {
    const tx = x + Math.floor(i / half) * column, ty = y + (i % half) * row;
    return [text(tx, ty, keyed(key), '#e8a93c'), text(tx + 210, ty, what, '#efe6d2')];
  });
}

/** The choice between the mouse and the arrow keys, and what the buttons of a gamepad do. The scene that opens it also closes it. */
export class ControlsWindow {
  private root: Phaser.GameObjects.Container;
  private plates: { plate: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; note: Phaser.GameObjects.Text }[];
  private about: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private list: Phaser.GameObjects.Text[] = [];
  private at = WAYS.indexOf(steering());
  private forget: () => void;

  constructor(private scene: Phaser.Scene, private place: Place) {
    const text = (x: number, y: number, value: string, size: number, color: string, font = FONT) => scene.add.text(x, y, value, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', lineSpacing: 6 }).setOrigin(0.5);
    // The backdrop takes all clicks, so nothing underneath reacts to them
    const back = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.8).setOrigin(0).setInteractive();
    back.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
    this.plates = WAYS.map((way, i) => {
      const x = VIEW_W / 2 + (i - 1) * PLATE.step, plate = scene.add.image(x, PLATE.y, 'menu-button').setScale(PLATE.scale).setName(`controls-${way}`).setInteractive();
      plate.on('pointerover', () => this.point(i));
      plate.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.point(i); this.pick(); });
      return { plate, label: text(x, PLATE.y - 2, T.steer.names[way], 40, '#c2b6ab').setShadow(0, 3, '#07050b', 0), note: text(x, PLATE.y + 66, '', 28, '#5fe0c4') };
    });
    this.about = text(VIEW_W / 2, Y + 336, '', 32, '#c2b6ab');
    this.hint = text(VIEW_W / 2, Y + H - 50, '', 30, '#e8a93c');
    this.root = scene.add.container(0, 0, [back, panel(scene, X, Y, W, H), text(VIEW_W / 2, Y + 84, T.menu.controls, 100, '#efe6d2', FONT_TITLE), ...this.plates.flatMap(({ plate, label, note }) => [plate, label, note]), this.about, this.hint]).setDepth(5000).setName('controls');
    scene.input.keyboard!.on('keydown', this.onKey);
    // Taking up a gamepad shows what its buttons do
    this.forget = onSteering(() => { if (steering() === 'pad') this.at = WAYS.indexOf('pad'); this.draw(); });
    this.draw();
  }

  close(): void {
    this.forget();
    this.scene.input.keyboard!.off('keydown', this.onKey);
    this.root.destroy();
  }

  private onKey = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (['ArrowLeft', 'KeyA'].includes(e.code)) this.point((this.at + WAYS.length - 1) % WAYS.length);
    else if (['ArrowRight', 'KeyD'].includes(e.code)) this.point((this.at + 1) % WAYS.length);
    else if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) this.pick();
  };

  private point(at: number): void {
    if (at === this.at) return;
    this.at = at;
    sfx.pickup();
    this.draw();
  }

  /** A gamepad is not chosen: it works as soon as somebody touches it. */
  private pick(): void {
    const way = WAYS[this.at];
    if (way === 'pad') return;
    chooseScheme(way);
    sfx.choose();
    this.draw();
  }

  private draw(): void {
    const way = WAYS[this.at];
    this.plates.forEach(({ plate, label, note }, i) => {
      plate.setTexture(i === this.at ? 'menu-button-on' : 'menu-button');
      label.setColor(i === this.at ? '#ffe9a3' : '#c2b6ab');
      const there = WAYS[i] !== 'pad' || padPresent();
      note.setText(WAYS[i] !== 'pad' ? (WAYS[i] === scheme() ? T.steer.chosen : '') : there ? T.steer.here : T.steer.away).setColor(there ? '#5fe0c4' : '#7d6c84');
    });
    this.about.setText(T.steer.about[way]);
    this.hint.setText(keyed(T.steer.hint, this.place));
    for (const line of this.list) line.destroy();
    this.list = keyList(this.scene, way, LIST.x, LIST.y, LIST.w, LIST.row, 35);
    this.root.add(this.list);
  }
}
