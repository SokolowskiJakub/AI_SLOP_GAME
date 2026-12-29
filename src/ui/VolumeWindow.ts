import type Phaser from 'phaser';
import { switchSound } from '../core/music';
import type { Place } from '../core/pad';
import { setVolume, sfx, unlockAudio } from '../core/sfx';
import { GROUPS, levelOf, STEPS, type Group } from '../core/volume';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel } from './frames';
import { follow, keyed } from './keyText';

const W = 1040, H = 720, X = (VIEW_W - W) / 2, Y = 170;
const ROW_Y = Y + 210, ROW = 74;
/** The bar: one block for every step. */
const BAR = { x: X + 430, w: 42, h: 34, gap: 4 };
/** Played after a change, so the new volume can be heard. */
const SAMPLE: Partial<Record<Group, () => void>> = { all: () => sfx.hit(), hero: () => sfx.swing(), foes: () => sfx.growl(), spells: () => sfx.fireball(), world: () => sfx.chest() };

/** Volume settings, opened from the title screen and from the pause. The scene that opens it also closes it. */
export class VolumeWindow {
  private root: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private rows: { label: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text }[];
  private at = 0;

  constructor(private scene: Phaser.Scene, place: Place) {
    unlockAudio();
    const text = (x: number, y: number, value: string, size: number, color: string, font = FONT) => scene.add.text(x, y, value, { fontFamily: font, fontSize: `${size}px`, color });
    // The backdrop takes all clicks, so nothing underneath reacts to them.
    const back = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.8).setOrigin(0).setInteractive();
    back.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
    this.gfx = scene.add.graphics();
    this.rows = GROUPS.map((group, i) => {
      const y = ROW_Y + i * ROW;
      return { label: text(X + 80, y, T.volume.groups[group], 40, '#c2b6ab').setOrigin(0, 0.5), value: text(X + W - 60, y, '', 34, '#efe6d2').setOrigin(1, 0.5) };
    });
    const zones = GROUPS.map((group, i) => {
      const zone = scene.add.zone(X + 40, ROW_Y + i * ROW, W - 80, ROW).setOrigin(0, 0.5).setInteractive({ useHandCursor: true }).setName(`volume-${group}`);
      const pick = (p: Phaser.Input.Pointer) => { if (p.worldX > BAR.x - 50) this.set(i, Math.ceil((p.worldX - BAR.x) / (BAR.w + BAR.gap))); };
      zone.on('pointerover', () => { this.at = i; this.draw(); });
      zone.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown) pick(p); });
      zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); pick(p); });
      return zone;
    });
    this.root = scene.add.container(0, 0, [
      back, panel(scene, X, Y, W, H),
      text(VIEW_W / 2, Y + 86, T.volume.title, 100, '#efe6d2', FONT_TITLE).setOrigin(0.5),
      this.gfx, ...this.rows.flatMap((r) => [r.label, r.value]), ...zones,
      follow(text(VIEW_W / 2, Y + H - 50, '', 30, '#e8a93c').setOrigin(0.5), () => keyed(T.volume.hint, place)),
    ]).setDepth(100);
    scene.input.keyboard!.on('keydown', this.onKey);
    this.draw();
  }

  close(): void {
    this.scene.input.keyboard!.off('keydown', this.onKey);
    this.root.destroy();
  }

  private onKey = (e: KeyboardEvent): void => {
    const move = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code], turn = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (move) { this.at = (this.at + move + GROUPS.length) % GROUPS.length; this.draw(); }
    if (turn) this.set(this.at, levelOf(GROUPS[this.at]) + turn);
  };

  private set(row: number, level: number): void {
    const group = GROUPS[row], before = levelOf(group);
    this.at = row;
    setVolume(group, level);
    // Turning a knob means the player wants to hear something, even after muting with M.
    switchSound(0);
    if (levelOf(group) !== before) SAMPLE[group]?.();
    this.draw();
  }

  private draw(): void {
    this.gfx.clear();
    this.gfx.fillStyle(0x2a2234, 1).fillRect(X + 40, ROW_Y + this.at * ROW - ROW / 2 + 4, W - 80, ROW - 8);
    GROUPS.forEach((group, i) => {
      const level = levelOf(group), y = ROW_Y + i * ROW - BAR.h / 2, { label, value } = this.rows[i];
      label.setColor(i === this.at ? '#e8a93c' : '#c2b6ab');
      value.setText(`${(level / STEPS) * 100}%`).setAlpha(level ? 1 : 0.5);
      for (let n = 0; n < STEPS; n++) {
        const x = BAR.x + n * (BAR.w + BAR.gap), [top, mid] = n < level ? (i === this.at ? [0xffe9a3, 0xe8a93c] : [0x8ff0dc, 0x2f8f86]) : [0x1d1826, 0x0e0b14];
        this.gfx.fillStyle(0x07050b, 1).fillRect(x - 2, y - 2, BAR.w + 4, BAR.h + 4).fillStyle(mid, 1).fillRect(x, y, BAR.w, BAR.h).fillStyle(top, 1).fillRect(x, y, BAR.w, 4);
      }
    });
  }
}

/** A clickable label in the pause. */
export function textButton(scene: Phaser.Scene, x: number, y: number, name: string, text: string, open: () => void): Phaser.GameObjects.Text {
  const label = scene.add.text(x, y, '', { fontFamily: FONT, fontSize: '34px', color: '#a596a0', padding: { x: 14, y: 10 } }).setName(name).setInteractive({ useHandCursor: true });
  follow(label, () => keyed(text, 'pause'));
  label.on('pointerover', () => label.setColor('#e8a93c'));
  label.on('pointerout', () => label.setColor('#a596a0'));
  label.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); open(); });
  return label;
}
