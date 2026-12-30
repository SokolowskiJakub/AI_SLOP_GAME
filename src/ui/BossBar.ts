import type Phaser from 'phaser';
import { ARENA } from '../data/arena';
import { BOSS_RAGE } from '../data/bosses';
import { T } from '../i18n';
import type { GameScene } from '../scenes/GameScene';
import { FONT_TITLE, HUD_H, VIEW_W } from '../view';

/** The groove for the health of a boss, and where it is in the picture of the bar. */
const GROOVE = { x: 515, y: HUD_H + 72, w: 890, h: 16, left: 84, top: 52 };
/** Skulls of the waves in an arena. */
const SKULLS = { y: HUD_H + 84, step: 76 };
/** The strip of health from the top down: heights and colours. */
const BLOOD = [[3, 0xf08a72], [5, 0xd8453f], [5, 0xb02b34], [3, 0x74182a]];

/** The health of a boss at the top of its room, or in the same place the waves of an arena. */
export class BossBar {
  private name: Phaser.GameObjects.Text;
  private bar: Phaser.GameObjects.Image;
  private rage: Phaser.GameObjects.Image;
  private gfx: Phaser.GameObjects.Graphics;
  /** Dark skulls, and over each of them the one that shows how its wave stands. */
  private skulls: { dark: Phaser.GameObjects.Image; lit: Phaser.GameObjects.Image }[];
  private glass: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.bar = scene.add.image(GROOVE.x - GROOVE.left, GROOVE.y - GROOVE.top, 'ui-boss-bar').setOrigin(0);
    this.gfx = scene.add.graphics();
    this.rage = scene.add.image(GROOVE.x + GROOVE.w * BOSS_RAGE, GROOVE.y + GROOVE.h / 2, 'ui-boss-mark');
    this.glass = scene.add.image(0, SKULLS.y, 'ui-hourglass');
    this.skulls = ARENA.waves.map(() => ({ dark: scene.add.image(0, SKULLS.y, 'ui-skull-off'), lit: scene.add.image(0, SKULLS.y, 'ui-skull') }));
    this.name = scene.add.text(VIEW_W / 2, GROOVE.y - 18, '', { fontFamily: FONT_TITLE, fontSize: '44px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 8 }).setOrigin(0.5, 1);
  }

  update({ boss, arena }: GameScene, now: number): void {
    this.gfx.clear();
    const waves = !boss && arena?.open ? arena : null;
    for (const o of [this.bar, this.rage]) o.setVisible(!!boss);
    this.name.setVisible(!!(boss || waves));
    this.glass.setVisible(!!waves && waves.rest !== null);
    this.skulls.forEach(({ dark, lit }, i) => { dark.setVisible(!!waves && i < waves.waves); lit.setVisible(dark.visible); });
    if (boss) {
      this.name.setText(T.bosses[boss.kind][0]);
      const { x, y, w, h } = GROOVE, part = (hp: number) => Math.round((w * Math.max(0, hp)) / boss.maxHp), left = part(boss.hp);
      this.gfx.fillStyle(0xffe9a3, 1).fillRect(x, y, part(boss.barHp), h);
      let top = y;
      for (const [tall, colour] of BLOOD) { this.gfx.fillStyle(colour, 1).fillRect(x, top, left, tall); top += tall; }
      if (left > 4) this.gfx.fillStyle(0xffc9a8, 0.8).fillRect(x + left - 3, y, 3, h);
    }
    if (!waves) return;
    this.name.setText(T.arena.wave(waves.wave, waves.waves));
    this.skulls.slice(0, waves.waves).forEach(({ dark, lit }, i) => {
      const x = VIEW_W / 2 + (i - (waves.waves - 1) / 2) * SKULLS.step, resting = waves.rest !== null;
      const beaten = i < waves.wave - (resting ? 0 : 1), present = !resting && i === waves.wave - 1, next = resting && i === waves.wave;
      dark.setX(x).setVisible(!beaten && !present);
      // The coming wave fills up from below while the hero rests
      const full = next ? Math.round(lit.height * waves.rest!) : lit.height;
      lit.setTexture(beaten ? 'ui-skull-broken' : 'ui-skull').setX(x).setVisible(beaten || present || next).setScale(present ? 1.08 + Math.sin(now / 160) * 0.06 : 1);
      if (next) lit.setCrop(0, lit.height - full, lit.width, full); else lit.setCrop();
    });
    this.glass.setX(VIEW_W / 2 - (waves.waves / 2) * SKULLS.step - 26);
  }
}
