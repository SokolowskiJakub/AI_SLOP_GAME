import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { MapMark } from '../world/map';
import { FONT, FONT_TITLE, HUD_H, VIEW_H, VIEW_W } from '../view';
import { LARGE, MapView } from './MapView';

/** The sheet (ui-map-sheet) and what stands where on it. Its rollers reach over the bar at the top of the screen. */
const W = 1350, H = 860, X = (VIEW_W - W) / 2, Y = 146, CENTRE = { x: VIEW_W / 2, y: Y + 421 };
/** Seconds of rolling the sheet out and back in. It has to be quick: a fight does not wait for it. */
const OUT = 0.24, IN = 0.11;
/** The lines of the legend: the first one, from one to the next, the most there can be, the space between two signs and the size of a sign. */
const LEGEND = { y: Y + 733, row: 37, rows: 3, gap: 24, w: 890, sign: 32, font: 25 };
const TITLE = { y: Y + 74, w: 400 };
/** Where the middle of a roller is in its picture; the rest is the shadow it throws on the sheet. */
const ROLLER = 0.35;
const INK = '#3a2110';

/** Drawings in ink for places where there are no rooms: the compass rather at the top and the rat at the bottom, both as far to the sides as they can. */
const DOODLES = [{ key: 'ui-map-rose', w: 156, h: 156, side: -1 }, { key: 'ui-map-rat', w: 166, h: 106, side: 1 }].map((d) => ({ ...d, at: placesOf(d.h, d.side) }));
/** The part of the sheet for rooms, measured from the middle of the map, and the hole burnt in it. */
function placesOf(h: number, side: number): [number, number][] {
  const at: [number, number][] = [];
  for (let x = -498; x <= 498; x += 83) for (let y = -278 + h / 2; y <= 278 - h / 2; y += 20) at.push([x, y]);
  // The far side of the sheet comes first, then the edge above or below
  const worth = ([x, y]: [number, number]) => Math.abs(x) * 2 + (Math.sign(x) === side ? 90 : 0) + side * y;
  return at.sort((a, b) => worth(b) - worth(a));
}
const HOLE = { x: 520, y: 262, w: 120, h: 120 };

/** The large map on a sheet that rolls out from the middle while the key is held, with a legend of what is on it. */
export class MapWindow {
  readonly root: Phaser.GameObjects.Container;
  private map: MapView;
  private sheet: Phaser.GameObjects.Image;
  private shade: Phaser.GameObjects.Rectangle;
  private rollers: Phaser.GameObjects.Image[];
  private title: Phaser.GameObjects.Text;
  private legend: Phaser.GameObjects.Container;
  private doodles: Phaser.GameObjects.Image[];
  /** Whoever beat the boss of the floor has it confirmed. */
  private seal: Phaser.GameObjects.Image;
  /** How far it is rolled out, from 0 to 1. */
  open = 0;

  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setVisible(false);
    this.shade = scene.add.rectangle(0, HUD_H, VIEW_W, VIEW_H - HUD_H, 0x07050b).setOrigin(0);
    this.sheet = scene.add.image(X, Y, 'ui-map-sheet').setOrigin(0);
    this.title = scene.add.text(VIEW_W / 2, TITLE.y, '', { fontFamily: FONT_TITLE, fontSize: '62px', color: INK }).setOrigin(0.5);
    this.doodles = DOODLES.map(({ key }) => scene.add.image(0, 0, key));
    this.map = new MapView(scene, CENTRE.x, CENTRE.y, LARGE);
    this.seal = scene.add.image(X + 936, Y + 104, 'ui-map-seal').setAngle(12);
    this.legend = scene.add.container(0, 0);
    this.rollers = [false, true].map((right) => scene.add.image(0, Y + H / 2, 'ui-map-roller').setFlipX(right).setOrigin(right ? 1 - ROLLER : ROLLER, 0.5));
    this.root.add([this.shade, this.sheet, this.title, this.legend, ...this.doodles, this.map.root, this.seal, ...this.rollers]);
  }

  show(on: boolean, g: GameScene, dt: number): void {
    if (on && !this.open) sfx.pageturn();
    this.open = on ? Math.min(1, this.open + dt / OUT) : Math.max(0, this.open - dt / IN);
    this.root.setVisible(this.open > 0);
    if (!this.open) return;
    if (this.map.update(g.dungeon.rooms, g.room, g.player.has('map'), g.player.cursed('context'), g.player.weapon === 'tome')) {
      const marks = this.map.cells.flatMap((c) => [...(c.mark ? [c.mark] : c.look === 'grimoire' ? ['spell' as const] : c.room.visited && !c.outline ? [] : ['unknown' as const]), ...(c.locked ? ['lock' as const] : []), ...c.left.map((l) => l.mark)]);
      this.explain(marks);
      this.scribble();
    }
    this.title.setText(T.floorName(g.floor)).setScale(1).setScale(Math.min(1, TITLE.w / this.title.width));
    this.roll(g.dungeon.rooms.some((r) => r.kind === 'final' && r.cleared));
  }

  /** The legend of the given signs, or of all of them. */
  explain(marks: readonly string[] = Object.keys(T.legend), font = LEGEND.font): void {
    this.legend.removeAll(true);
    const { scene } = this, signs = (Object.entries(T.legend) as [MapMark, string][]).filter(([m]) => marks.includes(m)).map(([mark, text]) => {
      const label = scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: `${font}px`, color: INK }).setOrigin(0, 0.5);
      return { mark, label, wide: LEGEND.sign + 8 + label.width };
    });
    // Lines of a similar length, and not a full one with a single sign under it
    const total = signs.reduce((sum, s) => sum + s.wide + LEGEND.gap, 0), even = total / Math.ceil(total / LEGEND.w), rows: { signs: typeof signs; w: number }[] = [];
    for (const s of signs) {
      const row = rows.at(-1);
      if (!row || row.w + LEGEND.gap + s.wide > LEGEND.w || row.w + s.wide / 2 > even) rows.push({ signs: [s], w: s.wide }); else { row.signs.push(s); row.w += LEGEND.gap + s.wide; }
    }
    // On a floor that has everything the text is a little smaller
    if (rows.length > LEGEND.rows && font > 18) {
      for (const { label } of signs) label.destroy();
      return this.explain(marks, font - 1);
    }
    rows.forEach((row, i) => {
      const y = LEGEND.y + (i + (LEGEND.rows - rows.length) / 2) * LEGEND.row;
      let x = (VIEW_W - row.w) / 2;
      for (const { mark, label, wide } of row.signs) {
        const sign = scene.add.image(x + LEGEND.sign / 2, y, `ui-sign-${mark}`);
        sign.setScale(LEGEND.sign / Math.max(sign.width, sign.height));
        this.legend.add([sign, label.setPosition(x + LEGEND.sign + 8, y)].map((o) => o.setData({ room: x + wide / 2, wide })));
        x += wide + LEGEND.gap;
      }
    });
  }

  /** Fills empty places with drawings; when a room appears there, the drawing moves on. */
  private scribble(): void {
    const taken = [HOLE, ...this.map.places.map(({ x, y }) => ({ x, y, w: LARGE.w + 12, h: LARGE.h + 12 }))];
    DOODLES.forEach(({ w, h, at }, i) => {
      const free = at.find(([x, y]) => !taken.some((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - y) < (r.h + h) / 2));
      this.doodles[i].setData('free', !!free);
      if (!free) return;
      this.doodles[i].setPosition(CENTRE.x + free[0], CENTRE.y + free[1]);
      taken.push({ x: free[0], y: free[1], w, h });
    });
  }

  /** Puts the rollers where they are now; everything between them is already visible. */
  private roll(beaten: boolean): void {
    const eased = 1 - (1 - this.open) ** 3, reach = Math.round((W / 2) * eased), within = (x: number, half: number) => Math.abs(x - VIEW_W / 2) + half < reach + 6;
    this.shade.setAlpha(0.5 * eased);
    this.sheet.setCrop(W / 2 - reach, 0, reach * 2, H);
    this.rollers.forEach((r, i) => r.setX(VIEW_W / 2 + (i ? 1 : -1) * (reach + 8)));
    this.title.setVisible(this.title.displayWidth / 2 < reach);
    this.seal.setVisible(beaten && within(this.seal.x, 30));
    for (const d of this.doodles) d.setVisible(d.getData('free') && within(d.x, d.width / 2));
    for (const o of this.map.root.list as Phaser.GameObjects.Image[]) o.setVisible(Math.abs(o.getData('room')) + LARGE.w / 2 < reach + 6);
    for (const o of this.legend.list as Phaser.GameObjects.Image[]) o.setVisible(within(o.getData('room'), o.getData('wide') / 2));
  }
}
