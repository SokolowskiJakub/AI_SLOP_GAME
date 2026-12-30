import type Phaser from 'phaser';
import { DIRS, type Dir } from '../world/grid';
import type { Room } from '../world/dungeon';
import { mapCells, type MapCell } from '../world/map';
import { fitIcon } from './icons';
import { hallArt, hereArt, roomArt } from './mapArt';

export interface MapSize {
  /** Size of a room and the gap between rooms, in even numbers. */
  w: number; h: number; gapX: number; gapY: number;
  /** How wide the passages are. */
  hall: number;
  /** Glyph scale. */
  glyph: number;
  /** The large one lies on paper, shows the things left behind with their real drawings and has an arrow over the hero. */
  large: boolean;
}
export const MINI: MapSize = { w: 34, h: 24, gapX: 6, gapY: 4, hall: 8, glyph: 2, large: false };
export const MEDIUM: MapSize = { w: 58, h: 34, gapX: 10, gapY: 8, hall: 12, glyph: 3, large: false };
export const LARGE: MapSize = { w: 142, h: 94, gapX: 24, gapY: 20, hall: 28, glyph: 4, large: true };

/** Floor map centred on the given point; redrawn only when something has changed. */
export class MapView {
  readonly root: Phaser.GameObjects.Container;
  /** What is on it now. */
  cells: MapCell[] = [];
  private drawn = '';
  private here: Phaser.GameObjects.Image | null = null;
  private arrow: Phaser.GameObjects.Image | null = null;

  constructor(private scene: Phaser.Scene, x: number, y: number, private size: MapSize) {
    this.root = scene.add.container(x, y);
  }

  /** all: with the outlines of rooms that nobody has seen yet; short: only what the hero still remembers; told: with what is in the special ones. Returns whether anything has changed. */
  update(rooms: Room[], here: Room, all = false, short = false, told = false): boolean {
    const beat = Math.sin(this.scene.time.now / 260);
    this.here?.setAlpha(0.8 + beat * 0.2);
    this.arrow?.setY(this.arrow.getData('y') + Math.round(beat * 2) * 2);
    const cells = mapCells(rooms, here, all, short, told);
    const state = cells.map((c) => `${c.room.seed}${c.here}${c.room.visited}${c.outline}${Object.keys(c.room.doors)}${c.locked}${c.mark}${c.look}${c.left.map((l) => l.icon)}`).join();
    if (state === this.drawn) return false;
    this.drawn = state;
    this.cells = cells;
    this.here = this.arrow = null;
    this.root.removeAll(true);
    const { w, h, gapX, gapY } = this.size;
    const gx = cells.map((c) => c.room.gx), gy = cells.map((c) => c.room.gy);
    const midX = (Math.min(...gx) + Math.max(...gx)) / 2, midY = (Math.min(...gy) + Math.max(...gy)) / 2;
    const at = (c: MapCell) => ({ x: Math.round((c.room.gx - midX) * (w + gapX)), y: Math.round((c.room.gy - midY) * (h + gapY)) });
    // On the small maps the gaps are so narrow that the frames would cover the passages
    const halls = new Set<string>(), join = () => { for (const c of cells) if ((c.room.visited && !c.outline) || (all && c.room.kind !== 'secret')) this.drawHalls(c, at(c), halls); };
    if (this.size.large) join();
    for (const c of cells) this.drawCell(c, at(c));
    if (!this.size.large) join();
    const mine = cells.find((c) => c.here);
    if (mine) this.pointAt(at(mine));
    return true;
  }

  private drawHalls({ room }: MapCell, { x, y }: { x: number; y: number }, done: Set<string>): void {
    const { w, h, gapX, gapY, hall, large } = this.size;
    for (const [d, to] of Object.entries(room.doors) as [Dir, number][]) {
      const { dx, dy } = DIRS[d], key = [room.id, to].sort().join();
      if (done.has(key)) continue;
      done.add(key);
      // It appears together with the room further from the middle
      const next = x + dx * (w + gapX), outer = Math.abs(next) > Math.abs(x) ? next : x;
      this.root.add(this.scene.add.image((x + next) / 2, y + (dy * (h + gapY)) / 2, hallArt(this.scene, dx ? gapX : gapY, hall, dx !== 0, large)).setScale(2).setData('room', outer));
    }
  }

  private drawCell(cell: MapCell, { x, y }: { x: number; y: number }): void {
    const { w, h, glyph, large } = this.size, { room, outline, mark, look, locked, left } = cell;
    const seen = room.visited && !outline, x0 = x - w / 2, y0 = y - h / 2, first = this.root.length;
    this.root.add(this.scene.add.image(x, y, roomArt(this.scene, w, h, look, outline ? 'outline' : seen ? 'seen' : 'known', large)).setScale(2));
    const stamp = (key: string, sx: number, sy: number) => this.root.add(this.scene.add.image(sx, sy, `map-${key}`).setScale(glyph).setAlpha(outline && large ? 0.6 : 1));
    if (locked) this.root.add(this.scene.add.image(x0 + w - glyph * 3, y0 + h - glyph * 3, 'map-lock').setScale(Math.max(1, glyph - 1)));
    if (!large) {
      // A small cell fits one glyph; a dot in the corner says there is something more.
      const marks = [...(mark ? [mark] : []), ...left.map((l) => l.mark)];
      if (marks[0]) stamp(marks[0], x, y + 1);
      else if (!seen) stamp('unknown', x, y + 1);
      if (marks.length > 1) this.root.add(this.scene.add.rectangle(x0 + w - glyph * 2.5, y0 + glyph * 2.5, glyph * 1.5, glyph * 1.5, 0xffe9a3));
      return;
    }
    const shown = left.slice(0, 4);
    if (mark) stamp(mark, x, shown.length ? y - 14 : y + 2);
    // Its spells are taken, but it is still worth knowing where the books are
    else if (look === 'grimoire' && !shown.length) this.root.add(this.scene.add.image(x, y + 2, 'map-spell').setScale(glyph).setAlpha(0.4));
    else if (!seen) stamp('unknown', x, y);
    shown.forEach((l, i) => this.root.add(fitIcon(this.scene.add.image(x + (i - (shown.length - 1) / 2) * 33, mark ? y + 24 : y, 'px'), l.icon, 32)));
    // While the sheet rolls out, a room appears as a whole
    for (const o of this.root.list.slice(first)) o.setData('room', x);
  }

  private pointAt({ x, y }: { x: number; y: number }): void {
    const { w, h, large } = this.size;
    this.root.add(this.here = this.scene.add.image(x, y, hereArt(this.scene, w, h)).setScale(2).setData('room', x));
    if (large) this.root.add(this.arrow = this.scene.add.image(x, y - h / 2 - 12, 'menu-marker').setScale(0.6).setData({ y: y - h / 2 - 12, room: x }));
  }
}
