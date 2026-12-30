import Phaser from 'phaser';
import { POSE, runFrame } from '../art/poses';
import { imageOf } from '../art/images';
import { playMusic } from '../core/music';
import { setPlace } from '../core/pad';
import { seedText } from '../core/seed';
import { sfx, unlockAudio } from '../core/sfx';
import { HEROES } from '../data/heroes';
import { TRAIT_MAX, TRAITS, traitsOf, type Trait } from '../data/traits';
import { schoolOf, WEAPON_IDS, type School, type WeaponId } from '../data/weapons';
import { T } from '../i18n';
import { AttackShow, strikeTime, WIND_UP } from '../ui/AttackShow';
import { Embers } from '../ui/Embers';
import { fitIcon } from '../ui/icons';
import { follow, keyed } from '../ui/keyText';
import { SeedWindow } from '../ui/SeedWindow';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';

const KEY = 'slop-and-sorcery.hero';
/** The fire of the picture, and the place in front of it where the chosen hero shows off. */
const FIRE = { x: 654, y: 806 };
const STAGE = { x: 654, y: 1046, scale: 5 };
/** Where the feet of each hero stand: melee on the left, ranged behind the fire, magic on the right. */
const CAMP: Record<WeaponId, [x: number, y: number]> = {
  sword: [262, 985], axe: [104, 925], daggers: [222, 812], spear: [330, 700],
  bow: [446, 652], crossbow: [560, 624], chakram: [752, 624],
  staff: [906, 668], tome: [1056, 750], orbs: [1180, 890],
};
/** The banner of each school stands behind its heroes. */
const BANNERS: Record<School, [x: number, y: number]> = { melee: [112, 806], ranged: [506, 606], magic: [986, 690] };
/** The further away, the smaller. */
const sizeAt = (y: number): number => 3.2 + ((y - 625) / 360) * 0.8;
/** The board hangs on the right. Everything on it is placed from its corner; left and right are the edges of the texts, and every part has its own height, so nothing jumps between two heroes. */
const BOARD = { x: 1262, y: 4, w: 640, left: 56, right: 584, ribbon: 146, tray: 258, niche: 352, traits: 554, signs: 736, button: 979 };
/** Side of the niche, of a gem and of the ring around a sign, and the space between two rows of gems. */
const NICHE = 168, GEM = 34, RING = 58, ROW = 38;
const COLOR: Record<School, string> = { melee: '#e8655a', ranged: '#a6c062', magic: '#c79bf0' };
const TRAIT_ICON: Record<Trait, string> = { damage: 'might', pace: 'haste', reach: 'reach', skill: 'skull' };
/** Seconds to walk to the stage and between two attacks there. */
const WALK = 0.42, REST = 0.85;

interface Figure {
  id: WeaponId;
  image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image;
  /** 0 is the place in the camp, 1 is the stage. */
  q: number;
}

/** Choice of the hero, and with it of the weapon for the whole run: the party rests around a fire at the gate. */
export class HeroScene extends Phaser.Scene {
  private chosen: WeaponId = 'sword';
  private pointed: WeaponId | null = null;
  private figures: Figure[] = [];
  private show!: AttackShow;
  private card: Phaser.GameObjects.Container | null = null;
  private fire!: Phaser.GameObjects.Image;
  private glows: Phaser.GameObjects.Image[] = [];
  /** The lantern and the two candles on the board, and the bell under it, which swings when another hero is chosen. */
  private flames: Phaser.GameObjects.Image[] = [];
  private bell!: Phaser.GameObjects.Image;
  private swing = 0;
  private embers!: Embers;
  private fog!: Phaser.GameObjects.TileSprite;
  private tag!: Phaser.GameObjects.Text;
  private marker!: Phaser.GameObjects.Image;
  /** Time since the chosen hero reached the stage or finished an attack, and the number of attacks so far. */
  private beat = 0; private turn = 0; private struck = false;
  private leaving = false;
  /** The dungeon the player asked for; null is a random one. */
  private seed: number | null = null;
  private window: SeedWindow | null = null;
  private seedLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('heroes');
  }

  create(): void {
    playMusic('menu');
    setPlace(() => 'menu');
    this.cameras.main.setBackgroundColor('#0b0812').fadeIn(300, 7, 5, 11);
    this.input.setDefaultCursor(`url(${imageOf('menu-pointer').src}) 2 2, pointer`);
    this.card = null;
    this.pointed = null;
    this.leaving = false;
    this.seed = this.window = null;

    this.add.image(VIEW_W / 2, VIEW_H / 2, 'menu-camp').setDepth(-10);
    const glow = (x: number, y: number, size: number, color: number, depth: number) => this.add.image(x, y, 'glow').setScale(size, size * 0.7).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
    this.glows = [glow(FIRE.x, FIRE.y - 20, 13, 0xb0561c, -9), glow(FIRE.x, FIRE.y - 60, 5, 0xe08a35, FIRE.y + 1), glow(654, 380, 3.4, 0x1f8f86, -9)];
    this.fire = this.add.image(FIRE.x, FIRE.y, 'menu-fire', 'f0').setOrigin(0.5, 1).setDepth(FIRE.y);
    this.embers = new Embers(this, 26, { x: FIRE.x - 60, w: 120, y: FIRE.y - 40, spread: 420, speed: [50, 150], life: [1.6, 4], size: [4, 8] });
    this.embers.root.setDepth(FIRE.y + 2);
    for (const school of Object.keys(BANNERS) as School[]) this.add.image(...BANNERS[school], `menu-banner-${school}`).setOrigin(0.5, 1).setDepth(BANNERS[school][1]).setTint(0xc8bcd0);
    this.fog = this.add.tileSprite(0, VIEW_H, VIEW_W, 300, 'fog').setOrigin(0, 1).setTileScale(6).setTint(0x8c86a8).setAlpha(0, 0, 0.12, 0.12).setDepth(2000);
    this.show = new AttackShow(this, STAGE.x, STAGE.y, 8, STAGE.y + 1);

    this.figures = WEAPON_IDS.map((id) => {
      const [x, y] = CAMP[id], size = sizeAt(y);
      // The place takes the mouse, not the figure, so it stays there when the hero walks away
      const place = this.add.zone(x, y - 21 * size, 30 * size, 44 * size).setName(`hero-${id}`).setInteractive();
      place.on('pointerover', () => { this.pointed = id; });
      place.on('pointerout', () => { if (this.pointed === id) this.pointed = null; });
      place.on('pointerdown', () => { if (id === this.chosen) this.begin(); else this.choose(id); });
      return { id, image: this.add.image(x, y, `hero-${id}`, 'f0').setOrigin(0.5, 1), shadow: this.add.image(x, y, 'shadow').setDepth(-1), q: 0 };
    });
    this.add.zone(STAGE.x, STAGE.y - 110, 170, 230).setInteractive().on('pointerdown', () => this.begin());
    this.tag = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '34px', color: '#ffe9a3', stroke: '#0b0910', strokeThickness: 7 }).setOrigin(0.5, 1).setDepth(3000);
    this.marker = this.add.image(0, 0, 'menu-marker').setOrigin(0.5, 1).setDepth(3000);

    this.add.text(FIRE.x, 74, T.heroes.title, { fontFamily: FONT_TITLE, fontSize: '104px', color: '#efe6d2' }).setOrigin(0.5).setShadow(0, 6, '#7a1f2b', 0, true, true).setDepth(3000);
    const middle = BOARD.x + BOARD.w / 2;
    this.bell = this.add.image(middle, BOARD.y + 1006, 'ui-hero-bell').setOrigin(0.5, 0).setDepth(2999);
    this.add.image(BOARD.x, BOARD.y, 'ui-hero-board').setOrigin(0).setDepth(3000);
    this.flames = [glow(middle, BOARD.y + 144, 2.6, 0xc0742a, 3000), ...[36, 132].map((x) => glow(BOARD.x + BOARD.left + x, BOARD.y + BOARD.niche + 116, 0.9, 0xc0742a, 3002))];

    this.seedLabel = this.add.text(26, 1040, '', { fontFamily: FONT, fontSize: '30px', padding: { x: 14, y: 8 } }).setOrigin(0, 0.5).setShadow(0, 2, '#07050b', 4).setDepth(3000).setName('seed-label').setInteractive();
    this.seedLabel.on('pointerover', () => this.seedLabel.setColor('#ffe9a3'));
    this.seedLabel.on('pointerout', () => this.showSeed());
    this.seedLabel.on('pointerdown', () => this.askSeed());
    this.showSeed();
    follow(this.add.text(1240, 1040, '', { fontFamily: FONT, fontSize: '26px', color: '#a596a0', padding: { y: 8 } }).setOrigin(1, 0.5).setShadow(0, 2, '#07050b', 4).setDepth(3000), () => keyed(T.heroes.hint, 'menu'));

    const kb = this.input.keyboard!;
    const move = (by: number) => this.choose(WEAPON_IDS[(WEAPON_IDS.indexOf(this.chosen) + by + WEAPON_IDS.length) % WEAPON_IDS.length]);
    const acts: Record<string, () => void> = {
      ArrowLeft: () => move(-1), KeyA: () => move(-1), ArrowRight: () => move(1), KeyD: () => move(1),
      Enter: () => this.begin(), NumpadEnter: () => this.begin(), Space: () => this.begin(), KeyS: () => this.askSeed(), Escape: () => this.scene.start('title'),
    };
    // While a seed is being typed, every key belongs to it
    kb.on('keydown', (e: KeyboardEvent) => { if (this.window) this.window.key(e); else if (!e.repeat) acts[e.code]?.(); });

    let last: string | null = null;
    // Some browsers block storage for files opened from disk
    try { last = localStorage.getItem(KEY); } catch { /* the first hero is highlighted */ }
    this.choose(last !== null && last in HEROES ? last as WeaponId : 'sword', true);
  }

  private showSeed(): void {
    this.seedLabel.setText(keyed(this.seed === null ? T.seed.choose : T.seed.chosen(seedText(this.seed)), 'menu')).setColor(this.seed === null ? '#a596a0' : '#e8a93c');
  }

  private askSeed(): void {
    if (this.window || this.leaving) return;
    const close = () => { this.window?.close(); this.window = null; this.showSeed(); };
    this.window = new SeedWindow(this, this.seed, (seed) => { this.seed = seed; sfx.choose(); close(); }, close);
  }

  private begin(): void {
    if (this.leaving) return;
    this.leaving = true;
    try { localStorage.setItem(KEY, this.chosen); } catch { /* not remembered */ }
    unlockAudio();
    sfx.choose();
    this.scene.start('game', { hero: this.chosen, ...(this.seed !== null && { seed: this.seed, chosen: true }) });
    this.scene.launch('hud');
  }

  /** first: the hero is already at the stage when the screen opens. */
  private choose(id: WeaponId, first = false): void {
    if (this.card && id === this.chosen) return;
    this.chosen = id;
    this.beat = this.turn = 0;
    this.struck = false;
    this.show.clear(null);
    if (first) this.figures.find((f) => f.id === id)!.q = 1;
    else {
      sfx.pickup();
      this.swing = 1;
    }
    this.describe(id);
  }

  override update(time: number, delta: number): void {
    const t = time / 1000, dt = Math.min(0.05, delta / 1000);
    const flicker = Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.3;
    this.fire.setFrame(`f${Math.floor(t * 8) % 4}`);
    this.glows.forEach((g, i) => g.setAlpha(i === 2 ? 0.3 + 0.12 * Math.sin(t * 0.9) : 0.34 + 0.05 * flicker));
    this.flames.forEach((g, i) => g.setAlpha(0.3 + 0.05 * Math.sin(t * 7 + i * 2) + 0.03 * Math.sin(t * 19 + i)));
    this.swing = Math.max(0, this.swing - dt * 0.6);
    this.bell.setRotation(Math.sin(t * 9) * 0.32 * this.swing ** 2);
    this.fog.tilePositionX += dt * 5;
    this.embers.update(t, dt);
    this.figures.forEach((f, i) => this.draw(f, i, t, dt));
    this.show.update(t, dt);

    const over = this.pointed !== null && this.pointed !== this.chosen ? this.figures.find((f) => f.id === this.pointed)! : null;
    this.tag.setVisible(over !== null);
    this.marker.setVisible(over !== null);
    if (over) {
      const [x, y] = CAMP[over.id], top = y - 42 * sizeAt(y);
      this.tag.setText(T.heroNames[over.id][0]).setPosition(x, top - 80);
      this.marker.setPosition(x, top - 8 + Math.sin(t * 6) * 4);
    }
  }

  private draw(f: Figure, index: number, t: number, dt: number): void {
    const [hx, hy] = CAMP[f.id], size = sizeAt(hy), goal = f.id === this.chosen ? 1 : 0;
    const before = f.q;
    f.q = Phaser.Math.Clamp(f.q + (goal ? dt : -dt) / WALK, 0, 1);
    // The way to the stage goes around the fire
    const side = hx <= FIRE.x ? -1 : 1, bend = { x: FIRE.x + side * Math.max(330, Math.abs(hx - FIRE.x)), y: Math.max(hy, 860) };
    const at = (from: number, by: number, to: number) => (1 - f.q) ** 2 * from + 2 * f.q * (1 - f.q) * by + f.q ** 2 * to;
    const x = at(hx, bend.x, STAGE.x), y = at(hy, bend.y, STAGE.y), scale = size + (STAGE.scale - size) * f.q;
    const walks = f.q > 0 && f.q < 1, breath = walks ? 0 : Math.sin(t * 2 + index * 1.7) * 0.014;
    // In the camp everybody looks at the fire
    const left = walks ? (f.image.x === x ? f.image.flipX : x < f.image.x) : f.q === 0 && side > 0 && hx !== FIRE.x;
    let pose: number = walks ? runFrame(POSE.stand, t * 22) : POSE.stand;
    if (f.q === 1) {
      if (before < 1 || this.beat === 0) this.show.clear(f.id);
      pose = this.act(f.id, dt);
    }
    f.image.setPosition(x, y).setDepth(y).setScale(scale, scale * (1 + breath)).setFlipX(left).setFrame(`f${pose}`);
    f.image.setTint(goal || walks || this.pointed === f.id ? 0xffffff : 0xa59ab8);
    f.shadow.setPosition(x, y - 3).setScale(scale * 1.9);
  }

  /** The chosen hero attacks again and again. Returns the pose. */
  private act(id: WeaponId, dt: number): number {
    this.beat += dt;
    const t = this.beat - REST;
    if (t < 0) return POSE.stand;
    if (t < WIND_UP) return POSE.windup;
    if (!this.struck) {
      this.struck = true;
      this.show.strike(id, this.turn++);
    }
    if (t < WIND_UP + strikeTime(id)) return POSE.attack;
    this.beat = 0.001;
    this.struck = false;
    return POSE.stand;
  }

  /** Fills the board with everything about the hero. */
  private describe(id: WeaponId): void {
    this.card?.destroy();
    const card = this.card = this.add.container(BOARD.x, BOARD.y).setDepth(3001), { left, right } = BOARD, middle = BOARD.w / 2;
    const hero = HEROES[id], school = schoolOf(id), [name, perk] = T.heroNames[id], [weapon, about, strong, weak] = T.weapons[id];
    const picture = (x: number, y: number, key: string) => {
      const image = this.add.image(x, y, key);
      card.add(image);
      return image;
    };
    const write = (x: number, y: number, text: string, size: number, color: string, wrap = 0) => {
      const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, wordWrap: wrap ? { width: wrap } : undefined }).setShadow(0, 2, '#07050b', 0);
      card.add(t);
      return t;
    };

    picture(middle, BOARD.ribbon, `ui-hero-ribbon-${school}`).setOrigin(0.5, 0);
    const title = this.add.text(middle, BOARD.ribbon + 57, name, { fontFamily: FONT_TITLE, fontSize: '68px', color: '#f4ead6' }).setOrigin(0.5).setShadow(0, 4, '#160a10', 0);
    title.setScale(Math.min(1, 350 / title.width));
    card.add(title);

    picture(middle, BOARD.tray, 'ui-hero-tray').setOrigin(0.5, 0);
    const hearts = hero.hp / 2;
    for (let i = 0; i < hearts; i++) picture(middle + (i - (hearts - 1) / 2) * 46, BOARD.tray + 24, `ui-heart-2-${Math.max(0, Math.min(2, (hero.armor ?? 0) - i * 2))}`);

    picture(left, BOARD.niche, 'ui-hero-niche').setOrigin(0);
    fitIcon(picture(left + NICHE / 2, BOARD.niche + NICHE / 2 - 4, 'px'), id, 92);
    // The name of the weapon and its description stand together in the middle of the height of the niche
    const beside = left + NICHE + 18, room = right - beside;
    const head = write(beside, 0, weapon, 42, COLOR[school]), kind = write(beside + head.width + 14, 0, T.schools[school], 27, '#a596a0'), tale = write(beside, 0, about, 28, '#efe6d2', room);
    const top = BOARD.niche + (NICHE - head.height - tale.height) / 2;
    head.setY(top);
    kind.setY(top + head.height - kind.height - 4);
    tale.setY(top + head.height);

    for (const y of [BOARD.traits - 16, BOARD.signs - 16]) picture(middle, y, 'ui-hero-thorns');
    const traits = traitsOf(id);
    TRAITS.forEach((trait, row) => {
      const y = BOARD.traits + ROW * (row + 0.5);
      fitIcon(picture(left + 18, y, 'px'), TRAIT_ICON[trait], 34);
      write(left + 48, y, T.heroes.traits[trait], 31, '#d8ccbe').setOrigin(0, 0.5);
      for (let i = 0; i < TRAIT_MAX; i++) picture(right - (TRAIT_MAX - i - 0.5) * GEM, y, `ui-hero-gem-${i < traits[trait] ? trait : 'off'}`);
    });

    const signs = ([['strong', strong, '#5fe0c4'], ['weak', weak, '#e8655a'], ['perk', perk, '#e8a93c']] as const).map(([sign, value, color]) => {
      // The label is the beginning of the sentence, in its own colour
      const label = T.heroes[sign], x = left + RING + 14, text = write(x, 0, `${label} ${value}`, 28, '#d8ccbe', right - left - RING - 14), lines = text.getWrappedText();
      const start = write(x, 0, label, 28, color), first = write(x + start.width, 0, lines[0].slice(label.length), 28, '#d8ccbe');
      return { sign, text, start, first, lines, high: Math.max(RING, text.height) };
    });
    const gap = (BOARD.button - 50 - BOARD.signs - signs.reduce((sum, s) => sum + s.high, 0)) / 3;
    let y = BOARD.signs + gap / 2;
    for (const { sign, text, start, first, lines, high } of signs) {
      picture(left + RING / 2, y + high / 2, 'ui-hero-ring');
      picture(left + RING / 2, y + high / 2, `ui-hero-${sign}`);
      const from = y + (high - text.height) / 2;
      start.setY(from);
      first.setY(from);
      text.setY(from).setText(['', ...lines.slice(1)].join('\n'));
      y += high + gap;
    }

    const plate = picture(middle, BOARD.button, 'menu-button-on').setScale(0.78).setName('hero-go').setInteractive();
    plate.on('pointerdown', () => this.begin());
    write(middle, BOARD.button - 2, T.heroes.go, 46, '#ffe9a3').setOrigin(0.5);
  }
}
