import Phaser from 'phaser';
import { actionOf, codeOf, codesOf } from '../core/bindings';
import { onSteering, steering } from '../core/controls';
import { isHeld } from '../core/keys';
import { playMusic, switchSound } from '../core/music';
import { setPlace } from '../core/pad';
import { sfx, unlockAudio } from '../core/sfx';
import { ARTIFACT_IDS } from '../data/artifacts';
import { CURSE_IDS, sealOf } from '../data/curses';
import { BOSS_RAGE } from '../data/bosses';
import { T } from '../i18n';
import { isGuest } from '../world/dungeon';
import { MOST_SPELLS, SPELLS, SPELL_SLOTS, type SpellId } from '../data/spells';
import { FORM } from '../data/transformations';
import { xpToNext, type Card } from '../data/upgrades';
import type { WeaponId } from '../data/weapons';
import { hudBar, setTrim, slot, XP_H, XP_Y, type Trim } from '../ui/frames';
import { writeDown, type Book } from '../core/chronicle';
import { seedText } from '../core/seed';
import { chroniclePage } from '../ui/ChroniclePage';
import { ControlsWindow } from '../ui/ControlsWindow';
import { HoldBar } from '../ui/HoldBar';
import { fitIcon } from '../ui/icons';
import { follow, keyed } from '../ui/keyText';
import { leatherPanel } from '../ui/mapArt';
import { MapView, MINI } from '../ui/MapView';
import { recolour, StatsView } from '../ui/StatsView';
import { textButton, VolumeWindow } from '../ui/VolumeWindow';
import { MapWindow } from '../ui/MapWindow';
import { choiceWindow, pauseWindow } from '../ui/windows';
import { FONT, FONT_TITLE, HUD_H, VIEW_H, VIEW_W } from '../view';
import { Quiver } from '../game/ownArms';
import type { GameScene } from './GameScene';

/** Frames on the bar: the weapon and the spells. */
const WEAPON_X = 610, FRAME = 88, FRAME_Y = 53;
/** A third spell needs room: the frames move closer together, and the counters with the artifacts a little to the right. */
const TWO = { spells: [744, 864, 864], counters: 976, relics: 1090, step: 76 }, THREE = { spells: [708, 818, 928], counters: 1012, relics: 1126, step: 74 };
const SPELL_KEYS = ['{spell1}', '{spell2}', '{spell3}'];
/** Keys that mean something in the windows, on the cards or at the end of a run; there they come before what the player chose for the game. */
const WINDOW_KEYS = ['Escape', 'Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyH', 'KeyF', 'KeyQ', 'KeyV', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
/** Small frames next to the weapon show what it turned into: two after bosses and one from the forgotten forge. */
const FORMS_AT = [[536, 28], [536, 78], [484, 78]], FORM_FRAME = 48;
const HEART_X = 46, HEART_Y = 34;
const DODGE = { x: 64, y: 72, w: 176, h: 16 };
/** Artifacts: up to this many as large drawings, then small ones in two rows. */
const RELICS_BIG = 7;
/** The map hangs in the corner and reaches below the bar onto the room wall. */
const MAP = { x: 1610, y: 4, w: 300, h: 160 };

/** Seconds of holding the key of bombs that begin a new run, and after how many the bar shows that this is no longer a bomb. */
const HOLD = { restart: 4, sign: 0.5 };

/** The most hearts the hero can have after all upgrades. */
const MAX_HEARTS = 15;
/** Seals of the curses hang on the wall under the map. */
const SEALS = { x: VIEW_W - 38, y: HUD_H + 92, size: 48, gap: 54 };
/** Boss health bar at the top of the room. */
const BOSS_BAR = { x: 510, y: HUD_H + 34, w: 900, h: 20 };

/** The bar with hearts, weapons, spells and the map, plus the windows: pause, level-up, large map and end of the run. */
export class HudScene extends Phaser.Scene {
  private g!: GameScene;
  private hearts: Phaser.GameObjects.Image[] = [];
  /** Armor trim laid over the hearts. */
  private rims: Phaser.GameObjects.Image[] = [];
  private slots: { frame: Phaser.GameObjects.Image; icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }[] = [];
  /** Pictures and numbers of coins, keys and bombs. */
  private counters: { icon: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text }[] = [];
  private layout = TWO;
  /** Weapon transformations, on the left side of the weapon. */
  private forms: { frame: Phaser.GameObjects.Image; icon: Phaser.GameObjects.Image }[] = [];
  /** Weapon cooldown shade, drawn above the icons. */
  private shade!: Phaser.GameObjects.Graphics;
  private gfx!: Phaser.GameObjects.Graphics;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private vignette!: Phaser.GameObjects.Rectangle;
  private panel: Phaser.GameObjects.Container | null = null;
  /** Settings opened over the pause. */
  private window: VolumeWindow | ControlsWindow | null = null;
  private ended = false;
  /** The chronicle at the end of a run, and which of its pages is open; 0 is the newest. */
  private book: Book = { runs: [], records: {} };
  private page = 0;
  /** How long that key has been held; below zero it is still the press that began this run. */
  private held = -1;
  private holdBar!: HoldBar;
  private choicePanel: Phaser.GameObjects.Container | null = null;
  private level!: Phaser.GameObjects.Text;
  private relics: Phaser.GameObjects.Image[] = [];
  private seals: Phaser.GameObjects.Image[] = [];
  private keys!: Phaser.GameObjects.Text;
  private keyIcon!: Phaser.GameObjects.Image;
  private bombs!: Phaser.GameObjects.Text;
  private bombIcon!: Phaser.GameObjects.Image;
  private coins!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;
  private bossGfx!: Phaser.GameObjects.Graphics;
  private stats: StatsView | null = null;
  private map!: MapView;
  private mapFrame!: Phaser.GameObjects.Image;
  private bigMap!: MapWindow;

  constructor() {
    super('hud');
  }

  create(): void {
    this.g = this.scene.get('game') as GameScene;
    this.panel = null;
    this.window = null;
    this.cursor = 'crosshair';
    this.stats = null;
    this.ended = false;
    this.choicePanel = null;
    this.held = -1;
    this.holdBar = new HoldBar(this);
    hudBar(this);
    this.gfx = this.add.graphics();

    this.hearts = [];
    for (let i = 0; i < MAX_HEARTS; i++) this.hearts.push(this.add.image(HEART_X + i * 50, HEART_Y, 'heart').setScale(2));
    this.rims = this.hearts.map((h) => this.add.image(h.x, h.y, 'armorRim').setScale(2));
    this.add.image(42, 80, 'boot');
    this.level = this.add.text(262, 80, '', { fontFamily: FONT, fontSize: '28px', color: '#c2b6ab' }).setOrigin(0, 0.5);
    this.relics = ARTIFACT_IDS.map(() => this.add.image(0, 0, 'fang').setVisible(false));
    this.seals = CURSE_IDS.map((_, i) => this.add.image(SEALS.x - i * SEALS.gap, SEALS.y, 'px').setVisible(false));

    this.counters = ([['coin', 21], ['key', 53], ['bomb', 86]] as const).map(([icon, y]) => ({
      icon: fitIcon(this.add.image(0, y, 'px'), icon, 32), text: this.add.text(0, y, '', { fontFamily: FONT, fontSize: '34px', color: '#efe6d2' }).setOrigin(0, 0.5),
    }));
    this.coins = this.counters[0].text;
    ({ icon: this.keyIcon, text: this.keys } = this.counters[1]);
    ({ icon: this.bombIcon, text: this.bombs } = this.counters[2]);

    const frames = Array.from({ length: 1 + MOST_SPELLS }, () => ({ frame: slot(this, WEAPON_X, FRAME_Y, FRAME), icon: this.add.image(WEAPON_X, FRAME_Y, 'px') }));
    this.forms = FORMS_AT.map(([x, y]) => ({ frame: slot(this, x, y, FORM_FRAME, 'violet').setVisible(false), icon: this.add.image(x, y, 'px').setVisible(false) }));
    this.shade = this.add.graphics();
    this.slots = frames.map((f, i) => ({ ...f, label: follow(this.add.text(0, FRAME_Y - FRAME / 2 + 5, '', { fontFamily: FONT, fontSize: '24px', color: '#c2b6ab', stroke: '#0b0812', strokeThickness: 5 }), () => keyed(SPELL_KEYS[i - 1] ?? '', 'game', true)) }));
    this.arrange(TWO);

    this.mapFrame = leatherPanel(this, MAP.x, MAP.y, MAP.w, MAP.h);
    this.map = new MapView(this, MAP.x + MAP.w / 2, MAP.y + MAP.h / 2, MINI);

    this.bossGfx = this.add.graphics();
    this.bossName = this.add.text(VIEW_W / 2, BOSS_BAR.y - 6, '', { fontFamily: FONT_TITLE, fontSize: '44px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 8 }).setOrigin(0.5, 1);
    this.banner = this.add.text(VIEW_W / 2, 330, '', { fontFamily: FONT_TITLE, fontSize: '120px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 12 }).setOrigin(0.5).setAlpha(0);
    this.hint = this.add.text(VIEW_W / 2, VIEW_H - 110, '', { fontFamily: FONT, fontSize: '34px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0);
    this.vignette = this.add.rectangle(0, HUD_H, VIEW_W, VIEW_H - HUD_H, 0xc23a3a).setOrigin(0).setAlpha(0);
    this.bigMap = new MapWindow(this);

    const on = (event: string, fn: (...args: any[]) => void) => {
      this.g.events.on(event, fn);
      this.events.once('shutdown', () => this.g.events.off(event, fn));
    };
    // Below whoever sells or gives something, or the title would cover what they say
    on('banner', (text: string) => this.show(this.banner.setY(this.g.room.kind === 'shop' || isGuest(this.g.room.kind) ? 610 : 330), text, 1500));
    on('hint', (text: string) => this.show(this.hint, text, 5500));
    on('player-hurt', () => {
      this.vignette.setAlpha(0.28);
      this.tweens.add({ targets: this.vignette, alpha: 0, duration: 320 });
    });
    on('dying', () => this.leave());
    on('finished', () => this.showEnd());

    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      unlockAudio();
      if (this.panel && !this.ended) this.togglePause();
      else if (this.playing) this.act(`Mouse${p.button}`);
    });
    const blur = () => { if (!this.panel) this.togglePause(); };
    this.game.events.on(Phaser.Core.Events.BLUR, blur);
    setPlace(() => (this.ended || this.g.finished ? 'end' : this.panel ? 'pause' : this.choicePanel ? 'cards' : 'game'), () => this.g.player?.spells.length > SPELL_SLOTS);
    // The pause lists the keys, so it is written anew when the player takes up something else
    const forget = onSteering(() => { if (this.panel && !this.ended && !this.g.finished) this.openPause(); });
    this.events.once('shutdown', () => { this.game.events.off(Phaser.Core.Events.BLUR, blur); forget(); });
  }

  /** Nothing covers the game, so the keys mean what the player chose for them. */
  private get playing(): boolean { return !this.panel && !this.choicePanel && !this.ended; }

  private onKey({ code, repeat }: KeyboardEvent): void {
    if (this.window instanceof ControlsWindow && this.window.listening) return;
    const aside = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }[code];
    if (aside && !this.playing && !this.window) return this.aside(aside);
    if (repeat) return;
    if (code === 'Escape' && this.choicePanel) return this.decline();
    if (code === 'Escape') this.togglePause();
    if (code === 'Escape' || code === 'Enter') this.skip();
    if (this.playing) return this.act(code);
    if (code === 'Enter') { if (this.ended) this.restart(); else this.choose(this.card); }
    else if (code === 'KeyS') this.replay();
    else if (code === 'KeyH') this.changeHero();
    else if (code === 'KeyF') this.redraw();
    else if (code === 'KeyQ') this.toMenu();
    else if (code === 'KeyV') this.toggleWindow(VolumeWindow);
    else if (code === 'KeyC') this.toggleWindow(ControlsWindow);
    else if (code.startsWith('Digit')) this.choose(Number(code.slice(5)) - 1);
    if (!WINDOW_KEYS.includes(code)) this.act(code);
  }

  /** What the player's keys do outside the hero. */
  private act(code: string): void {
    const action = actionOf(code);
    if (action === 'pause') this.togglePause();
    else if (action === 'sound') this.show(this.hint, T.sounds[switchSound()], 900);
    else if (action === 'volume') this.toggleWindow(VolumeWindow);
    else if (action === 'screen') this.scale.toggleFullscreen();
  }

  private show(text: Phaser.GameObjects.Text, value: string, hold: number): void {
    this.tweens.killTweensOf(text);
    text.setText(value).setAlpha(0);
    this.tweens.chain({ targets: text, tweens: [{ alpha: 1, duration: 200 }, { alpha: 1, duration: hold }, { alpha: 0, duration: 500 }] });
  }

  private hideMessages(): void {
    for (const text of [this.hint, this.banner]) { this.tweens.killTweensOf(text); text.setAlpha(0); }
  }

  /** Only during a pause: the keys that work in these windows also move the hero. */
  private toggleWindow(Kind: typeof VolumeWindow | typeof ControlsWindow): void {
    if (this.window) return this.closeWindow();
    if (!this.panel) this.togglePause();
    if (this.panel && !this.ended) this.window = new Kind(this, 'pause');
  }

  private closeWindow(): void {
    this.window?.close();
    this.window = null;
  }

  private togglePause(): void {
    if (this.window) return this.closeWindow();
    if (this.ended || this.g.finished || this.g.choice) return;
    if (this.panel) {
      this.panel.destroy();
      this.panel = null;
      this.scene.resume('game');
      return;
    }
    this.scene.pause('game');
    playMusic(this.g.track, false);
    this.hideMessages();
    this.openPause();
  }

  private openPause(): void {
    this.panel?.destroy();
    this.panel = pauseWindow(this, this.g).setDepth(10);
    let x = 1880;
    for (const [name, text, open] of [
      ['volume', T.volume.open, () => this.toggleWindow(VolumeWindow)], ['controls', T.steer.open, () => this.toggleWindow(ControlsWindow)], ['leave', T.away.menu, () => this.toMenu()],
    ] as const) {
      const label = textButton(this, x, 1040, name, text, open).setOrigin(1, 0.5);
      this.panel.add(label);
      x -= label.width;
    }
    if (!this.g.atPeace) this.panel.add(this.add.text(1866, 1000, T.away.again, { fontFamily: FONT, fontSize: '24px', color: '#a596a0' }).setOrigin(1, 0.5));
  }

  /** The run waits in the main menu. */
  private toMenu(): void {
    if (!this.panel || this.ended || this.g.finished || this.window) return;
    this.g.leaveRun();
    sfx.choose();
    this.scene.stop('game');
    this.scene.start('title');
  }

  private showChoice(): void {
    this.hideMessages();
    const { root, point } = choiceWindow(this, this.g, (i) => this.choose(i), () => this.redraw(), () => this.decline(), (i) => this.pointAt(i));
    root.setAlpha(0);
    this.tweens.add({ targets: root, alpha: 1, duration: 200 });
    this.choicePanel = root;
    this.lightCard = point;
    // The mouse shows the card itself
    this.card = steering() === 'mouse' ? -1 : 0;
    point(this.card);
    this.shown = this.g.choice;
    this.choiceAge = 0;
  }

  /** Cards that the window shows; others may come in their place. */
  private shown: Card[] | null = null;

  private redraw(): void {
    if (this.choicePanel && this.choiceAge >= 0.35) this.g.redraw();
  }

  /** Leaves the table without taking anything, where that is allowed. */
  private decline(): void {
    if (this.choicePanel && this.choiceAge >= 0.35) this.g.decline();
  }

  private choiceAge = 0;
  /** The card that is lit up, or -1, and the way to light another one. */
  private card = -1;
  private lightCard: (i: number) => void = () => {};

  private pointAt(i: number): void {
    this.card = i;
    this.lightCard(i);
  }

  private choose(i: number): void {
    // A short lock, so a click from the fight does not pick a card by accident.
    if (!this.choicePanel || this.choiceAge < 0.35 || i < 0) return;
    this.g.pick(i);
  }

  /** The keys to the left and to the right go through the cards or turn the pages of the chronicle. */
  private aside(by: number): void {
    if (this.ended) return this.turn(-by);
    if (!this.choicePanel) return;
    const count = this.g.choice!.length;
    sfx.pickup();
    this.pointAt(this.card < 0 ? (by > 0 ? 0 : count - 1) : (this.card + by + count) % count);
  }

  /** The hero is dying: the bar and everything on it goes dark together with the room. */
  private leave(): void {
    this.hideMessages();
    this.tweens.add({ targets: this.cameras.main, alpha: 0, duration: 900, delay: 300 });
  }

  /** Enter or Esc ends the last moments of the hero early. */
  private skip(): void {
    if (this.g.dying && this.g.dying.t > 0.3) this.g.skipDeath();
  }

  private showEnd(): void {
    if (this.ended) return;
    this.tweens.killTweensOf(this.cameras.main);
    this.cameras.main.setAlpha(1);
    this.book = writeDown(this.g.report());
    this.page = 0;
    this.openPage(true);
    this.panel!.setAlpha(0);
    this.tweens.add({ targets: this.panel, alpha: 1, duration: 500 });
    sfx.pageturn();
    // The key that skipped the last moments must not start the next run
    this.time.delayedCall(250, () => { this.ended = true; });
  }

  /** fresh: the page of the run that has just ended is being written. */
  private openPage(fresh = false): void {
    this.panel?.destroy();
    this.panel = chroniclePage(this, this.book, this.page, fresh);
    const { seed, version } = this.book.runs[this.page];
    const keys = [T.again, ...(seed === null ? [] : [T.seed.again]), T.changeHero, ...(this.book.runs.length > 1 ? [T.chronicle.turn] : [])];
    this.panel.add(follow(this.add.text(VIEW_W / 2, 1044, '', { fontFamily: FONT, fontSize: '32px', color: '#e8a93c' }).setOrigin(0.5), () => keyed(keys.join('     '), 'end')));
    if (seed !== null) this.panel.add(this.add.text(40, 1044, `${T.seed.of(seedText(seed))}  ·  ${version}`, { fontFamily: FONT, fontSize: '26px', color: '#a596a0' }).setOrigin(0, 0.5));
    if (this.page) this.panel.add(this.add.text(VIEW_W - 40, 1044, T.chronicle.page(this.page + 1, this.book.runs.length), { fontFamily: FONT, fontSize: '26px', color: '#a596a0' }).setOrigin(1, 0.5));
  }

  /** Turns the pages of the chronicle: 1 goes back in time. */
  private turn(by: number): void {
    const page = this.page + by;
    if (!this.ended || page < 0 || page >= this.book.runs.length) return;
    this.page = page;
    sfx.pageturn();
    this.openPage();
  }

  /** The run on the open page once more, with its hero and in its dungeon. */
  private replay(): void {
    if (!this.ended) return;
    const { hero, seed } = this.book.runs[this.page];
    if (seed !== null) this.restart({ hero, seed, chosen: true });
  }

  /** Holding the key of bombs leaves everything behind and begins a new run, whatever is on the screen. */
  private holdToRestart(dt: number): void {
    const before = this.held;
    if (!isHeld(codeOf('bomb'))) this.held = 0;
    else if (this.held >= 0) this.held += dt;
    this.holdBar.show(this.held > HOLD.sign ? (this.held - HOLD.sign) / (HOLD.restart - HOLD.sign) : null);
    if (before <= HOLD.sign && this.held > HOLD.sign) this.g.takeBackBomb();
    if (this.held >= HOLD.restart) this.restart();
  }

  /** A new run, with the same hero and a random seed unless told otherwise. */
  private restart(run: { hero: WeaponId; seed?: number; chosen?: boolean } = { hero: this.g.player.weapon }): void {
    this.scene.stop('game');
    this.scene.launch('game', run);
    this.scene.restart();
    this.scene.bringToTop('hud');
  }

  private changeHero(): void {
    if (!this.ended) return;
    this.scene.stop('game');
    this.scene.start('heroes');
  }

  update(_time: number, deltaMs: number): void {
    this.choiceAge += deltaMs / 1000;
    this.holdToRestart(deltaMs / 1000);
    const p = this.g.player;
    if (!p || !this.g.room) return;
    if (this.choicePanel && this.g.choice !== this.shown) { this.choicePanel.destroy(); this.choicePanel = null; }
    if (this.g.choice && !this.choicePanel) this.showChoice();
    const gap = Math.min(50, 400 / (p.maxHp / 2 - 1));
    this.hearts.forEach((h, i) => {
      h.setVisible(i < p.maxHp / 2).setX(HEART_X + i * gap);
      this.rims[i].setX(h.x);
      const left = p.hp - i * 2;
      const armor = p.armor - i * 2;
      this.rims[i].setVisible(armor > 0).setTexture(armor >= 2 ? 'armorRim' : 'armorRimHalf').setScale(h.scale);
      h.setTexture(left >= 2 ? 'heart' : left === 1 ? 'heartHalf' : 'heartEmpty');
      h.setScale(p.hp <= 3 && left > 0 ? 2 + Math.sin(this.time.now / 110) * 0.2 : 2);
    });
    const layout = p.spells.length > SPELL_SLOTS ? THREE : TWO;
    if (layout !== this.layout) this.arrange(layout);
    this.gfx.clear();
    this.shade.clear();
    this.drawSlots();
    this.drawMeter(DODGE.x, DODGE.y, DODGE.w, DODGE.h, p.dodgeReady, p.dodgeReady >= 1 ? [0x8ff0dc, 0x5fe0c4, 0x2f8f86] : [0x2f8f86, 0x1f6f6b, 0x174f4d]);
    // Experience in the groove on the bottom edge of the bar
    recolour(this.level.setText(`${T.level} ${p.level}`), p.pendingLevels ? '#5fe0c4' : '#c2b6ab');
    const xp = Math.round((MAP.x * Math.min(1, p.xp / xpToNext(p.level))) / 2) * 2;
    this.gfx.fillStyle(0x2f8f86, 1).fillRect(0, XP_Y, xp, XP_H).fillStyle(0x5fe0c4, 1).fillRect(0, XP_Y, xp, XP_H / 2);
    this.coins.setText(String(p.coins)).setAlpha(p.coins ? 1 : 0.45);
    this.keys.setText(String(p.keys)).setAlpha(p.keys ? 1 : 0.45);
    this.keyIcon.setAlpha(p.keys ? 1 : 0.3);
    this.bombs.setText(String(p.bombs)).setAlpha(p.bombs ? 1 : 0.45);
    this.bombIcon.setAlpha(p.bombs ? 1 : 0.3);
    if (this.stats?.player !== p) { this.stats?.destroy(); this.stats = new StatsView(this, p); }
    this.stats.update(this.panel || this.choicePanel ? 0 : deltaMs / 1000);
    this.drawForms();
    this.drawRelics();
    this.drawSeals();
    this.drawBoss();
    this.drawArena();
    this.map.update(this.g.dungeon.rooms, this.g.room, p.has('map'), p.cursed('context'), p.weapon === 'tome');
    this.bigMap.show(isHeld(...codesOf('map')) && !this.panel && !this.choicePanel, this.g, deltaMs / 1000);
    // The large map says everything the small one does, and needs its corner
    for (const o of [this.map.root, this.mapFrame]) o.setAlpha(1 - this.bigMap.open);
    this.showCursor();
  }

  /** Without a mouse the cursor would only cover the fight; in the windows it is there for everybody. */
  private showCursor(): void {
    const cursor = steering() === 'mouse' || this.panel || this.choicePanel ? 'crosshair' : 'none';
    if (cursor === this.cursor) return;
    this.cursor = cursor;
    this.input.setDefaultCursor(cursor);
  }

  private cursor = 'crosshair';

  /** A meter in an iron frame; colours from top to bottom. */
  private drawMeter(x: number, y: number, w: number, h: number, q: number, [hi, mid, lo]: number[]): void {
    this.gfx.fillStyle(0x07050b, 1).fillRect(x - 4, y - 4, w + 8, h + 8).fillStyle(0x4b5a6b, 1).fillRect(x - 2, y - 2, w + 4, h + 4).fillStyle(0x0e0b14, 1).fillRect(x, y, w, h);
    const len = Math.round((w * q) / 2) * 2;
    this.gfx.fillStyle(mid, 1).fillRect(x, y, len, h).fillStyle(hi, 1).fillRect(x, y, len, 4).fillStyle(lo, 1).fillRect(x, y + h - 4, len, 4);
  }

  private drawBoss(): void {
    const { boss } = this.g, { x, y, w, h } = BOSS_BAR, gfx = this.bossGfx.clear();
    this.bossName.setVisible(!!boss);
    if (!boss) return;
    this.bossName.setText(T.bosses[boss.kind][0]);
    const len = (hp: number) => Math.round((w * Math.max(0, hp)) / boss.maxHp / 2) * 2;
    gfx.fillStyle(0x07050b, 1).fillRect(x - 8, y - 8, w + 16, h + 16).fillStyle(0xa8702c, 1).fillRect(x - 6, y - 6, w + 12, h + 12).fillStyle(0xffe9a3, 1).fillRect(x - 6, y - 6, w + 12, 2)
      .fillStyle(0x07050b, 1).fillRect(x - 2, y - 2, w + 4, h + 4).fillStyle(0x1d1220, 1).fillRect(x, y, w, h);
    gfx.fillStyle(0xffe9a3, 1).fillRect(x, y, len(boss.barHp), h);
    gfx.fillStyle(0xc23a3a, 1).fillRect(x, y, len(boss.hp), h).fillStyle(0xe8655a, 1).fillRect(x, y, len(boss.hp), 4).fillStyle(0x7a1f2b, 1).fillRect(x, y + h - 6, len(boss.hp), 6);
    // A mark where the rage begins
    gfx.fillStyle(0x07050b, 0.8).fillRect(x + w * BOSS_RAGE - 2, y, 4, h);
  }

  /** The waves of the arena in the place of the health of a boss: beaten ones, the present one and, between them, the time left to breathe. */
  private drawArena(): void {
    const { arena } = this.g;
    if (!arena?.open) return;
    const { y, h } = BOSS_BAR, gfx = this.bossGfx, w = 96, gap = 14, x0 = (VIEW_W - arena.waves * (w + gap) + gap) / 2;
    this.bossName.setVisible(true).setText(T.arena.wave(arena.wave, arena.waves));
    for (let i = 0; i < arena.waves; i++) {
      const x = x0 + i * (w + gap), full = i < arena.wave - (arena.rest === null ? 1 : 0), next = i === arena.wave;
      gfx.fillStyle(0x07050b, 1).fillRect(x - 6, y - 6, w + 12, h + 12).fillStyle(0xa8702c, 1).fillRect(x - 4, y - 4, w + 8, h + 8).fillStyle(0x1d1220, 1).fillRect(x, y, w, h);
      if (full) gfx.fillStyle(0xe8a93c, 1).fillRect(x, y, w, h).fillStyle(0xffe9a3, 1).fillRect(x, y, w, 4);
      else if (next && arena.rest !== null) gfx.fillStyle(0x5fe0c4, 1).fillRect(x, y, Math.round((w * arena.rest) / 2) * 2, h);
      else if (i === arena.wave - 1) gfx.fillStyle(0xc23a3a, 1).fillRect(x, y, w, h).fillStyle(0xe8655a, 1).fillRect(x, y, w, 4);
    }
  }

  private drawForms(): void {
    const owned = [...this.g.player.forms];
    this.forms.forEach(({ frame, icon }, i) => {
      frame.setVisible(!!owned[i]);
      icon.setVisible(!!owned[i]);
      if (owned[i] && icon.texture.key !== owned[i]) fitIcon(icon, owned[i], 38);
    });
  }

  private drawRelics(): void {
    const owned = [...this.g.player.artifacts], big = owned.length <= RELICS_BIG;
    this.relics.forEach((r, i) => {
      r.setVisible(i < owned.length);
      if (!owned[i]) return;
      if (r.texture.key !== owned[i] || r.scale !== (big ? 2 : 1)) fitIcon(r, owned[i], big ? 64 : 32);
      const { relics, step } = this.layout;
      if (big) r.setPosition(relics + i * step, FRAME_Y);
      else r.setPosition(relics - 14 + (i % 10) * (step - 26), 30 + Math.floor(i / 10) * 44);
    });
  }

  private drawSeals(): void {
    const curses = [...this.g.player.curses];
    this.seals.forEach((seal, i) => {
      const id = curses[i];
      seal.setVisible(!!id);
      if (id && seal.texture.key !== sealOf(id)) fitIcon(seal, sealOf(id), SEALS.size);
    });
  }

  /** Puts the frames of the spells and the counters where there is room for them. */
  private arrange(layout: typeof TWO): void {
    this.layout = layout;
    this.slots.forEach(({ frame, icon, label }, i) => {
      const x = i ? layout.spells[i - 1] : WEAPON_X, shown = i < MOST_SPELLS || layout === THREE;
      frame.setX(x).setVisible(shown);
      icon.setX(x);
      label.setX(x - FRAME / 2 + 10).setVisible(shown);
    });
    for (const { icon, text } of this.counters) { icon.setX(layout.counters); text.setX(layout.counters + 28); }
  }

  private drawSlots(): void {
    const p = this.g.player, half = FRAME / 2;
    this.slots.forEach(({ frame, icon }, i) => {
      const n = i - 1, isSpell = n >= 0, id = isSpell ? p.spells[n] : p.weapon;
      const { x } = frame;
      let trim: Trim = 'dim';
      icon.setVisible(!!id);
      if (id) {
        const ready = !isSpell || p.spellReady(n);
        if (icon.texture.key !== id) fitIcon(icon, id, 66);
        icon.setAlpha(ready ? 1 : 0.35);
        if (isSpell) this.drawCharge(x, id as SpellId, p.spellCharge[n]);
        else if (p.arm instanceof Quiver) this.segments(x, FORM.quiverSize, (n) => (n < (p.arm as Quiver).left ? 0xffd36a : 0x0e0b14));
        if (!isSpell && p.attackReady < 1) this.shade.fillStyle(0x07050b, 0.55).fillRect(x - half + 8, FRAME_Y - half + 8, FRAME - 16, (FRAME - 16) * (1 - p.attackReady));
        trim = !isSpell ? 'gold' : ready ? 'violet' : 'stone';
      }
      setTrim(frame, FRAME, trim);
    });
  }

  /** One segment for every room needed to charge the spell. */
  private drawCharge(x: number, id: SpellId, charge: number): void {
    const { rooms } = SPELLS[id];
    // Charges of the second use, from the Sixth Finger, turn the segments gold
    this.segments(x, rooms, (n) => (n < charge - rooms ? 0xffcf5a : n >= charge ? 0x0e0b14 : charge >= rooms ? 0xc79bf0 : 0x7a49ad));
  }

  /** A column of small windows on the right side of a frame, from the bottom up. */
  private segments(x: number, count: number, color: (n: number) => number): void {
    const gap = 4, h = (FRAME - gap * (count - 1)) / count, left = x + FRAME / 2 + 4;
    for (let n = 0; n < count; n++) {
      const y = FRAME_Y + FRAME / 2 - h - n * (h + gap);
      this.gfx.fillStyle(0x07050b, 1).fillRect(left, y, 14, h).fillStyle(0x574a64, 1).fillRect(left + 2, y + 2, 10, h - 4);
      this.gfx.fillStyle(color(n), 1).fillRect(left + 4, y + 4, 6, h - 8);
    }
  }
}
