import Phaser from 'phaser';
import { imageOf } from '../art/images';
import { playMusic } from '../core/music';
import { sfx, unlockAudio } from '../core/sfx';
import { PLAYER } from '../data/balance';
import { HEROES } from '../data/heroes';
import { SCHOOLS, schoolOf, WEAPON_IDS, type School, type WeaponId } from '../data/weapons';
import { T } from '../i18n';
import { panel, setTrim, slot } from '../ui/frames';
import { fitIcon } from '../ui/icons';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';

const KEY = 'slop-and-sorcery.hero';
const TILE = 156, GAP = 12, GROUP_GAP = 54, TILE_Y = 310;
const CARD = { x: 210, y: 440, w: 1500, h: 520 };
const COLOR: Record<School, string> = { melee: '#e8655a', ranged: '#a6c062', magic: '#c79bf0' };

/** Choice of the hero, and with it of the weapon for the whole run. */
export class HeroScene extends Phaser.Scene {
  private chosen: WeaponId = 'sword';
  private tiles = new Map<WeaponId, Phaser.GameObjects.Image>();
  private card: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('heroes');
  }

  create(): void {
    playMusic('menu');
    this.cameras.main.setBackgroundColor('#0b0812').fadeIn(300, 7, 5, 11);
    this.input.setDefaultCursor(`url(${imageOf('menu-pointer').src}) 2 2, pointer`);
    this.card = null;
    this.tiles.clear();
    this.add.image(VIEW_W / 2, VIEW_H / 2, 'menu-title').setAlpha(0.2);
    this.add.text(VIEW_W / 2, 92, T.heroes.title, { fontFamily: FONT_TITLE, fontSize: '110px', color: '#efe6d2' }).setOrigin(0.5).setShadow(0, 6, '#7a1f2b', 0, true, true);

    const groups = Object.entries(SCHOOLS) as [School, readonly WeaponId[]][];
    let x = (VIEW_W - WEAPON_IDS.length * (TILE + GAP) + GAP - (groups.length - 1) * (GROUP_GAP - GAP)) / 2;
    for (const [school, ids] of groups) {
      const width = ids.length * (TILE + GAP) - GAP;
      this.add.text(x + width / 2, 200, T.schools[school], { fontFamily: FONT, fontSize: '34px', color: COLOR[school] }).setOrigin(0.5);
      for (const id of ids) {
        const cx = x + TILE / 2, tile = slot(this, cx, TILE_Y, TILE, 'stone').setName(`hero-${id}`).setInteractive();
        this.add.image(cx, TILE_Y + 60, `hero-${id}`, 'f0').setOrigin(0.5, 1).setScale(2.8);
        fitIcon(this.add.image(cx + 46, TILE_Y + 44, 'px'), id, 60);
        tile.on('pointerover', () => this.show(id));
        tile.on('pointerdown', () => this.begin(id));
        this.tiles.set(id, tile);
        x += TILE + GAP;
      }
      x += GROUP_GAP - GAP;
    }
    this.add.text(VIEW_W / 2, 1015, T.heroes.hint, { fontFamily: FONT, fontSize: '36px', color: '#e8a93c' }).setOrigin(0.5);

    const kb = this.input.keyboard!;
    const move = (by: number) => this.show(WEAPON_IDS[(WEAPON_IDS.indexOf(this.chosen) + by + WEAPON_IDS.length) % WEAPON_IDS.length]);
    for (const key of ['LEFT', 'A']) kb.on(`keydown-${key}`, () => move(-1));
    for (const key of ['RIGHT', 'D']) kb.on(`keydown-${key}`, () => move(1));
    for (const key of ['ENTER', 'SPACE']) kb.on(`keydown-${key}`, () => this.begin(this.chosen));
    kb.on('keydown-ESC', () => this.scene.start('title'));

    let last: string | null = null;
    // Some browsers block storage for files opened from disk
    try { last = localStorage.getItem(KEY); } catch { /* the first hero is highlighted */ }
    this.show(last !== null && last in HEROES ? last as WeaponId : 'sword');
  }

  private begin(hero: WeaponId): void {
    try { localStorage.setItem(KEY, hero); } catch { /* not remembered */ }
    unlockAudio();
    sfx.choose();
    this.scene.start('game', { hero });
    this.scene.launch('hud');
  }

  private show(id: WeaponId): void {
    if (this.card && id === this.chosen) return;
    this.chosen = id;
    this.tiles.forEach((tile, key) => setTrim(tile, TILE, key === id ? 'gold' : 'stone'));
    this.card?.destroy();
    const card = this.card = this.add.container(0, 0), hero = HEROES[id], { x, y, w, h } = CARD;
    const write = (tx: number, ty: number, text: string, size: number, color: string, wrap = 0) => {
      const t = this.add.text(tx, ty, text, { fontFamily: FONT, fontSize: `${size}px`, color, wordWrap: wrap ? { width: wrap } : undefined });
      card.add(t);
      return t;
    };
    card.add([panel(this, x, y, w, h), slot(this, x + 220, y + h / 2, 340, 'dim')]);
    card.add([this.add.image(x + 205, y + h / 2 + 150, `hero-${id}`, 'f0').setOrigin(0.5, 1).setScale(6.5), fitIcon(this.add.image(x + 330, y + h / 2 + 104, 'px'), id, 100)]);

    const [name, perk] = T.heroNames[id], [weapon, about, strong, weak] = T.weapons[id], left = x + 440, text = w - 490;
    const title = this.add.text(left, y + 34, name, { fontFamily: FONT_TITLE, fontSize: '76px', color: '#efe6d2' });
    card.add(title);
    const count = Math.max(hero.hp, PLAYER.maxHp) / 2;
    for (let i = 0; i < hero.hp / 2; i++) {
      const hx = x + w - 60 - (count - 1 - i) * 48;
      card.add(this.add.image(hx, y + 78, 'heart').setScale(2));
      if (hero.armor && i < hero.armor / 2) card.add(this.add.image(hx, y + 78, 'armorRim').setScale(2));
    }
    let ty = y + 128;
    ty += write(left, ty, `${weapon}  ·  ${T.schools[schoolOf(id)]}`, 42, COLOR[schoolOf(id)]).height + 6;
    ty += write(left, ty, about, 38, '#efe6d2', text).height + 28;
    const labels = ([[T.heroes.strong, strong, '#5fe0c4'], [T.heroes.weak, weak, '#e8655a'], [T.heroes.perk, perk, '#e8a93c']] as const)
      .map(([label, value, color]) => ({ label: write(left, 0, label, 34, color), value }));
    const column = Math.max(...labels.map(({ label }) => label.width)) + 26;
    for (const { label, value } of labels) {
      label.setY(ty);
      ty += write(left + column, ty, value, 34, '#c2b6ab', text - column).height + 14;
    }
  }
}
