import Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { toggleMute, unlockAudio } from '../core/sfx';
import { ARTIFACT_IDS } from '../data/artifacts';
import { T } from '../data/texts';
import { SPELLS, SPELL_SLOTS, type SpellId } from '../data/spells';
import { UPGRADES, xpToNext } from '../data/upgrades';
import { WEAPON_SLOTS } from '../data/weapons';
import { FONT, FONT_TITLE, HUD_H, VIEW_H, VIEW_W } from '../view';
import { isItem, type Reward } from '../world/dungeon';
import { DIRS, type Dir } from '../world/grid';
import type { GameScene } from './GameScene';

/** Cztery ramki na pasku: dwie bronie i dwa zaklęcia. */
const FRAMES = [
  ...Array.from({ length: WEAPON_SLOTS }, (_, i) => ({ x: 548 + i * 104, key: String(i + 1) })),
  ...Array.from({ length: SPELL_SLOTS }, (_, i) => ({ x: 788 + i * 116, key: 'QE'[i] })),
];
const FRAME = 88, FRAME_Y = 56;
/** Kolory nagród na mapie. */
const REWARD_COLORS: Record<Reward, number> = { artifact: 0x5fe0c4, spell: 0xc79bf0, weapon: 0xe8a93c };

interface ListItem { icon: string; name: string; about: string }

/** Najwięcej serc, jakie może mieć bohater po wszystkich ulepszeniach. */
const MAX_HEARTS = 8;

/** Serca, broń, unik i mapa, a także pauza oraz ekran końca wyprawy. */
export class HudScene extends Phaser.Scene {
  private g!: GameScene;
  private hearts: Phaser.GameObjects.Image[] = [];
  /** Okucia zbroi nakładane na serca. */
  private rims: Phaser.GameObjects.Image[] = [];
  private slots: { icon: Phaser.GameObjects.Image; key: Phaser.GameObjects.Text }[] = [];
  /** Zasłona i ramki rysowane nad ikonami. */
  private shade!: Phaser.GameObjects.Graphics;
  private gfx!: Phaser.GameObjects.Graphics;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private vignette!: Phaser.GameObjects.Rectangle;
  private panel: Phaser.GameObjects.Container | null = null;
  private ended = false;
  private choicePanel: Phaser.GameObjects.Container | null = null;
  private level!: Phaser.GameObjects.Text;
  private relics: Phaser.GameObjects.Image[] = [];
  private keys!: Phaser.GameObjects.Text;
  private keyIcon!: Phaser.GameObjects.Image;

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
    for (let i = 0; i < MAX_HEARTS; i++) this.hearts.push(this.add.image(66 + i * 54, 44, 'heart').setScale(5));
    this.rims = this.hearts.map((h) => this.add.image(h.x, h.y, 'armorRim').setScale(5));
    this.level = this.add.text(330, 88, '', { fontFamily: FONT, fontSize: '28px', color: '#c2b6ab' }).setOrigin(0, 0.5);
    this.relics = ARTIFACT_IDS.map((_, i) => this.add.image(1010 + (i % 10) * 50, 34 + Math.floor(i / 10) * 48, 'fang').setScale(3).setVisible(false));

    this.keyIcon = this.add.image(1546, 40, 'key').setScale(4 * scaleOf('key'));
    this.keys = this.add.text(1546, 88, '', { fontFamily: FONT, fontSize: '30px', color: '#efe6d2' }).setOrigin(0.5);

    this.slots = FRAMES.map(({ x, key }) => ({ icon: this.add.image(x, FRAME_Y, 'sword').setScale(4), key: this.add.text(x - FRAME / 2 + 7, FRAME_Y - FRAME / 2 + 1, key, { fontFamily: FONT, fontSize: '24px', color: '#a596a0', stroke: '#0b0812', strokeThickness: 5 }) }));
    this.shade = this.add.graphics();
    this.slots.forEach(({ key }) => this.children.bringToTop(key));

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
    kb.on('keydown-O', () => this.scale.toggleFullscreen());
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
    const heading = (x: number, text: string) => this.add.text(x, 400, text, { fontFamily: FONT, fontSize: '40px', color: '#e8a93c' });
    this.panel.add([
      this.add.text(330, 465, col, { fontFamily: FONT, fontSize: '30px', color: '#efe6d2', align: 'right', lineSpacing: 10 }).setOrigin(1, 0),
      this.add.text(360, 465, col2, { fontFamily: FONT, fontSize: '30px', color: '#a596a0', lineSpacing: 10 }),
      this.add.text(VIEW_W / 2, 1010, T.pausedHint, { fontFamily: FONT, fontSize: '40px', color: '#e8a93c' }).setOrigin(0.5),
      heading(100, T.controlsTitle),
      heading(640, T.gearTitle),
      heading(1190, T.artifactsTitle),
    ]);
    const p = this.g.player;
    const gear = [
      ...p.weapons.map((id): ListItem => ({ icon: id, name: T.weapons[id][0], about: T.weapons[id][1] })),
      ...p.spells.filter((id) => id !== null).map((id): ListItem => ({ icon: id, name: T.spells[id][0], about: T.spells[id][1] })),
    ];
    this.addList(640, 540, gear, 100);
    const owned = [...p.artifacts].map((id): ListItem => ({ icon: id, name: T.artifacts[id][0], about: T.artifacts[id][1] }));
    if (owned.length) this.addList(1190, 700, owned, Math.min(78, 520 / owned.length));
    else this.panel.add(this.add.text(1190, 470, T.noArtifacts, { fontFamily: FONT, fontSize: '30px', color: '#7d6c84' }));
  }

  /** Lista przedmiotów na ekranie pauzy: rysunek, nazwa i opis. */
  private addList(x: number, width: number, items: ListItem[], row: number): void {
    const small = row < 70;
    items.forEach(({ icon, name, about }, i) => {
      const y = 465 + i * row;
      this.panel!.add([
        this.add.image(x + 30, y + 32, icon).setScale(small ? 3 : 4),
        this.add.text(x + 80, y, name, { fontFamily: FONT, fontSize: small ? '24px' : '30px', color: '#efe6d2' }),
        this.add.text(x + 80, y + (small ? 22 : 34), about, { fontFamily: FONT, fontSize: small ? '19px' : '24px', color: '#a596a0', wordWrap: { width: width - 80 } }),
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
      const armor = p.armor - i * 2;
      this.rims[i].setVisible(armor > 0).setTexture(armor >= 2 ? 'armorRim' : 'armorRimHalf');
      h.setTexture(left >= 2 ? 'heart' : left === 1 ? 'heartHalf' : 'heartEmpty');
      h.setScale(p.hp <= 3 && left > 0 ? 5 + Math.sin(this.time.now / 110) * 0.5 : 5);
    });
    this.gfx.clear();
    this.shade.clear();
    this.drawSlots();
    // Gotowość uniku
    const q = p.dodgeReady;
    this.gfx.fillStyle(0x2a2234, 1).fillRect(46, 84, 256, 8);
    this.gfx.fillStyle(q >= 1 ? 0x5fe0c4 : 0x1f6f6b, 1).fillRect(46, 84, 256 * q, 8);
    // Doświadczenie na dolnej krawędzi paska
    this.level.setText(`${T.level} ${p.level}`).setColor(p.pendingLevels ? '#5fe0c4' : '#c2b6ab');
    this.gfx.fillStyle(0x1f6f6b, 1).fillRect(0, HUD_H - 6, VIEW_W, 6);
    this.gfx.fillStyle(0x0b0812, 1).fillRect((VIEW_W * p.xp) / xpToNext(p.level), HUD_H - 6, VIEW_W, 6);
    this.keys.setText(String(p.keys)).setAlpha(p.keys ? 1 : 0.4);
    this.keyIcon.setAlpha(p.keys ? 1 : 0.3);
    const owned = [...p.artifacts];
    this.relics.forEach((r, i) => { if (owned[i]) r.setTexture(owned[i]); r.setVisible(i < owned.length); });
    this.drawMap();
  }

  private drawSlots(): void {
    const p = this.g.player, left = FRAME / 2;
    this.slots.forEach(({ icon }, i) => {
      const weapon = p.weapons[i], slot = i - WEAPON_SLOTS, isSpell = slot >= 0;
      const id = isSpell ? p.spells[slot] : weapon;
      const active = !isSpell && weapon !== undefined && weapon === p.weapon;
      const { x } = FRAMES[i], y = FRAME_Y;
      this.gfx.fillStyle(id ? 0x1d1826 : 0x110d18, 1).fillRect(x - left, y - left, FRAME, FRAME);
      icon.setVisible(!!id);
      let border = 0x2a2234;
      if (id) {
        icon.setTexture(id).setAlpha(isSpell || active ? 1 : 0.45).setAngle(isSpell ? 0 : -45);
        const ready = isSpell ? p.spellReady(slot) : !active || p.attackReady >= 1;
        if (isSpell) {
          this.drawCharge(x, id as SpellId, p.spellCharge[slot]);
          if (!ready) icon.setAlpha(0.35);
        } else if (!ready) this.shade.fillStyle(0x07050b, 0.5).fillRect(x - left, y - left, FRAME, FRAME * (1 - p.attackReady));
        border = active ? 0xe8a93c : isSpell && ready ? 0x9a63cf : 0x574a64;
      }
      this.shade.lineStyle(4, border, 1).strokeRect(x - left, y - left, FRAME, FRAME);
    });
  }

  /** Segmenty po prawej stronie ramki: po jednym na komnatę potrzebną do naładowania. */
  private drawCharge(x: number, id: SpellId, charge: number): void {
    const { rooms } = SPELLS[id], gap = 5, h = (FRAME - gap * (rooms - 1)) / rooms;
    for (let n = 0; n < rooms; n++) {
      const color = n >= charge ? 0x2a2234 : charge >= rooms ? 0xc79bf0 : 0x7a49ad;
      this.gfx.fillStyle(color, 1).fillRect(x + FRAME / 2 + 6, FRAME_Y + FRAME / 2 - h - n * (h + gap), 9, h);
    }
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
      // Znak nagrody, której jeszcze nie wzięto
      if (r.reward && (!r.cleared || r.pickups.some((s) => isItem(s) && s.offer))) this.gfx.fillStyle(REWARD_COLORS[r.reward], 1).fillRect(x + w / 2 - 5, y + h / 2 - 4, 10, 8);
      // Złoty znak: okuta skrzynia, której jeszcze nie otwarto
      else if (r.visited && r.props.some((s) => s.kind === 'strongbox' && !s.open)) this.gfx.fillStyle(0xffe9a3, 1).fillRect(x + w / 2 - 5, y + h / 2 - 4, 10, 8);
    }
  }
}
