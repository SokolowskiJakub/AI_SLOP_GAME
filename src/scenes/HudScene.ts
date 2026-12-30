import Phaser from 'phaser';
import { actionOf, codeOf, codesOf } from '../core/bindings';
import { onSteering, steering } from '../core/controls';
import { isHeld } from '../core/keys';
import { playMusic, switchSound } from '../core/music';
import { setPlace } from '../core/pad';
import { sfx, unlockAudio } from '../core/sfx';
import { ARTIFACT_IDS } from '../data/artifacts';
import { CURSE_IDS, sealOf } from '../data/curses';
import { T } from '../i18n';
import { isGuest } from '../world/dungeon';
import { MOST_SPELLS, SPELLS, SPELL_SLOTS, type SpellId } from '../data/spells';
import { FORM } from '../data/transformations';
import { xpToNext, type Card } from '../data/upgrades';
import type { WeaponId } from '../data/weapons';
import { BossBar } from '../ui/BossBar';
import { hudBar, XP } from '../ui/frames';
import { writeDown, type Book } from '../core/chronicle';
import { seedText } from '../core/seed';
import { chroniclePage } from '../ui/ChroniclePage';
import { ControlsWindow } from '../ui/ControlsWindow';
import { Hearts } from '../ui/Hearts';
import { HoldBar } from '../ui/HoldBar';
import { fitIcon } from '../ui/icons';
import { follow, keyed } from '../ui/keyText';
import { MapView, MINI } from '../ui/MapView';
import { recolour, StatsView } from '../ui/StatsView';
import { textButton, VolumeWindow } from '../ui/VolumeWindow';
import { MapWindow } from '../ui/MapWindow';
import { Parchment } from '../ui/Parchment';
import { choiceWindow, pauseWindow } from '../ui/windows';
import { FONT, FONT_TITLE, HUD_H, VIEW_H, VIEW_W, ZOOM } from '../view';
import { Quiver } from '../game/ownArms';
import type { GameScene } from './GameScene';

/** Frames on the bar: the weapon and the spells. FRAME: the side of the dark window in them, which is not in the middle of the picture. */
const WEAPON_X = 594, FRAME = 70, FRAME_Y = 53, WINDOW = { weapon: [48.5 / 98, 54.5 / 104], spell: [48 / 98, 48 / 98] };
/** A third spell needs room: the frames move closer together, and the counters with the artifacts a little to the right. */
const TWO = { spells: [736, 864, 864], counters: 976, relics: 1090, step: 76 }, THREE = { spells: [718, 842, 966], counters: 1058, relics: 1172, step: 66 };
/** The most rooms a spell needs to be charged. */
const MOST_ROOMS = Math.max(...Object.values(SPELLS).map((s) => s.rooms));
const SPELL_KEYS = ['{spell1}', '{spell2}', '{spell3}'];
/** Keys that mean something in the windows, on the cards or at the end of a run; there they come before what the player chose for the game. */
const WINDOW_KEYS = ['Escape', 'Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyH', 'KeyF', 'KeyQ', 'KeyV', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
/** Small frames next to the weapon show what it turned into: two after bosses and one from the forgotten forge. */
const FORMS_AT = [[512, 27], [512, 79], [458, 79]];
/** The row under the hearts: the level on a shield, the boot and the groove that fills up until the next dodge; left and top: where the groove is in its picture. */
const ROW_Y = 77, LEVEL_X = 92, BOOT_X = 146, DODGE = { x: 218, y: ROW_Y - 7, w: 192, h: 13, left: 54, top: 38 };
/** Artifacts: up to this many as large drawings, then small ones in two rows. */
const RELICS_BIG = 7;
/** The map hangs in the corner and reaches below the bar onto the room wall. The largest floor, seven rooms by five, still keeps its distance from the frame (MINI in MapView.ts). */
const MAP = { x: 1610, y: 4, w: 300, h: 176 };

/** Seconds of holding the key of bombs that begin a new run, and after how many the bar shows that this is no longer a bomb. */
const HOLD = { restart: 4, sign: 0.5 };

/** Seals of the curses hang on the wall under the map. */
const SEALS = { x: VIEW_W - 38, y: HUD_H + 106, size: 48, gap: 54 };
/** Colours of the experience and of the dodge from the top down, for a bar that is still filling up and for a full one. */
const FILLING = [0x2f8f86, 0x1f6f6b, 0x174f4d], FULL = [0x8ff0dc, 0x5fe0c4, 0x2f8f86];

/** The bar with hearts, weapons, spells and the map, plus the windows: pause, level-up, large map and end of the run. */
export class HudScene extends Phaser.Scene {
  private g!: GameScene;
  private hearts!: Hearts;
  private boot!: Phaser.GameObjects.Image;
  private slots: { frame: Phaser.GameObjects.Image; icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; crystals: Phaser.GameObjects.Image[] }[] = [];
  /** Pictures and numbers of coins, keys and bombs. */
  private counters: { icon: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text }[] = [];
  private layout = TWO;
  /** Weapon transformations, on the left side of the weapon. */
  private forms: { frame: Phaser.GameObjects.Image; icon: Phaser.GameObjects.Image }[] = [];
  /** Weapon cooldown shade, drawn above the icons. */
  private shade!: Phaser.GameObjects.Graphics;
  private gfx!: Phaser.GameObjects.Graphics;
  /** The experience lies under the clamps of its bar. */
  private xpGfx!: Phaser.GameObjects.Graphics;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Parchment;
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
  /** The experience on the bar, in whole levels; it runs after the real one. */
  private xp = { shown: 0, player: null as unknown };
  private relics: Phaser.GameObjects.Image[] = [];
  private seals: Phaser.GameObjects.Image[] = [];
  private chains: Phaser.GameObjects.Image[] = [];
  private keys!: Phaser.GameObjects.Text;
  private keyIcon!: Phaser.GameObjects.Image;
  private bombs!: Phaser.GameObjects.Text;
  private bombIcon!: Phaser.GameObjects.Image;
  private coins!: Phaser.GameObjects.Text;
  private bossBar!: BossBar;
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
    this.xpGfx = this.add.graphics();
    for (let i = 1; i < 10; i++) this.add.image(XP.x + (XP.w * i) / 10, XP.y + XP.h / 2, 'ui-clamp');

    this.add.image(DODGE.x - DODGE.left, DODGE.y - DODGE.top, 'ui-dodge-bar').setOrigin(0);
    this.gfx = this.add.graphics();
    this.hearts = new Hearts(this);
    this.boot = this.add.image(BOOT_X, ROW_Y, 'ui-boot');
    this.add.image(LEVEL_X, ROW_Y, 'ui-shield');
    this.level = this.add.text(LEVEL_X, ROW_Y - 1, '', { fontFamily: FONT, fontSize: '32px', color: '#efe6d2', stroke: '#0b0812', strokeThickness: 6 }).setOrigin(0.5);
    this.relics = ARTIFACT_IDS.map(() => this.add.image(0, 0, 'fang').setVisible(false));
    this.chains = CURSE_IDS.map((_, i) => this.add.image(SEALS.x - i * SEALS.gap, SEALS.y - SEALS.size / 2 + 6, 'ui-chain').setOrigin(0.5, 1).setVisible(false));
    this.seals = CURSE_IDS.map((_, i) => this.add.image(SEALS.x - i * SEALS.gap, SEALS.y, 'px').setVisible(false));

    this.counters = (['coin', 'key', 'bomb'] as const).map((icon, i) => {
      const y = 18 + i * 31;
      return { icon: this.add.image(0, y, `ui-${icon}`), text: this.add.text(0, y, '', { fontFamily: FONT, fontSize: '34px', color: '#efe6d2' }).setOrigin(0, 0.5) };
    });
    this.coins = this.counters[0].text;
    ({ icon: this.keyIcon, text: this.keys } = this.counters[1]);
    ({ icon: this.bombIcon, text: this.bombs } = this.counters[2]);

    const frames = Array.from({ length: 1 + MOST_SPELLS }, (_, i) => {
      const [left, top] = i ? WINDOW.spell : WINDOW.weapon;
      return {
        frame: this.add.image(WEAPON_X, FRAME_Y, i ? 'ui-frame-spell' : 'ui-frame-weapon').setOrigin(left, top), icon: this.add.image(WEAPON_X, FRAME_Y, 'px'),
        // From the top down, so that where they are crowded the lower one stands in front
        crystals: Array.from({ length: i ? MOST_ROOMS : FORM.quiverSize }, () => this.add.image(0, 0, 'ui-crystal-off').setVisible(false)).reverse(),
      };
    });
    this.forms = FORMS_AT.map(([x, y]) => ({ frame: this.add.image(x, y, 'ui-frame-form').setScale(0.54).setVisible(false), icon: this.add.image(x, y, 'px').setVisible(false) }));
    this.shade = this.add.graphics();
    this.slots = frames.map((f, i) => ({ ...f, label: follow(this.add.text(0, FRAME_Y - FRAME / 2 - 2, '', { fontFamily: FONT, fontSize: '26px', color: '#efe6d2', stroke: '#0b0812', strokeThickness: 6 }), () => keyed(SPELL_KEYS[i - 1] ?? '', 'game', true)) }));
    this.arrange(TWO);

    this.mapFrame = this.add.image(MAP.x, MAP.y, 'ui-map-frame').setOrigin(0);
    this.map = new MapView(this, MAP.x + MAP.w / 2, MAP.y + MAP.h / 2, MINI);

    this.bossBar = new BossBar(this);
    this.banner = this.add.text(VIEW_W / 2, 330, '', { fontFamily: FONT_TITLE, fontSize: '120px', color: '#efe6d2', stroke: '#0b0910', strokeThickness: 12 }).setOrigin(0.5).setAlpha(0);
    this.hint = new Parchment(this);
    this.vignette = this.add.rectangle(0, HUD_H, VIEW_W, VIEW_H - HUD_H, 0xc23a3a).setOrigin(0).setAlpha(0);
    this.bigMap = new MapWindow(this);

    const on = (event: string, fn: (...args: any[]) => void) => {
      this.g.events.on(event, fn);
      this.events.once('shutdown', () => this.g.events.off(event, fn));
    };
    // Below whoever sells or gives something, or the title would cover what they say
    on('banner', (text: string) => this.show(this.banner.setY(this.g.room.kind === 'shop' || isGuest(this.g.room.kind) ? 610 : 330), text, 1500));
    on('hint', (text: string) => this.hint.show(text));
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
    // On the way down to the next floor there is nothing to stop
    const blur = () => { if (!this.panel && !this.scene.isSleeping()) this.togglePause(); };
    this.game.events.on(Phaser.Core.Events.BLUR, blur);
    setPlace(() => (this.ended || this.g.finished ? 'end' : this.panel ? 'pause' : this.choicePanel ? 'cards' : 'game'), () => this.g.player?.spells.length > SPELL_SLOTS);
    // The pause lists the keys, so it is written anew when the player takes up something else
    const forget = onSteering(() => { if (this.panel && !this.ended && !this.g.finished) this.openPause(); });
    // What was being said in the arena would go on after the way down
    const hush = () => this.hideMessages();
    this.events.on('sleep', hush);
    this.events.once('shutdown', () => { this.game.events.off(Phaser.Core.Events.BLUR, blur); this.events.off('sleep', hush); forget(); });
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
    else if (action === 'sound') this.hint.show(T.sounds[switchSound()], 1.2);
    else if (action === 'volume') this.toggleWindow(VolumeWindow);
    else if (action === 'screen') this.scale.toggleFullscreen();
  }

  private show(text: Phaser.GameObjects.Text, value: string, hold: number): void {
    this.tweens.killTweensOf(text);
    text.setText(value).setAlpha(0);
    this.tweens.chain({ targets: text, tweens: [{ alpha: 1, duration: 200 }, { alpha: 1, duration: hold }, { alpha: 0, duration: 500 }] });
  }

  private hideMessages(): void {
    this.hint.hide();
    this.tweens.killTweensOf(this.banner);
    this.banner.setAlpha(0);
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
    this.hearts.update(p, this.time.now);
    const layout = p.spells.length > SPELL_SLOTS ? THREE : TWO;
    if (layout !== this.layout) this.arrange(layout);
    this.gfx.clear();
    this.shade.clear();
    this.drawSlots();
    const rested = p.dodgeReady >= 1;
    fill(this.gfx, DODGE, p.dodgeReady, rested ? FULL : FILLING);
    this.boot.setTexture(rested ? 'ui-boot' : 'ui-boot-off');
    this.drawLevel(deltaMs / 1000);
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
    this.bossBar.update(this.g, this.time.now);
    this.map.update(this.g.dungeon.rooms, this.g.room, p.has('map'), p.cursed('context'), p.weapon === 'tome');
    this.bigMap.show(isHeld(...codesOf('map')) && !this.panel && !this.choicePanel, this.g, deltaMs / 1000);
    // The large map says everything the small one does, and needs its corner
    for (const o of [this.map.root, this.mapFrame]) o.setAlpha(1 - this.bigMap.open);
    this.hint.update(deltaMs / 1000, { x: p.x * ZOOM, y: HUD_H + p.y * ZOOM }, this.bigMap.open);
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

  /** Experience in the groove on the bottom edge of the bar. It flows in, through the end of the bar and over to the next level. */
  private drawLevel(dt: number): void {
    const p = this.g.player, now = p.level + Math.min(1, p.xp / xpToNext(p.level)), { xp } = this;
    if (xp.player !== p) Object.assign(xp, { player: p, shown: now });
    xp.shown = Math.abs(now - xp.shown) < 0.002 ? now : xp.shown + (now - xp.shown) * Math.min(1, dt * 7);
    recolour(this.level.setText(String(p.level)), p.pendingLevels ? '#5fe0c4' : '#efe6d2');
    const part = xp.shown - Math.min(p.level, Math.floor(xp.shown));
    fill(this.xpGfx.clear(), XP, part, FULL);
    // The end of it shines while more is coming
    if (part > 0) this.xpGfx.fillStyle(0xd8fff4, xp.shown === now ? 0.5 : 1).fillRect(XP.x + Math.max(0, XP.w * part - 4), XP.y, 4, XP.h);
  }

  private drawForms(): void {
    const owned = [...this.g.player.forms];
    this.forms.forEach(({ frame, icon }, i) => {
      frame.setVisible(!!owned[i]);
      icon.setVisible(!!owned[i]);
      if (owned[i] && icon.texture.key !== owned[i]) fitIcon(icon, owned[i], 32);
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
      this.chains[i].setVisible(!!id);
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
      label.setX(x - FRAME / 2 + 2).setVisible(shown);
    });
    for (const { icon, text } of this.counters) { icon.setX(layout.counters); text.setX(layout.counters + 24); }
  }

  private drawSlots(): void {
    const p = this.g.player, half = FRAME / 2;
    this.slots.forEach(({ frame, icon, crystals }, i) => {
      const n = i - 1, isSpell = n >= 0, id = isSpell ? p.spells[n] : p.weapon, ready = !!id && (!isSpell || p.spellReady(n));
      icon.setVisible(!!id);
      if (id && icon.texture.key !== id) fitIcon(icon, id, 66);
      icon.setAlpha(ready ? 1 : 0.35);
      frame.setTint(ready ? 0xffffff : id ? 0xa79fb4 : 0x6f6878);
      if (isSpell) this.drawCharge(crystals, frame.x, id as SpellId | null, p.spellCharge[n]);
      else {
        this.setCrystals(crystals, frame.x, p.arm instanceof Quiver ? FORM.quiverSize : 0, (n) => (n < (p.arm as Quiver).left ? '-gold' : '-off'));
        if (p.attackReady < 1) this.shade.fillStyle(0x07050b, 0.55).fillRect(frame.x - half, FRAME_Y - half, FRAME, FRAME * (1 - p.attackReady));
      }
    });
  }

  /** One crystal for every room needed to charge the spell. */
  private drawCharge(crystals: Phaser.GameObjects.Image[], x: number, id: SpellId | null, charge: number): void {
    const rooms = id ? SPELLS[id].rooms : 0;
    // Charges of the second use, from the Sixth Finger, turn the crystals gold
    this.setCrystals(crystals, x, rooms, (n) => (n < charge - rooms ? '-gold' : n < charge ? '' : '-off'));
  }

  /** A column of crystals on the right side of a frame, from the bottom up. */
  private setCrystals(crystals: Phaser.GameObjects.Image[], x: number, count: number, look: (n: number) => string): void {
    const step = Math.min(31, 64 / Math.max(1, count - 1));
    crystals.forEach((crystal, n) => {
      crystal.setVisible(n < count);
      if (n < count) crystal.setTexture(`ui-crystal${look(n)}`).setPosition(x + 60, FRAME_Y + ((count - 1) / 2 - n) * step);
    });
  }
}

/** Fills a part of a groove; colours from the top down. */
function fill(gfx: Phaser.GameObjects.Graphics, { x, y, w, h }: { x: number; y: number; w: number; h: number }, part: number, [hi, mid, lo]: number[]): void {
  const len = Math.round(w * part), edge = Math.round(h / 4);
  gfx.fillStyle(mid, 1).fillRect(x, y, len, h).fillStyle(hi, 1).fillRect(x, y, len, edge).fillStyle(lo, 1).fillRect(x, y + h - edge, len, edge);
}
