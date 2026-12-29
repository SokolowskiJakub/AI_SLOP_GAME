import Phaser from 'phaser';
import { imageOf } from '../art/images';
import { createTextures } from '../art/textures';
import { steering } from '../core/controls';
import { playMusic } from '../core/music';
import { setPlace } from '../core/pad';
import { forgetRun, openRun, type SavedRun } from '../core/save';
import { isMute, sfx, unlockAudio } from '../core/sfx';
import { VERSION } from '../core/version';
import { LANGUAGES, language, setLanguage, T, type Language } from '../i18n';
import { AskWindow } from '../ui/AskWindow';
import { clock } from '../ui/ChroniclePage';
import { ControlsWindow } from '../ui/ControlsWindow';
import { Embers } from '../ui/Embers';
import { HelpWindow } from '../ui/HelpWindow';
import { keyed } from '../ui/keyText';
import { VolumeWindow } from '../ui/VolumeWindow';
import { FONT, VIEW_H, VIEW_W } from '../view';

/** The first one is there only when a run waits. */
const ITEMS = ['continue', 'play', 'help', 'controls', 'volume', 'language'] as const;
type Item = (typeof ITEMS)[number];

/** The menu stands on the left, where the picture is calm and dark. Under a run that waits the other buttons are smaller. */
const MENU = { x: 500, y: 584, step: 93, scale: 0.8 }, SMALL = { y: 684, step: 74, scale: 0.64 };
/** The picture is a bit larger than the screen and leans away from the mouse. */
const ZOOM_IN = 1.03, LEAN = 14;
/** Lights of the picture that flicker: the lantern, the candles, the hands and the face of the king. */
const LIGHTS = [
  { x: 1431, y: 598, size: 6, color: 0xe08a35, alpha: 0.42, wave: 0.12 },
  { x: 1152, y: 850, size: 2.4, color: 0xe08a35, alpha: 0.4, wave: 0.16 },
  { x: 1178, y: 884, size: 1.6, color: 0xe08a35, alpha: 0.35, wave: 0.16 },
  { x: 1711, y: 704, size: 2.2, color: 0xe08a35, alpha: 0.35, wave: 0.16 },
  { x: 1006, y: 335, size: 2.6, color: 0x7a49ad, alpha: 0.5, wave: 0.3 },
  { x: 1160, y: 335, size: 2.6, color: 0x7a49ad, alpha: 0.5, wave: 0.3 },
  { x: 1083, y: 306, size: 1.4, color: 0x9a5fe0, alpha: 0.5, wave: 0.3 },
];
/** Somebody keeps looking out of the dark. */
const EYES = [[74, 600, 0xe8655a], [128, 770, 0xe8a93c], [48, 930, 0x5fe0c4], [812, 640, 0xe8a93c], [872, 540, 0xe8655a], [206, 1030, 0xe8655a], [800, 1012, 0x5fe0c4]] as const;

export class TitleScene extends Phaser.Scene {
  private stage!: Phaser.GameObjects.Container;
  private glows: Phaser.GameObjects.Image[] = [];
  private embers!: Embers;
  private fog: Phaser.GameObjects.TileSprite[] = [];
  private buttons: { plate: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }[] = [];
  private window: VolumeWindow | ControlsWindow | HelpWindow | AskWindow | null = null;
  private hint!: Phaser.GameObjects.Text;
  private items: readonly Item[] = ITEMS;
  private at = 0;
  private run: SavedRun | null = null;

  constructor() {
    super('title');
  }

  /** lost: the saved run turned out to be broken when the game tried to open it. */
  create(data: { lost?: boolean; item?: Item } = {}): void {
    // The engine keeps what a scene was given and would hand it over again next time
    this.scene.settings.data = {};
    playMusic('menu');
    setPlace(() => 'menu');
    const saved = openRun(), lost = data.lost || saved === 'spoiled';
    if (lost) forgetRun();
    this.run = saved === 'spoiled' || lost ? null : saved;
    this.items = ITEMS.filter((item) => item !== 'continue' || this.run);
    this.at = Math.max(0, this.items.indexOf(data.item ?? 'continue'));
    if (!this.textures.exists('fog')) createTextures(this);
    this.window = null;
    this.cameras.main.setBackgroundColor('#0b0812').fadeIn(700, 7, 5, 11);
    this.input.setDefaultCursor(`url(${imageOf('menu-pointer').src}) 2 2, pointer`);
    this.paint();
    document.getElementById('loading')?.remove();

    const logo = this.add.image(MENU.x, 254, `menu-logo-${language}`);
    this.tweens.add({ targets: logo, y: 262, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(MENU.x, 508, lost ? T.menu.lost : T.credit, { fontFamily: FONT, fontSize: '30px', color: lost ? '#e8a93c' : '#5fe0c4' }).setOrigin(0.5).setShadow(0, 2, '#07050b', 4);
    this.hint = this.add.text(MENU.x, 1044, '', { fontFamily: FONT, fontSize: '28px', color: '#a596a0' }).setOrigin(0.5).setShadow(0, 2, '#07050b', 4);

    this.add.text(VIEW_W - 24, 1044, VERSION, { fontFamily: FONT, fontSize: '28px', color: '#a596a0' }).setOrigin(1, 0.5).setShadow(0, 2, '#07050b', 4);

    const { run } = this;
    this.buttons = this.items.map((item, i) => {
      const small = run && item !== 'continue', y = small ? SMALL.y + (i - 1) * SMALL.step : MENU.y + i * MENU.step, scale = small ? SMALL.scale : run ? 0.95 : MENU.scale;
      const plate = this.add.image(MENU.x, y, 'menu-button').setName(`menu-${item}`).setScale(scale).setInteractive();
      plate.on('pointerover', () => this.point(i));
      plate.on('pointerdown', () => this.choose(item));
      return { plate, label: this.add.text(MENU.x, y - (item === 'continue' ? 17 : 2), T.menu[item], { fontFamily: FONT, fontSize: `${50 * scale}px`, color: '#c2b6ab' }).setOrigin(0.5).setShadow(0, 3, '#07050b', 0) };
    });
    if (run) this.add.text(MENU.x, MENU.y + 23, `${T.heroNames[run.hero.weapon][0]}  ·  ${T.floorName(run.floor)}  ·  ${clock(run.stats.time)}`, { fontFamily: FONT, fontSize: '25px', color: '#c2b6ab' }).setOrigin(0.5).setShadow(0, 2, '#07050b', 0);
    this.point(this.at, true);

    const move = (by: number) => this.point((this.at + by + this.items.length) % this.items.length), enter = () => this.choose(this.items[this.at]);
    const acts: Record<string, () => void> = {
      ArrowUp: () => move(-1), KeyW: () => move(-1), ArrowDown: () => move(1), KeyS: () => move(1),
      Enter: enter, NumpadEnter: enter, Space: enter, KeyL: () => this.choose('language'), KeyV: () => this.choose('volume'), KeyC: () => this.choose('controls'),
    };
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (this.window instanceof AskWindow) this.window.key(e);
      else if (!this.window) acts[e.code]?.();
      else if (this.window instanceof ControlsWindow && this.window.listening) return;
      else if (e.code === 'Escape' || (e.code === 'KeyV' && this.window instanceof VolumeWindow) || (e.code === 'KeyC' && this.window instanceof ControlsWindow)) this.close();
    });
  }

  /** The picture with everything that moves in it. */
  private paint(): void {
    const at = (x: number, y: number): [number, number] => [x - VIEW_W / 2, y - VIEW_H / 2];
    this.glows = LIGHTS.map(({ x, y, size, color }) => this.add.image(...at(x, y), 'glow').setScale(size).setTint(color).setBlendMode(Phaser.BlendModes.ADD));
    const eyes = EYES.map(([x, y, color], i) => {
      const pair = this.add.container(...at(x, y), [-9, 9].map((dx) => this.add.rectangle(dx, 0, 9, 5, color).setRotation(dx < 0 ? 0.3 : -0.3))).setScale(1, 0);
      this.tweens.add({ targets: pair, scaleY: 1, duration: 160, hold: 1800 + i * 430, yoyo: true, repeat: -1, delay: 900 + i * 1300, repeatDelay: 3500 + ((i * 1700) % 5200) });
      return pair;
    });
    this.embers = new Embers(this, 46, { x: 820, w: 1100, y: VIEW_H + 20, spread: 900, speed: [26, 86], life: [5, 14], size: [4, 10] });
    this.embers.root.setPosition(-VIEW_W / 2, -VIEW_H / 2);
    this.stage = this.add.container(VIEW_W / 2, VIEW_H / 2, [this.add.image(0, 0, 'menu-title'), ...eyes, ...this.glows, this.embers.root]).setScale(ZOOM_IN);
    this.fog = [0.16, 0.1].map((alpha, i) => this.add.tileSprite(0, VIEW_H, VIEW_W, 380 - i * 120, 'fog').setOrigin(0, 1).setTileScale(5 + i * 3).setTint(0x8c86a8).setAlpha(0, 0, alpha, alpha));
  }

  override update(time: number, delta: number): void {
    const t = time / 1000, dt = Math.min(0.05, delta / 1000), { x, y } = this.input.activePointer;
    this.stage.x += (VIEW_W / 2 - (x / VIEW_W - 0.5) * LEAN * 2 - this.stage.x) * Math.min(1, dt * 3);
    this.stage.y += (VIEW_H / 2 - (y / VIEW_H - 0.5) * LEAN - this.stage.y) * Math.min(1, dt * 3);
    this.glows.forEach((l, i) => { const { alpha, wave } = LIGHTS[i]; l.setAlpha(alpha + wave * (Math.sin(t * (3 + i) + i * 2) * 0.5 + Math.sin(t * (11 + i * 3)) * 0.3)); });
    this.fog.forEach((f, i) => { f.tilePositionX += dt * (3 + i * 4) * (i ? -1 : 1); });
    this.embers.update(t, dt);
    // Browsers do not take a gamepad for a sign of life
    const hint = steering() === 'pad' && isMute() ? T.steer.quiet : keyed(T.menu.hint, 'menu');
    if (this.hint.text !== hint) this.hint.setText(hint);
  }

  /** Highlights a button. */
  private point(index: number, quiet = false): void {
    if (index !== this.at && !quiet) sfx.pickup();
    this.at = index;
    this.buttons.forEach(({ plate, label }, i) => {
      plate.setTexture(i === index ? 'menu-button-on' : 'menu-button');
      label.setColor(i === index ? '#ffe9a3' : '#c2b6ab');
    });
  }

  private choose(item: Item): void {
    if (this.window) return;
    unlockAudio();
    this.point(this.items.indexOf(item), true);
    if (item === 'continue') {
      sfx.choose();
      this.scene.start('game', { saved: this.run! });
      this.scene.launch('hud');
    } else if (item === 'play' && this.run) {
      this.window = new AskWindow(this, T.menu.anew, T.menu.waiting(T.heroNames[this.run.hero.weapon][0]), T.menu.begin, T.menu.stay, (yes) => { if (yes) this.scene.start('heroes'); else this.close(); });
    } else if (item === 'play') this.scene.start('heroes');
    else if (item === 'help') this.window = new HelpWindow(this, () => this.close());
    else if (item === 'volume') this.window = new VolumeWindow(this, 'menu');
    else if (item === 'controls') this.window = new ControlsWindow(this, 'menu');
    else {
      const ids = Object.keys(LANGUAGES) as Language[];
      setLanguage(ids[(ids.indexOf(language) + 1) % ids.length]);
      this.scene.restart({ item });
    }
  }

  private close(): void {
    this.window?.close();
    this.window = null;
  }
}
