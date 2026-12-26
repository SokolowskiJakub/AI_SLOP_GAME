import Phaser from 'phaser';
import { toggleMute, unlockAudio } from '../core/sfx';
import { ARTIFACT_IDS } from '../data/artifacts';
import { T } from '../data/texts';
import { UPGRADES, xpToNext } from '../data/upgrades';
import { FONT, FONT_TITLE, HUD_H, VIEW_H, VIEW_W } from '../view';
import { DIRS, type Dir } from '../world/grid';
import type { WeaponId } from '../game/Player';
import type { GameScene } from './GameScene';

const SLOTS: WeaponId[] = ['sword', 'bow'];
/** Najwięcej serc, jakie może mieć bohater po wszystkich ulepszeniach. */
const MAX_HEARTS = 8;

/** Serca, broń, unik i mapa, a także pauza oraz ekran końca wyprawy. */
export class HudScene extends Phaser.Scene {
  private g!: GameScene;
  private hearts: Phaser.GameObjects.Image[] = [];
  private slots: { icon: Phaser.GameObjects.Image; key: Phaser.GameObjects.Text; name: Phaser.GameObjects.Text }[] = [];
  private gfx!: Phaser.GameObjects.Graphics;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private vignette!: Phaser.GameObjects.Rectangle;
  private panel: Phaser.GameObjects.Container | null = null;
  private ended = false;
  private choicePanel: Phaser.GameObjects.Container | null = null;
  private level!: Phaser.GameObjects.Text;
  private relics: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('hud');
  }

  create(): void {
    this.g = this.scene.get('game') as GameScene;
    this.panel = null;
    this.ended = false;
    this.choicePanel = null;
    this.add.rectangle(0, 0, VIEW_W, HUD_H, 0x0b0812).setOrigin(0);
    this.add.rectangle(0, HUD_H - 4, VIEW_W, 4, 0x2a2234).setOrigin(0);
    this.gfx = this.add.graphics();

    this.hearts = [];
    for (let i = 0; i < MAX_HEARTS; i++) this.hearts.push(this.add.image(66 + i * 54, 52, 'heart').setScale(5));
    this.level = this.add.text(620, 52, '', { fontFamily: FONT, fontSize: '30px', color: '#c2b6ab' }).setOrigin(0.5);
    this.relics = ARTIFACT_IDS.map((_, i) => this.add.image(1220 + (i % 6) * 56, 32 + Math.floor(i / 6) * 50, 'fang').setScale(4).setVisible(false));

    this.slots = SLOTS.map((id, i) => {
      const x = 760 + i * 230;
      const icon = this.add.image(x, 58, id).setScale(5);
      if (id === 'sword') icon.setAngle(-45);
      return {
        icon,
        key: this.add.text(x + 52, 24, String(i + 1), { fontFamily: FONT, fontSize: '26px', color: '#7d6c84' }),
        name: this.add.text(x + 52, 54, T.weapons[id], { fontFamily: FONT, fontSize: '32px', color: '#efe6d2' }),
      };
    });

    this.banner = this.add.text(VIEW_W / 2, 330, '', { fontFamily: FONT_TITLE, fontSize: '120px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 12 }).setOrigin(0.5).setAlpha(0);
    this.hint = this.add.text(VIEW_W / 2, VIEW_H - 110, '', { fontFamily: FONT, fontSize: '34px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0);
    this.vignette = this.add.rectangle(0, HUD_H, VIEW_W, VIEW_H - HUD_H, 0xc23a3a).setOrigin(0).setAlpha(0);

    const on = (event: string, fn: (...args: any[]) => void) => {
      this.g.events.on(event, fn);
      this.events.once('shutdown', () => this.g.events.off(event, fn));
    };
    on('banner', (text: string) => this.show(this.banner, text, 1500));
    on('hint', (text: string) => this.show(this.hint, text, 5500));
    on('player-hurt', () => {
      this.vignette.setAlpha(0.28);
      this.tweens.add({ targets: this.vignette, alpha: 0, duration: 320 });
    });
    on('finished', () => this.showEnd());

    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown-M', () => this.show(this.hint, toggleMute() ? T.soundOff : T.soundOn, 900));
    kb.on('keydown-F', () => this.scale.toggleFullscreen());
    kb.on('keydown-ENTER', () => this.restart());
    ['ONE', 'TWO', 'THREE'].forEach((key, i) => kb.on(`keydown-${key}`, () => this.choose(i)));
    this.input.on('pointerdown', () => { unlockAudio(); if (this.panel && !this.ended) this.togglePause(); });
    const blur = () => { if (!this.panel) this.togglePause(); };
    this.game.events.on(Phaser.Core.Events.BLUR, blur);
    this.events.once('shutdown', () => this.game.events.off(Phaser.Core.Events.BLUR, blur));
  }

  private show(text: Phaser.GameObjects.Text, value: string, hold: number): void {
    this.tweens.killTweensOf(text);
    text.setText(value).setAlpha(0);
    this.tweens.chain({ targets: text, tweens: [{ alpha: 1, duration: 200 }, { alpha: 1, duration: hold }, { alpha: 0, duration: 500 }] });
  }

  private hideMessages(): void {
    for (const text of [this.hint, this.banner]) { this.tweens.killTweensOf(text); text.setAlpha(0); }
  }

  private togglePause(): void {
    if (this.ended || this.g.finished || this.g.choice) return;
    if (this.panel) {
      this.panel.destroy();
      this.panel = null;
      this.scene.resume('game');
      return;
    }
    this.scene.pause('game');
    this.hideMessages();
    this.panel = this.makePanel(T.paused, '#efe6d2', []);
    const col = T.controls.map(([k]) => k).join('\n'), col2 = T.controls.map(([, w]) => w).join('\n');
    this.panel.add([
      this.add.text(560, 640, col, { fontFamily: FONT, fontSize: '32px', color: '#efe6d2', align: 'right', lineSpacing: 10 }).setOrigin(1, 0.5),
      this.add.text(610, 640, col2, { fontFamily: FONT, fontSize: '32px', color: '#a596a0', lineSpacing: 10 }).setOrigin(0, 0.5),
      this.add.text(585, 880, T.pausedHint, { fontFamily: FONT, fontSize: '40px', color: '#e8a93c' }).setOrigin(0.5),
      this.add.text(1040, 400, T.artifactsTitle, { fontFamily: FONT, fontSize: '40px', color: '#e8a93c' }),
    ]);
    const owned = [...this.g.player.artifacts];
    if (!owned.length) this.panel.add(this.add.text(1040, 470, T.noArtifacts, { fontFamily: FONT, fontSize: '30px', color: '#7d6c84' }));
    owned.forEach((id, i) => {
      const row = Math.min(78, 600 / owned.length), small = row < 70;
      const y = 465 + i * row;
      this.panel!.add([
        this.add.image(1070, y + row / 2 - 6, id).setScale(small ? 4 : 5),
        this.add.text(1120, y, T.artifacts[id][0], { fontFamily: FONT, fontSize: small ? '24px' : '30px', color: '#efe6d2' }),
        this.add.text(1120, y + (small ? 24 : 34), T.artifacts[id][1], { fontFamily: FONT, fontSize: small ? '20px' : '24px', color: '#a596a0' }),
      ]);
    });
  }

  private makePanel(title: string, color: string, lines: string[]): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    c.add(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, 0.82).setOrigin(0));
    c.add(this.add.text(VIEW_W / 2, 280, title, { fontFamily: FONT_TITLE, fontSize: '170px', color }).setOrigin(0.5));
    if (lines.length) c.add(this.add.text(VIEW_W / 2, 570, lines.join('\n'), { fontFamily: FONT, fontSize: '42px', color: '#c2b6ab', align: 'center', lineSpacing: 16 }).setOrigin(0.5));
    return c;
  }

  /** Trzy karty ulepszeń po awansie. */
  private showChoice(): void {
    this.hideMessages();
    const options = this.g.choice!;
    const c = this.makePanel(T.levelUp, '#e8a93c', []);
    c.add(this.add.text(VIEW_W / 2, 410, T.levelUpHint, { fontFamily: FONT, fontSize: '34px', color: '#a596a0' }).setOrigin(0.5));
    const w = 460, gap = 50, x0 = VIEW_W / 2 - ((options.length - 1) * (w + gap)) / 2;
    options.forEach((id, i) => {
      const x = x0 + i * (w + gap), y = 690;
      const card = this.add.rectangle(x, y, w, 420, 0x1d1826).setStrokeStyle(4, 0x574a64).setInteractive({ useHandCursor: true });
      card.on('pointerover', () => card.setFillStyle(0x2e2638).setStrokeStyle(6, 0xe8a93c));
      card.on('pointerout', () => card.setFillStyle(0x1d1826).setStrokeStyle(4, 0x574a64));
      card.on('pointerdown', () => this.choose(i));
      const [name, about] = T.upgrades[id];
      const taken = this.g.player.upgrades.get(id) ?? 0;
      c.add([
        card,
        this.add.image(x, y - 110, UPGRADES[id].icon).setScale(10),
        this.add.text(x, y + 10, name, { fontFamily: FONT, fontSize: '44px', color: '#efe6d2' }).setOrigin(0.5),
        this.add.text(x, y + 50, about, { fontFamily: FONT, fontSize: '30px', color: '#c2b6ab', align: 'center', wordWrap: { width: w - 60 } }).setOrigin(0.5, 0),
        this.add.text(x - w / 2 + 22, y - 200, String(i + 1), { fontFamily: FONT, fontSize: '32px', color: '#e8a93c' }),
        this.add.text(x + w / 2 - 22, y - 200, `${taken} / ${UPGRADES[id].max}`, { fontFamily: FONT, fontSize: '26px', color: '#7d6c84' }).setOrigin(1, 0),
      ]);
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
    this.choicePanel = c;
    this.choiceAge = 0;
  }

  private choiceAge = 0;

  private choose(i: number): void {
    // Krótka blokada, żeby klik z walki nie wybrał karty przypadkiem.
    if (!this.choicePanel || this.choiceAge < 0.35) return;
    this.g.pick(i);
  }

  private showEnd(): void {
    const { stats, finished } = this.g, won = finished === 'won';
    const time = `${Math.floor(stats.time / 60)}:${String(Math.floor(stats.time % 60)).padStart(2, '0')}`;
    const lines = [
      `${T.stats.time}: ${time}`,
      `${T.stats.rooms}: ${stats.rooms} / ${this.g.dungeon.rooms.length}`,
      `${T.stats.kills}: ${stats.kills}`,
      `${T.level}: ${this.g.player.level}`,
      `${T.stats.damage}: ${String(stats.damage / 2).replace('.', ',')}`,
    ];
    if (won) lines.unshift(T.wonNote, '');
    this.panel = this.makePanel(won ? T.won : T.dead, won ? '#5fe0c4' : '#c23a3a', lines);
    this.panel.add(this.add.text(VIEW_W / 2, 850, T.again, { fontFamily: FONT, fontSize: '46px', color: '#e8a93c' }).setOrigin(0.5));
    this.panel.setAlpha(0);
    this.tweens.add({ targets: this.panel, alpha: 1, duration: 400 });
    this.ended = true;
  }

  private restart(): void {
    if (!this.ended) return;
    this.scene.stop('game');
    this.scene.launch('game');
    this.scene.restart();
    this.scene.bringToTop('hud');
  }

  update(_time: number, deltaMs: number): void {
    this.choiceAge += deltaMs / 1000;
    const p = this.g.player;
    if (!p || !this.g.room) return;
    if (this.g.choice && !this.choicePanel) this.showChoice();
    else if (!this.g.choice && this.choicePanel) { this.choicePanel.destroy(); this.choicePanel = null; }
    this.hearts.forEach((h, i) => {
      h.setVisible(i < p.maxHp / 2);
      const left = p.hp - i * 2;
      h.setTexture(left >= 2 ? 'heart' : left === 1 ? 'heartHalf' : 'heartEmpty');
      h.setScale(p.hp <= 3 && left > 0 ? 5 + Math.sin(this.time.now / 110) * 0.5 : 5);
    });
    this.gfx.clear();
    this.slots.forEach((s, i) => {
      const owned = p.weapons.includes(SLOTS[i]), active = p.weapon === SLOTS[i];
      [s.icon, s.key, s.name].forEach((o) => o.setVisible(owned));
      s.icon.setAlpha(active ? 1 : 0.4);
      s.name.setAlpha(active ? 1 : 0.4);
      if (active) {
        // Pod łukiem pasek wypełnia się, gdy bohater zakłada kolejną strzałę
        const ready = SLOTS[i] === 'bow' ? Phaser.Math.Clamp(p.bowReady, 0, 1) : 1;
        this.gfx.fillStyle(0x2a2234, 1).fillRect(s.name.x, 96, s.name.width, 4);
        this.gfx.fillStyle(ready >= 1 ? 0xe8a93c : 0x7b4f36, 1).fillRect(s.name.x, 96, s.name.width * ready, 4);
      }
    });
    // Gotowość uniku
    const q = p.dodgeReady;
    this.gfx.fillStyle(0x2a2234, 1).fillRect(46, 90, 256, 8);
    this.gfx.fillStyle(q >= 1 ? 0x5fe0c4 : 0x1f6f6b, 1).fillRect(46, 90, 256 * q, 8);
    // Doświadczenie na dolnej krawędzi paska
    this.level.setText(`${T.level} ${p.level}`).setColor(p.pendingLevels ? '#5fe0c4' : '#c2b6ab');
    this.gfx.fillStyle(0x1f6f6b, 1).fillRect(0, HUD_H - 6, VIEW_W, 6);
    this.gfx.fillStyle(0x0b0812, 1).fillRect((VIEW_W * p.xp) / xpToNext(p.level), HUD_H - 6, VIEW_W, 6);
    const owned = [...p.artifacts];
    this.relics.forEach((r, i) => { if (owned[i]) r.setTexture(owned[i]); r.setVisible(i < owned.length); });
    this.drawMap();
  }

  private drawMap(): void {
    const rooms = this.g.dungeon.rooms, here = this.g.room;
    const w = 34, h = 18, gapX = 8, gapY = 5;
    const ox = VIEW_W - 170, oy = HUD_H / 2 - 2;
    const known = new Set<number>();
    for (const r of rooms) if (r.visited) { known.add(r.id); Object.values(r.doors).forEach((id) => known.add(id)); }
    for (const r of rooms) {
      if (!known.has(r.id)) continue;
      const x = ox + r.gx * (w + gapX) - w / 2, y = oy + r.gy * (h + gapY) - h / 2;
      if (r.visited)
        for (const d of Object.keys(r.doors) as Dir[]) {
          const { dx, dy } = DIRS[d];
          this.gfx.fillStyle(0x574a64, 1);
          if (dx) this.gfx.fillRect(dx > 0 ? x + w : x - gapX, y + h / 2 - 3, gapX, 6);
          else this.gfx.fillRect(x + w / 2 - 4, dy > 0 ? y + h : y - gapY, 8, gapY);
        }
      const color = r === here ? 0xe8a93c : r.kind === 'final' ? 0xc23a3a : r.visited ? 0x7d6c84 : 0x2a2234;
      this.gfx.fillStyle(color, 1).fillRect(x, y, w, h);
      // Turkusowy znak: komnata ze skarbem, którego jeszcze nie wzięto
      if (r.treasure && (!r.cleared || r.pickups.some((s) => s.kind === 'artifact'))) this.gfx.fillStyle(0x5fe0c4, 1).fillRect(x + w / 2 - 5, y + h / 2 - 4, 10, 8);
    }
  }
}
