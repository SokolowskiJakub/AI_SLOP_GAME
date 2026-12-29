import type Phaser from 'phaser';
import { actionsOf, bind, canBind, isChanged, restoreKeys, type Action } from '../core/bindings';
import { chooseScheme, onSteering, scheme, steering, type Steering } from '../core/controls';
import { padPresent, type Place } from '../core/pad';
import { sfx } from '../core/sfx';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel } from './frames';
import { keyed, namesOf } from './keyText';

const W = 1560, H = 960, X = (VIEW_W - W) / 2, Y = (VIEW_H - H) / 2;
const WAYS: readonly Steering[] = ['mouse', 'arrows', 'pad'];
const PLATE = { y: Y + 190, step: 440, scale: 0.8 };
/** The buttons of a gamepad stand in two columns, the keys in three. */
const LIST = { x: X + 230, y: Y + 440, w: 590, row: 54, size: 35 };
const KEYS = { x: X + 50, y: Y + 408, w: 490, row: 58, columns: 3, size: 31 };
const GOLD = '#e8a93c', LIT = '#ffe9a3', PLAIN = '#efe6d2', DIM = '#c2b6ab', GREEN = '#5fe0c4', RED = '#e8655a';

/** The keys and what they do, in two columns. */
export function keyList(scene: Phaser.Scene, way: Steering, x: number, y: number, column: number, row: number, size: number): Phaser.GameObjects.Text[] {
  const list = T.controls[way], half = Math.ceil(list.length / 2);
  const text = (tx: number, ty: number, value: string, color: string) => scene.add.text(tx, ty, value, { fontFamily: FONT, fontSize: `${size}px`, color });
  return list.flatMap(([key, what], i) => {
    const tx = x + Math.floor(i / half) * column, ty = y + (i % half) * row;
    return [text(tx, ty, keyed(key), GOLD), text(tx + 210, ty, what, PLAIN)];
  });
}

/** One line of the list: an action with its key, or the way back to the usual keys. */
interface Row { action: Action | null; x: number; y: number; column: number; key: Phaser.GameObjects.Text; what: Phaser.GameObjects.Text; back: Phaser.GameObjects.Rectangle }

/** The choice between the mouse and the arrow keys, the keys of each of them to change, and what the buttons of a gamepad do. The scene that opens it also closes it. */
export class ControlsWindow {
  private root: Phaser.GameObjects.Container;
  private plates: { plate: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; note: Phaser.GameObjects.Text }[];
  private about: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private list: Phaser.GameObjects.Text[] = [];
  private rows: Row[] = [];
  private at = WAYS.indexOf(steering());
  /** The line under the cursor; -1 while the plates at the top are. */
  private row = -1;
  /** The action that waits for its new key. As long as there is one, no key does anything else. */
  private waiting: Action | null = null;
  private refused = false;
  private forget: () => void;

  constructor(private scene: Phaser.Scene, private place: Place) {
    // The backdrop takes all clicks, so nothing underneath reacts to them
    const back = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.8).setOrigin(0).setInteractive();
    this.onClick(back, () => {});
    this.plates = WAYS.map((way, i) => {
      const x = VIEW_W / 2 + (i - 1) * PLATE.step, plate = scene.add.image(x, PLATE.y, 'menu-button').setScale(PLATE.scale).setName(`controls-${way}`).setInteractive();
      plate.on('pointerover', () => this.point(i));
      this.onClick(plate, () => { this.point(i); this.pick(); });
      return { plate, label: this.text(x, PLATE.y - 2, T.steer.names[way], 40, DIM).setOrigin(0.5).setShadow(0, 3, '#07050b', 0), note: this.text(x, PLATE.y + 62, '', 28, GREEN).setOrigin(0.5) };
    });
    this.about = this.text(VIEW_W / 2, Y + 322, '', 30, DIM).setOrigin(0.5);
    this.hint = this.text(VIEW_W / 2, Y + H - 46, '', 30, GOLD).setOrigin(0.5);
    this.root = scene.add.container(0, 0, [back, panel(scene, X, Y, W, H), this.text(VIEW_W / 2, Y + 80, T.menu.controls, 100, PLAIN, FONT_TITLE).setOrigin(0.5), ...this.plates.flatMap(({ plate, label, note }) => [plate, label, note]), this.about, this.hint]).setDepth(5000).setName('controls');
    // The right button may become a key like any other
    scene.input.mouse?.disableContextMenu();
    scene.input.keyboard!.on('keydown', this.onKey);
    // Taking up a gamepad shows what its buttons do
    this.forget = onSteering(() => { if (steering() === 'pad') this.at = WAYS.indexOf('pad'); this.waiting = null; this.draw(); });
    this.draw();
  }

  /** The next key belongs to an action; whoever opened the window must not act on it. */
  get listening(): boolean { return this.waiting !== null; }

  close(): void {
    this.forget();
    this.scene.input.keyboard!.off('keydown', this.onKey);
    this.root.destroy();
  }

  private text(x: number, y: number, value: string, size: number, color: string, font = FONT): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, value, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', lineSpacing: 6 });
  }

  /** While a key is awaited, every click anywhere is that key. */
  private onClick(thing: Phaser.GameObjects.GameObject, act: () => void): void {
    thing.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      if (this.waiting) this.hear(`Mouse${p.button}`);
      else if (p.button === 0) act();
    });
  }

  private onKey = (e: KeyboardEvent): void => {
    if (this.waiting) {
      // A gamepad only pretends to press keys; the one thing it can do here is to go back
      if (e.code === 'Escape') this.listen(null);
      else if (e.isTrusted && !e.repeat) this.hear(e.code);
      return;
    }
    const by = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[e.code];
    if (by) this.step(by[0], by[1]);
    else if (!e.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(e.code)) this.pick();
  };

  private hear(code: string): void {
    const action = this.waiting!, way = WAYS[this.at];
    if (way === 'pad') return;
    if (!canBind(code)) {
      this.refused = true;
      sfx.locked();
      return this.mark();
    }
    this.waiting = null;
    sfx.choose();
    bind(way, action, code);
  }

  private listen(action: Action | null): void {
    this.waiting = action;
    this.refused = false;
    sfx.pickup();
    this.mark();
  }

  /** From the plates down to the list and back; in the list also to the next column. */
  private step(dx: number, dy: number): void {
    const here = this.rows[this.row];
    if (!here) {
      if (dx) this.point((this.at + dx + WAYS.length) % WAYS.length);
      else if (dy > 0 && this.rows.length) this.light(0);
      return;
    }
    if (dy) {
      // Up from the top of a column to the plates, down from its end to the last line
      const next = this.rows[this.row + dy], same = next?.action && here.action && next.column === here.column;
      return this.light(same ? this.row + dy : dy > 0 ? this.rows.length - 1 : here.action ? -1 : this.row - 1);
    }
    if (!here.action) return;
    const next = this.rows.filter((r) => r.action && r.column === (here.column + dx + KEYS.columns) % KEYS.columns);
    this.light(this.rows.indexOf(next.reduce((a, b) => (Math.abs(b.y - here.y) < Math.abs(a.y - here.y) ? b : a))));
  }

  private light(row: number): void {
    if (row === this.row) return;
    this.row = row;
    sfx.pickup();
    this.mark();
  }

  private point(at: number): void {
    if (this.waiting || (at === this.at && this.row < 0)) return;
    this.at = at;
    this.row = -1;
    sfx.pickup();
    this.draw();
  }

  /** A gamepad is not chosen: it works as soon as somebody touches it. */
  private pick(): void {
    const way = WAYS[this.at], here = this.rows[this.row];
    if (way === 'pad') return;
    if (here?.action) return this.listen(here.action);
    sfx.choose();
    if (here) return restoreKeys(way);
    chooseScheme(way);
    this.draw();
  }

  private draw(): void {
    const way = WAYS[this.at];
    for (const thing of [...this.list, ...this.rows.flatMap((r) => [r.back, r.key, r.what])]) thing.destroy();
    this.list = way === 'pad' ? keyList(this.scene, way, LIST.x, LIST.y, LIST.w, LIST.row, LIST.size) : [];
    this.rows = way === 'pad' ? [] : [...actionsOf(way), null].map((action, i, all) => this.write(action, i, Math.ceil((all.length - 1) / KEYS.columns)));
    this.row = Math.min(this.row, this.rows.length - 1);
    this.root.add([...this.list, ...this.rows.flatMap((r) => [r.back, r.key, r.what])]);
    this.about.setText(T.steer.about[way]);
    this.mark();
  }

  private write(action: Action | null, i: number, high: number): Row {
    const column = Math.floor(i / high), x = action ? KEYS.x + column * KEYS.w : (VIEW_W - KEYS.w) / 2 + 7, y = action ? KEYS.y + (i % high) * KEYS.row : Y + H - 124;
    const back = this.scene.add.rectangle(x, y, KEYS.w - 14, KEYS.row - 8, 0x2a1f35).setOrigin(0, 0.5).setName(`key-${action ?? 'restore'}`).setInteractive();
    back.on('pointerover', () => { if (!this.waiting) this.light(i); });
    this.onClick(back, () => { this.row = i; this.pick(); });
    return {
      action, x, y, column, back,
      what: this.text(action ? x + 14 : VIEW_W / 2, y, action ? T.steer.actions[action] : T.steer.restore, KEYS.size, PLAIN).setOrigin(action ? 0 : 0.5, 0.5),
      key: this.text(x + KEYS.w - 28, y, '', KEYS.size, GOLD).setOrigin(1, 0.5),
    };
  }

  /** Colours and names, without writing the lists anew. */
  private mark(): void {
    const way = WAYS[this.at];
    this.plates.forEach(({ plate, label, note }, i) => {
      const lit = i === this.at;
      plate.setTexture(lit && this.row < 0 ? 'menu-button-on' : 'menu-button');
      label.setColor(lit ? LIT : DIM);
      const there = WAYS[i] !== 'pad' || padPresent();
      note.setText(WAYS[i] !== 'pad' ? (WAYS[i] === scheme() ? T.steer.chosen : '') : there ? T.steer.here : T.steer.away).setColor(there ? GREEN : '#7d6c84');
    });
    this.rows.forEach(({ action, key, what, back }, i) => {
      const lit = i === this.row, waits = action !== null && action === this.waiting;
      back.setFillStyle(0x3a2a48, lit ? 1 : 0.35);
      if (action && way !== 'pad') key.setText(waits ? T.steer.press : namesOf(action, way)).setColor(waits ? GREEN : lit ? LIT : GOLD);
      else if (way !== 'pad') what.setColor(!isChanged(way) ? '#7d6c84' : lit ? LIT : GOLD);
    });
    this.hint.setText(keyed(this.refused ? T.steer.refused : this.waiting ? T.steer.listening : this.row >= 0 ? T.steer.keys : way === 'pad' ? T.steer.hint : `${T.steer.hint}     ${T.steer.click}`, this.place)).setColor(this.refused ? RED : this.waiting ? GREEN : GOLD);
  }
}
