import type Phaser from 'phaser';
import { heroStats, judge, showChange, showStat, type StatId } from '../data/stats';
import type { Player } from '../game/Player';
import { FONT, HUD_H, ZOOM } from '../view';
import { fitIcon } from './icons';

export const BETTER = '#7ee06a', WORSE = '#ff6b5e';
const X = 12, Y = HUD_H + 36, ROW = 42;
/** How long a change stays on the screen, in seconds, and how long it fades. */
const HOLD = 6, FADE = 0.8;

interface Row { id: StatId; value: Phaser.GameObjects.Text; change: Phaser.GameObjects.Text; /** Value before the changes shown now. */ before: number; last: number; t: number }

/** A column of statistics along the left wall. Whatever changes shows by how much: green for better, red for worse. */
export class StatsView {
  private rows: Row[];
  private root: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, readonly player: Player) {
    // Under all windows and messages
    this.root = scene.add.container(0, 0).setName('stats').setDepth(-1);
    const text = (x: number, y: number, size: number) => scene.add.text(x, y, '', { fontFamily: FONT, fontSize: `${size}px`, color: '#efe6d2', stroke: '#0b0910', strokeThickness: 6 }).setOrigin(0, 0.5);
    this.rows = heroStats(player).map(({ id, icon, now }, i) => {
      const y = Y + i * ROW, value = text(X + 42, y, 27), change = text(0, y, 27);
      this.root.add([fitIcon(scene.add.image(X + 18, y, 'px'), icon, 32), value, change]);
      return { id, value, change, before: now, last: now, t: 0 };
    });
  }

  destroy(): void { this.root.destroy(); }

  update(dt: number): void {
    const p = this.player;
    // The hero must stay visible when standing behind the column.
    const under = p.x * ZOOM < 240 && HUD_H + p.y * ZOOM < Y + this.rows.length * ROW + 30;
    this.root.setAlpha(this.root.alpha + ((under ? 0.3 : 0.9) - this.root.alpha) * Math.min(1, dt * 8));
    heroStats(p).forEach((stat, i) => {
      const row = this.rows[i];
      if (stat.now !== row.last) {
        // Several things taken one after another add up into one number.
        if (row.t <= 0) row.before = row.last;
        row.last = stat.now;
        row.t = HOLD;
      }
      row.t -= dt;
      const change = stat.now - row.before, verdict = row.t > 0 ? judge(stat, change) : 0, color = verdict > 0 ? BETTER : verdict < 0 ? WORSE : '#efe6d2';
      recolour(row.value.setText(showStat(stat)), color);
      recolour(row.change.setText(verdict ? showChange(stat, change) : ''), color).setX(row.value.x + row.value.width + 6).setAlpha(Math.min(1, row.t / FADE));
    });
  }
}

/** Phaser draws the whole text again on every setColor, even with the same colour, and that is slow when done every frame. */
export const recolour = (text: Phaser.GameObjects.Text, color: string): Phaser.GameObjects.Text => (text.style.color === color ? text : text.setColor(color));
