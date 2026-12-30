import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import type { MapLook, MapMark } from '../world/map';
import { FONT, FONT_TITLE, HUD_H, VIEW_H, VIEW_W } from '../view';
import { LARGE, MapView, MINI } from './MapView';
import { ROLLER, rollerArt, roomArt, sheetArt } from './mapArt';

const W = 1480, H = 884, X = (VIEW_W - W) / 2, Y = 158;
/** Seconds of rolling the sheet out and back in. It has to be quick: a fight does not wait for it. */
const OUT = 0.24, IN = 0.11;
/** The lines of the legend: the first one, from one to the next, the most there can be, and the space between two signs. */
const LEGEND = { y: Y + 734, row: 37, rows: 3, gap: 30, w: W - 130 };
const INK = '#3a2110';

/** Signs that stand for a whole room get the frame of that room in the legend as well. */
const ROOMS: Partial<Record<MapMark, MapLook>> = {
  start: 'start', final: 'final', armory: 'armory', shop: 'shop', spell: 'grimoire', arena: 'arena', vat: 'vat', penance: 'penance', witch: 'witch', cleric: 'cleric', secret: 'secret',
};

/** The large map on a sheet that rolls out from the middle while the key is held, with a legend of what is on it. */
export class MapWindow {
  readonly root: Phaser.GameObjects.Container;
  private map: MapView;
  private sheet: Phaser.GameObjects.Image;
  private shade: Phaser.GameObjects.Rectangle;
  private rollers: Phaser.GameObjects.Image[];
  private title: Phaser.GameObjects.Text;
  private legend: Phaser.GameObjects.Container;
  /** How far it is rolled out, from 0 to 1. */
  open = 0;

  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setVisible(false);
    this.shade = scene.add.rectangle(0, HUD_H, VIEW_W, VIEW_H - HUD_H, 0x07050b).setOrigin(0);
    this.sheet = scene.add.image(X, Y, sheetArt(scene, W, H)).setOrigin(0).setScale(2);
    this.title = scene.add.text(VIEW_W / 2, Y + 74, '', { fontFamily: FONT_TITLE, fontSize: '68px', color: INK }).setOrigin(0.5);
    this.map = new MapView(scene, VIEW_W / 2, Y + 418, LARGE);
    this.legend = scene.add.container(0, 0);
    this.rollers = [false, true].map((right) => scene.add.image(0, Y + H / 2, rollerArt(scene, H)).setScale(2).setFlipX(!right));
    this.root.add([this.shade, this.sheet, this.title, this.legend, this.map.root, ...this.rollers]);
  }

  show(on: boolean, g: GameScene, dt: number): void {
    if (on && !this.open) sfx.pageturn();
    this.open = on ? Math.min(1, this.open + dt / OUT) : Math.max(0, this.open - dt / IN);
    this.root.setVisible(this.open > 0);
    if (!this.open) return;
    if (this.map.update(g.dungeon.rooms, g.room, g.player.has('map'), g.player.cursed('context'), g.player.weapon === 'tome')) {
      const marks = this.map.cells.flatMap((c) => [...(c.mark ? [c.mark] : c.look === 'grimoire' ? ['spell' as const] : c.room.visited && !c.outline ? [] : ['unknown' as const]), ...(c.locked ? ['lock' as const] : []), ...c.left.map((l) => l.mark)]);
      this.explain(marks);
    }
    this.title.setText(T.floorName(g.floor));
    this.roll();
  }

  /** The legend of the given signs, or of all of them. */
  explain(marks: readonly string[] = Object.keys(T.legend)): void {
    this.legend.removeAll(true);
    const { scene } = this, signs = (Object.entries(T.legend) as [MapMark, string][]).filter(([m]) => marks.includes(m)).map(([mark, text]) => {
      const look = ROOMS[mark], size = look ? MINI.w : 28;
      const label = scene.add.text(0, 0, text, { fontFamily: FONT, fontSize: '27px', color: INK }).setOrigin(0, 0.5);
      return { mark, look, size, label, wide: size + 10 + label.width };
    });
    // Lines of a similar length, and not a full one with a single sign under it
    const total = signs.reduce((sum, s) => sum + s.wide + LEGEND.gap, 0), even = total / Math.ceil(total / LEGEND.w), rows: { signs: typeof signs; w: number }[] = [];
    for (const s of signs) {
      const row = rows.at(-1);
      if (!row || row.w + s.wide > LEGEND.w || row.w + s.wide / 2 > even) rows.push({ signs: [s], w: s.wide }); else { row.signs.push(s); row.w += LEGEND.gap + s.wide; }
    }
    rows.forEach((row, i) => {
      const y = LEGEND.y + (i + (LEGEND.rows - rows.length) / 2) * LEGEND.row;
      let x = (VIEW_W - row.w) / 2;
      for (const { mark, look, size, label, wide } of row.signs) {
        const parts = [scene.add.image(x + size / 2, y + 1, `map-${mark}`).setScale(look ? 2 : 3), label.setPosition(x + size + 10, y)];
        if (look) parts.unshift(scene.add.image(x + size / 2, y, roomArt(scene, MINI.w, MINI.h, look, 'seen', false)).setScale(2));
        this.legend.add(parts.map((o) => o.setData({ room: x + wide / 2, wide })));
        x += wide + LEGEND.gap;
      }
    });
  }

  /** Puts the rollers where they are now; everything between them is already visible. */
  private roll(): void {
    const eased = 1 - (1 - this.open) ** 3, reach = (W / 2) * eased, half = Math.round(reach / 2);
    this.shade.setAlpha(0.5 * eased);
    this.sheet.setCrop(W / 4 - half, 0, half * 2, H / 2);
    this.rollers.forEach((r, i) => r.setX(VIEW_W / 2 + (i ? 1 : -1) * (half * 2 + ROLLER.w / 2 - 14)));
    this.title.setVisible(this.title.width / 2 < reach);
    for (const o of this.map.root.list as Phaser.GameObjects.Image[]) o.setVisible(Math.abs(o.getData('room')) + LARGE.w / 2 < reach + 6);
    for (const o of this.legend.list as Phaser.GameObjects.Image[]) o.setVisible(Math.abs(o.getData('room') - VIEW_W / 2) + o.getData('wide') / 2 < reach);
  }
}
