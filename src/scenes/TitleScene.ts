import Phaser from 'phaser';
import { imageOf } from '../art/images';
import { createTextures } from '../art/textures';
import { playMusic } from '../core/music';
import { sfx, unlockAudio } from '../core/sfx';
import { LANGUAGES, language, setLanguage, T, type Language } from '../i18n';
import { HelpWindow } from '../ui/HelpWindow';
import { VolumeWindow } from '../ui/VolumeWindow';
import { FONT, VIEW_H, VIEW_W } from '../view';

const ITEMS = ['play', 'help', 'volume', 'language'] as const;
type Item = (typeof ITEMS)[number];

/** The menu stands on the left, where the picture is calm and dark. */
const MENU = { x: 500, y: 590, step: 118 };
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
const EMBERS = 46;
/** From package.json, filled in by Vite. */
declare const __VERSION__: string;

interface Ember { image: Phaser.GameObjects.Image; x: number; y: number; v: number; phase: number; life: number }

export class TitleScene extends Phaser.Scene {
  private stage!: Phaser.GameObjects.Container;
  private glows: Phaser.GameObjects.Image[] = [];
  private embers: Ember[] = [];
  private fog: Phaser.GameObjects.TileSprite[] = [];
  private buttons: { plate: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }[] = [];
  private window: VolumeWindow | HelpWindow | null = null;
  private at = 0;

  constructor() {
    super('title');
  }

  create(): void {
    playMusic('menu');
    if (!this.textures.exists('fog')) createTextures(this);
    this.window = null;
    this.cameras.main.setBackgroundColor('#0b0812').fadeIn(700, 7, 5, 11);
    this.input.setDefaultCursor(`url(${imageOf('menu-pointer').src}) 2 2, pointer`);
    this.paint();

    const logo = this.add.image(MENU.x, 254, `menu-logo-${language}`);
    this.tweens.add({ targets: logo, y: 262, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(MENU.x, 508, T.credit, { fontFamily: FONT, fontSize: '30px', color: '#5fe0c4' }).setOrigin(0.5).setShadow(0, 2, '#07050b', 4);
    this.add.text(MENU.x, 1044, T.menu.hint, { fontFamily: FONT, fontSize: '28px', color: '#a596a0' }).setOrigin(0.5).setShadow(0, 2, '#07050b', 4);

    this.add.text(VIEW_W - 24, 1044, `v${__VERSION__}`, { fontFamily: FONT, fontSize: '28px', color: '#a596a0' }).setOrigin(1, 0.5).setShadow(0, 2, '#07050b', 4);

    this.buttons = ITEMS.map((item, i) => {
      const y = MENU.y + i * MENU.step;
      const plate = this.add.image(MENU.x, y, 'menu-button').setName(`menu-${item}`).setInteractive();
      plate.on('pointerover', () => this.point(i));
      plate.on('pointerdown', () => this.choose(item));
      return { plate, label: this.add.text(MENU.x, y - 2, T.menu[item], { fontFamily: FONT, fontSize: '50px', color: '#c2b6ab' }).setOrigin(0.5).setShadow(0, 3, '#07050b', 0) };
    });
    this.point(this.at, true);

    const kb = this.input.keyboard!;
    const move = (by: number) => () => { if (!this.window) this.point((this.at + by + ITEMS.length) % ITEMS.length); };
    for (const key of ['UP', 'W']) kb.on(`keydown-${key}`, move(-1));
    for (const key of ['DOWN', 'S']) kb.on(`keydown-${key}`, move(1));
    for (const key of ['ENTER', 'SPACE']) kb.on(`keydown-${key}`, () => { if (!this.window) this.choose(ITEMS[this.at]); });
    kb.on('keydown-L', () => { if (!this.window) this.choose('language'); });
    kb.on('keydown-V', () => { if (this.window) this.close(); else this.choose('volume'); });
    kb.on('keydown-ESC', () => this.close());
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
    this.embers = Array.from({ length: EMBERS }, () => {
      const ember: Ember = { image: this.add.image(0, 0, 'px').setTint(0xf0803a).setBlendMode(Phaser.BlendModes.ADD), x: 0, y: 0, v: 0, phase: 0, life: 0 };
      this.kindle(ember, Math.random());
      return ember;
    });
    this.stage = this.add.container(VIEW_W / 2, VIEW_H / 2, [this.add.image(0, 0, 'menu-title'), ...eyes, ...this.glows, ...this.embers.map((e) => e.image)]).setScale(ZOOM_IN);
    this.fog = [0.16, 0.1].map((alpha, i) => this.add.tileSprite(0, VIEW_H, VIEW_W, 380 - i * 120, 'fog').setOrigin(0, 1).setTileScale(5 + i * 3).setTint(0x8c86a8).setAlpha(0, 0, alpha, alpha));
  }

  private kindle(e: Ember, age = 0): void {
    e.x = 820 + Math.random() * 1100;
    e.y = VIEW_H + 20 - age * 900;
    e.v = 26 + Math.random() * 60;
    e.phase = Math.random() * 6.28;
    e.life = 5 + Math.random() * 9;
    e.image.setScale(2 + Math.floor(Math.random() * 4));
  }

  override update(time: number, delta: number): void {
    const t = time / 1000, dt = Math.min(0.05, delta / 1000), { x, y } = this.input.activePointer;
    this.stage.x += (VIEW_W / 2 - (x / VIEW_W - 0.5) * LEAN * 2 - this.stage.x) * Math.min(1, dt * 3);
    this.stage.y += (VIEW_H / 2 - (y / VIEW_H - 0.5) * LEAN - this.stage.y) * Math.min(1, dt * 3);
    this.glows.forEach((l, i) => { const { alpha, wave } = LIGHTS[i]; l.setAlpha(alpha + wave * (Math.sin(t * (3 + i) + i * 2) * 0.5 + Math.sin(t * (11 + i * 3)) * 0.3)); });
    this.fog.forEach((f, i) => { f.tilePositionX += dt * (3 + i * 4) * (i ? -1 : 1); });
    for (const e of this.embers) {
      e.life -= dt;
      e.y -= e.v * dt;
      e.x += Math.sin(t * 1.4 + e.phase) * 14 * dt;
      if (e.life <= 0 || e.y < 0) this.kindle(e);
      e.image.setPosition(e.x - VIEW_W / 2, e.y - VIEW_H / 2).setAlpha(Math.min(1, e.life) * (0.45 + 0.4 * Math.sin(t * 5 + e.phase)));
    }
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
    this.point(ITEMS.indexOf(item), true);
    if (item === 'play') this.scene.start('heroes');
    else if (item === 'help') this.window = new HelpWindow(this, () => this.close());
    else if (item === 'volume') this.window = new VolumeWindow(this);
    else {
      const ids = Object.keys(LANGUAGES) as Language[];
      setLanguage(ids[(ids.indexOf(language) + 1) % ids.length]);
      this.scene.restart();
    }
  }

  private close(): void {
    this.window?.close();
    this.window = null;
  }
}
