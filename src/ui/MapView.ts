import type Phaser from 'phaser';
import { DIRS, type Dir } from '../world/grid';
import type { Room } from '../world/dungeon';
import { mapCells, type MapCell } from '../world/map';
import { fitIcon } from './icons';

export interface MapSize {
  /** Size of a room and the gap between rooms. */
  w: number; h: number; gapX: number; gapY: number;
  /** Glyph scale. */
  glyph: number;
  /** Whether to show the things left behind with their real drawings. */
  icons: boolean;
}
export const MINI: MapSize = { w: 34, h: 23, gapX: 6, gapY: 5, glyph: 2, icons: false };
export const MEDIUM: MapSize = { w: 58, h: 34, gapX: 11, gapY: 8, glyph: 3, icons: false };
export const LARGE: MapSize = { w: 142, h: 94, gapX: 24, gapY: 20, glyph: 4, icons: true };

/** Floor map centred on the given point; redrawn only when something has changed. */
export class MapView {
  readonly root: Phaser.GameObjects.Container;
  private drawn = '';

  constructor(private scene: Phaser.Scene, x: number, y: number, private size: MapSize) {
    this.root = scene.add.container(x, y);
  }

  /** all: with the outlines of rooms that nobody has seen yet; short: only what the hero still remembers; told: with what is in the special ones. */
  update(rooms: Room[], here: Room, all = false, short = false, told = false): void {
    const cells = mapCells(rooms, here, all, short, told);
    const state = cells.map((c) => `${c.room.seed}${c.here}${c.room.visited}${c.outline}${Object.keys(c.room.doors)}${c.locked}${c.mark}${c.left.map((l) => l.icon)}`).join();
    if (state === this.drawn) return;
    this.drawn = state;
    this.root.removeAll(true);
    const { w, h, gapX, gapY } = this.size;
    const gx = cells.map((c) => c.room.gx), gy = cells.map((c) => c.room.gy);
    const midX = (Math.min(...gx) + Math.max(...gx)) / 2, midY = (Math.min(...gy) + Math.max(...gy)) / 2;
    const gfx = this.scene.add.graphics();
    this.root.add(gfx);
    const at = (c: MapCell) => ({ x: Math.round((c.room.gx - midX) * (w + gapX)), y: Math.round((c.room.gy - midY) * (h + gapY)) });
    for (const c of cells) if ((c.room.visited && !c.outline) || (all && c.room.kind !== 'secret')) this.drawDoors(gfx, c, at(c));
    for (const c of cells) this.drawCell(gfx, c, at(c));
  }

  private drawDoors(gfx: Phaser.GameObjects.Graphics, { room }: MapCell, { x, y }: { x: number; y: number }): void {
    const { w, h, gapX, gapY, glyph } = this.size, thick = glyph * 4;
    for (const d of Object.keys(room.doors) as Dir[]) {
      const { dx, dy } = DIRS[d];
      gfx.fillStyle(0x7d6c84, 1);
      if (dx) gfx.fillRect(dx > 0 ? x + w / 2 : x - w / 2 - gapX, y - thick / 2, gapX, thick);
      else gfx.fillRect(x - thick / 2, dy > 0 ? y + h / 2 : y - h / 2 - gapY, thick, gapY);
    }
  }

  private drawCell(gfx: Phaser.GameObjects.Graphics, cell: MapCell, { x, y }: { x: number; y: number }): void {
    const { w, h, glyph, icons } = this.size, { room, outline, here, mark, locked, left } = cell;
    const line = glyph, seen = room.visited && !outline, x0 = x - w / 2, y0 = y - h / 2;
    const [edge, fill, shine] = here ? [0xe8a93c, 0x7a5a34, 0x96703f]
      : room.kind === 'final' && !outline ? [0xc23a3a, 0x4a1822, 0x5f1f2b]
      : seen ? [0x857a90, 0x4b4257, 0x5d526b] : [0x372d45, 0x15111c, 0x1d1826];
    gfx.fillStyle(0x07050b, 1).fillRect(x0 - line / 2, y0 - line / 2, w + line, h + line);
    gfx.fillStyle(edge, 1).fillRect(x0, y0, w, h);
    gfx.fillStyle(fill, 1).fillRect(x0 + line, y0 + line, w - 2 * line, h - 2 * line);
    gfx.fillStyle(shine, 1).fillRect(x0 + line, y0 + line, w - 2 * line, line);

    const stamp = (key: string, sx: number, sy: number) => this.root.add(this.scene.add.image(sx, sy, `map-${key}`).setScale(glyph));
    if (locked) this.root.add(this.scene.add.image(x0 + w - line * 3, y0 + h - line * 3, 'map-lock').setScale(Math.max(1, glyph - 1)));
    if (!icons) {
      // A small cell fits one glyph; a dot in the corner says there is something more.
      const marks = [...(mark ? [mark] : []), ...left.map((l) => l.mark)];
      if (marks[0]) stamp(marks[0], x, y + 1);
      else if (!seen) stamp('unknown', x, y + 1);
      if (marks.length > 1) this.root.add(this.scene.add.rectangle(x0 + w - line * 2.5, y0 + line * 2.5, line * 1.5, line * 1.5, 0xffe9a3));
      return;
    }
    const shown = left.slice(0, 4);
    if (mark) stamp(mark, x, shown.length ? y - 18 : y);
    else if (!seen) stamp('unknown', x, y);
    shown.forEach((l, i) => this.root.add(fitIcon(this.scene.add.image(x + (i - (shown.length - 1) / 2) * 33, mark ? y + 25 : y, 'px'), l.icon, 32)));
  }
}
