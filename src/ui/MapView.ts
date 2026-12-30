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
export const MINI: MapSize = { w: 30, h: 20, gapX: 6, gapY: 4, hall: 8, glyph: 2, large: false };
/** The one in the pause window; five rows of rooms keep their distance from its frame. */
export const MEDIUM: MapSize = { w: 52, h: 30, gapX: 10, gapY: 6, hall: 12, glyph: 3, large: false };
/** The large one is made of the pictures ui-room-*, ui-sign-* and ui-hall-*, which already have the right size. */
export const LARGE: MapSize = { w: 142, h: 94, gapX: 24, gapY: 20, hall: 30, glyph: 1, large: true };
/** Rooms seen only through the door are dark. */
const UNLIT = 0x6f6878;

/** Floor map centred on the given point; redrawn only when something has changed. */
export class MapView {
  readonly root: Phaser.GameObjects.Container;
  /** What is on it now. */
  cells: MapCell[] = [];
  /** The middles of its rooms, measured from its own middle. */
  places: { x: number; y: number }[] = [];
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
    this.places = [];
    this.here = this.arrow = null;
    this.root.removeAll(true);
    const { w, h, gapX, gapY } = this.size;
    const gx = cells.map((c) => c.room.gx), gy = cells.map((c) => c.room.gy);
    const midX = (Math.min(...gx) + Math.max(...gx)) / 2, midY = (Math.min(...gy) + Math.max(...gy)) / 2;
    const at = (c: MapCell) => ({ x: Math.round((c.room.gx - midX) * (w + gapX)), y: Math.round((c.room.gy - midY) * (h + gapY)) });
    // On the small maps the gaps are so narrow that the frames would cover the passages
    const halls = new Set<string>(), join = () => { for (const c of cells) if ((c.room.visited && !c.outline) || (all && c.room.kind !== 'secret')) this.drawHalls(c, at(c), halls); };
    if (this.size.large) join();
    for (const c of cells) { this.places.push(at(c)); this.drawCell(c, at(c)); }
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
      const image = this.scene.add.image((x + next) / 2, y + (dy * (h + gapY)) / 2, large ? `ui-hall-${dx ? 'lying' : 'standing'}` : hallArt(this.scene, dx ? gapX : gapY, hall, dx !== 0));
      this.root.add(image.setScale(large ? 1 : 2).setData('room', outer));
    }
  }

  private drawCell(cell: MapCell, { x, y }: { x: number; y: number }): void {
    if (this.size.large) return this.drawLarge(cell, x, y);
    const { w, h, glyph } = this.size, { room, outline, mark, look, locked, left } = cell;
    const seen = room.visited && !outline, x0 = x - w / 2, y0 = y - h / 2;
    this.root.add(this.scene.add.image(x, y, roomArt(this.scene, w, h, look, outline ? 'outline' : seen ? 'seen' : 'known')).setScale(2));
    const stamp = (key: string) => this.root.add(this.scene.add.image(x, y + 1, `map-${key}`).setScale(glyph));
    if (locked) this.root.add(this.scene.add.image(x0 + w - glyph * 3, y0 + h - glyph * 3, 'map-lock').setScale(Math.max(1, glyph - 1)));
    // A small cell fits one glyph; a dot in the corner says there is something more.
    const marks = [...(mark ? [mark] : []), ...left.map((l) => l.mark)];
    if (marks[0]) stamp(marks[0]);
    else if (!seen) stamp('unknown');
    if (marks.length > 1) this.root.add(this.scene.add.rectangle(x0 + w - glyph * 2.5, y0 + glyph * 2.5, glyph * 1.5, glyph * 1.5, 0xffe9a3));
  }

  private drawLarge({ room, outline, mark, look, locked, left }: MapCell, x: number, y: number): void {
    const { w, h } = this.size, seen = room.visited && !outline, first = this.root.length, shown = left.slice(0, 4);
    const put = (key: string, sx: number, sy: number, scale = 1) => { const image = this.scene.add.image(sx, sy, `ui-${key}`).setScale(scale); this.root.add(image); return image; };
    const picture = put(outline ? 'room-outline' : `room-${look}`, x, y);
    if (!outline && !seen) picture.setTint(UNLIT);
    // The upper third of the picture is the wall behind the floor, so signs stand a little lower
    if (mark) put(`sign-${mark}`, x, shown.length ? y - 12 : y + 6, shown.length ? 0.85 : 1);
    // Its spells are taken, but it is still worth knowing where the books are
    else if (look === 'grimoire' && !shown.length) put('sign-spell', x, y + 8).setAlpha(0.45);
    else if (!seen) put('sign-unknown', x, y + 4).setAlpha(outline ? 0.55 : 0.9);
    shown.forEach((l, i) => this.root.add(fitIcon(this.scene.add.image(x + (i - (shown.length - 1) / 2) * 33, mark ? y + 28 : y + 8, 'px'), l.icon, 32)));
    if (locked) put('sign-lock', x + w / 2 - 14, y + h / 2 - 15, 0.72);
    // While the sheet rolls out, a room appears as a whole
    for (const o of this.root.list.slice(first)) o.setData('room', x);
  }

  private pointAt({ x, y }: { x: number; y: number }): void {
    const { w, h, large } = this.size;
    this.root.add(this.here = this.scene.add.image(x, y, large ? 'ui-room-here' : hereArt(this.scene, w, h)).setScale(large ? 1 : 2).setData('room', x));
    if (large) this.root.add(this.arrow = this.scene.add.image(x, y - h / 2 - 14, 'ui-sign-here').setData({ y: y - h / 2 - 14, room: x }));
  }
}
