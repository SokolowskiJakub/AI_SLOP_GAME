import type Phaser from 'phaser';
import { steering } from '../core/controls';
import { damageRange, dec, heroStats, judge, showStat } from '../data/stats';
import { ART, type ArtifactId } from '../data/artifacts';
import { sealOf } from '../data/curses';
import { SPELL_SLOTS } from '../data/spells';
import { HEROES } from '../data/heroes';
import { seedText } from '../core/seed';
import { VERSION } from '../core/version';
import { artifactText, T } from '../i18n';
import { isForm, isUpgrade, UPGRADES, type Card, type UpgradeId } from '../data/upgrades';
import type { FormId } from '../data/transformations';
import { schoolOf, type WeaponId } from '../data/weapons';
import type { Player } from '../game/Player';
import type { GameScene } from '../scenes/GameScene';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel, setTrim, slot } from './frames';
import { fitIcon } from './icons';
import { follow, keyed } from './keyText';
import { LARGE, MapView, MEDIUM } from './MapView';
import { BETTER, WORSE } from './StatsView';
import type { MapMark } from '../world/map';

const WHITE = '#efe6d2', GOLD = '#e8a93c', SOFT = '#c2b6ab', DIM = '#a596a0', FAINT = '#7d6c84';

type Root = Phaser.GameObjects.Container;

function write(scene: Phaser.Scene, root: Root, x: number, y: number, text: string, size: number, color: string, extra: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
  root.add(t);
  return t;
}

/** Dimmed background and a title. */
function backdrop(scene: Phaser.Scene, title: string, color: string, y: number, size: number, dim = 0.86): Root {
  const root = scene.add.container(0, 0);
  root.add(scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b, dim).setOrigin(0));
  root.add(scene.add.text(VIEW_W / 2, y, title, { fontFamily: FONT_TITLE, fontSize: `${size}px`, color }).setOrigin(0.5).setShadow(0, 6, '#07050b', 0, true, true));
  return root;
}

/** A frame with a heading. */
function section(scene: Phaser.Scene, root: Root, x: number, y: number, w: number, h: number, title: string): void {
  root.add(panel(scene, x, y, w, h));
  write(scene, root, x + w / 2, y + 40, title, 38, GOLD).setOrigin(0.5);
  root.add(scene.add.rectangle(x + w / 2, y + 66, w - 80, 2, 0x4b5a6b));
}

interface ListItem { icon: string; name: string; about: string; color?: string }

function list(scene: Phaser.Scene, root: Root, x: number, y: number, width: number, items: ListItem[], row: number): void {
  const big = row >= 84, box = big ? 76 : 48;
  items.forEach(({ icon, name, about, color = WHITE }, i) => {
    const cy = y + i * row + row / 2;
    root.add([slot(scene, x + box / 2, cy, box, 'stone'), fitIcon(scene.add.image(x + box / 2, cy, 'px'), icon, box - 10)]);
    const title = write(scene, root, x + box + 18, 0, name, big ? 30 : 25, color);
    const desc = write(scene, root, x + box + 18, 0, about, big ? 22 : 19, DIM, { wordWrap: { width: width - box - 18 }, lineSpacing: -2 });
    const gap = big ? 0 : -3, top = cy - (title.height + gap + desc.height) / 2;
    title.setY(top);
    desc.setY(top + title.height + gap);
  });
}

/** What a weapon transformation gives and what it costs. */
function formText(id: FormId, { weapon, forms }: Player): { name: string; gain: string; price: string } {
  const [name, gain, price] = T.forms[id];
  return { name, gain: typeof gain === 'string' ? gain : gain(weapon, forms), price };
}

/** Name and description of a regular upgrade. Some of them give a different amount each time, and those for spells also help the weapons of magic heroes. */
function upgradeText(id: UpgradeId, have: number, weapon: WeaponId): [string, string] {
  const [name, about] = T.upgrades[id];
  return [name, typeof about === 'string' ? about : about(have, schoolOf(weapon) === 'magic')];
}

/** Pause window: statistics, upgrades, weapons, map and artifacts, with the controls at the bottom. */
export function pauseWindow(scene: Phaser.Scene, g: GameScene): Root {
  const root = backdrop(scene, T.paused, WHITE, 66, 100, 0.9), p = g.player, top = 130;
  write(scene, root, 1880, 78, T.floorName(g.floor), 40, SOFT).setOrigin(1, 0.5);
  write(scene, root, 40, 78, T.heroNames[p.weapon][0], 40, SOFT).setOrigin(0, 0.5);

  const ROW = 30, tall = 506;
  section(scene, root, 40, top, 600, tall, T.statsTitle);
  const L = T.heroStats, base = HEROES[p.weapon];
  // Values better than at the start of the run are green, worse ones red.
  const lines: [string, string, string, number][] = [
    ['heart', L.hearts, `${dec(p.hp / 2)} / ${dec(p.maxHp / 2)}`, p.maxHp - base.hp],
    ['armor', L.armor, dec(p.armor / 2), Math.max(0, p.armor - (base.armor ?? 0))],
    ...heroStats(p).map((s): [string, string, string, number] => [s.icon, L[s.id], s.id === 'damage' ? damageRange(p) : showStat(s), judge(s, s.now - s.start)]),
  ];
  // A table: every other row is lighter, and lines keep a value next to its name
  const grid = scene.add.graphics().lineStyle(2, 0x3a3348, 1);
  root.add(grid);
  lines.forEach((_, i) => {
    const y = top + 72 + i * ROW;
    if (i % 2 === 0) grid.fillStyle(0x2a2436, 0.75).fillRect(58, y, 564, ROW);
    grid.lineBetween(58, y + ROW, 622, y + ROW);
  });
  for (const x of [104, 456]) grid.lineBetween(x, top + 72, x, top + 72 + lines.length * ROW);
  lines.forEach(([icon, label, value, verdict], i) => {
    const y = top + 72 + (i + 0.5) * ROW, image = fitIcon(scene.add.image(81, y, 'px'), icon, 26);
    root.add(image.setScale(Math.min(1, 32 / image.height, 34 / image.width)));
    write(scene, root, 116, y, label, 26, SOFT).setOrigin(0, 0.5);
    write(scene, root, 612, y, value, 26, verdict > 0 ? BETTER : verdict < 0 ? WORSE : WHITE).setOrigin(1, 0.5);
  });

  const below = top + tall + 14;
  section(scene, root, 40, below, 600, 760 - tall - 14, T.upgradesTitle);
  const taken = [...p.upgrades], row = Math.min(36, 134 / Math.max(1, Math.ceil(taken.length / 2) - 1)), size = Math.min(26, Math.round(row * 0.85));
  if (!taken.length) write(scene, root, 340, below + 146, T.noUpgrades, 28, FAINT).setOrigin(0.5);
  taken.forEach(([id, count], i) => {
    const x = 68 + (i % 2) * 280, y = below + 88 + Math.floor(i / 2) * row;
    root.add(fitIcon(scene.add.image(x + 18, y, 'px'), UPGRADES[id].icon, 34).setScale(Math.min(1, (row - 2) / 32)));
    write(scene, root, x + 44, y, T.upgrades[id][0], size, UPGRADES[id].boss ? '#e8655a' : WHITE).setOrigin(0, 0.5);
    if (!UPGRADES[id].boss) write(scene, root, x + 264, y, `x${count}`, size, GOLD).setOrigin(1, 0.5);
  });

  section(scene, root, 660, top, 600, 456, T.gearTitle);
  const gear = [
    { icon: p.weapon, name: T.weapons[p.weapon][0], about: T.weapons[p.weapon][1] },
    ...[...p.forms].map((id) => { const { name, gain, price } = formText(id, p); return { icon: id, name, about: price ? `${gain}. ${price}` : gain }; }),
    ...p.spells.filter((id) => id !== null).map((id) => ({ icon: id, name: T.spells[id][0], about: T.spells[id][1] })),
  ];
  list(scene, root, 690, top + 74, 540, gear, Math.min(122, 372 / gear.length));

  section(scene, root, 660, top + 470, 600, 290, T.mapTitle);
  const map = new MapView(scene, 960, top + 650, MEDIUM);
  map.update(g.dungeon.rooms, g.room, p.has('map'), p.cursed('context'), p.weapon === 'tome');
  root.add(map.root);

  section(scene, root, 1280, top, 600, 760, T.artifactsTitle);
  const owned: ListItem[] = [
    ...[...p.curses].map((id) => ({ icon: sealOf(id), name: `${T.curses[id][0]} (${T.curse})`, about: T.curses[id][1], color: WORSE })),
    ...[...p.artifacts].map((id) => ({ icon: id, name: T.artifacts[id][0], about: artifactText(id, p.weapon)[1] })),
  ];
  if (owned.length) list(scene, root, 1310, top + 74, 540, owned, Math.min(92, 672 / owned.length));
  else write(scene, root, 1580, top + 390, T.noArtifacts, 28, FAINT).setOrigin(0.5);

  const thirdSpell: [string, string][] = p.spells.length > SPELL_SLOTS ? [['{spell3}', T.thirdSpell]] : [];
  [...T.controls[steering()], ...thirdSpell].forEach(([key, what], i) => {
    const x = 60 + (i % 6) * 308, y = 908 + Math.floor(i / 6) * 48;
    const name = write(scene, root, x, y, keyed(key), 25, WHITE);
    write(scene, root, x + name.width + 12, y, what, 25, DIM);
  });
  follow(write(scene, root, 760, 1040, '', 34, GOLD).setOrigin(0.5), () => keyed(T.pausedHint, 'pause'));
  write(scene, root, 40, 1040, `${T.seed.of(seedText(g.seed))}  ·  ${VERSION}`, 28, DIM).setOrigin(0, 0.5);
  return root;
}

/** Large map with a legend, visible while the key is held. */
export class MapWindow {
  private root: Root;
  private map: MapView;

  constructor(scene: Phaser.Scene) {
    const w = 1400, h = 800, x = (VIEW_W - w) / 2, y = 180;
    this.root = scene.add.container(0, 0).setVisible(false);
    this.root.add(panel(scene, x, y, w, h).setAlpha(0.96));
    this.root.add(scene.add.text(VIEW_W / 2, y + 60, T.mapTitle, { fontFamily: FONT_TITLE, fontSize: '72px', color: WHITE }).setOrigin(0.5));
    this.map = new MapView(scene, VIEW_W / 2, y + 390, LARGE);
    this.root.add(this.map.root);
    const legend = Object.entries(T.legend) as [MapMark, string][];
    const half = Math.ceil(legend.length / 2);
    [legend.slice(0, half), legend.slice(half)].forEach((marks, i) => {
      let lx = 0;
      const row = scene.add.container(0, y + h - 84 + i * 40).setName('legend');
      for (const [mark, text] of marks) {
        row.add(scene.add.image(lx + 14, 0, `map-${mark}`).setScale(3));
        const label = write(scene, row, lx + 36, 0, text, 24, SOFT).setOrigin(0, 0.5);
        lx += 36 + label.width + 34;
      }
      // Every new kind of room makes it longer, and it must not stick out of the window
      const size = Math.min(1, (w - 60) / (lx - 34));
      row.setScale(size).setX((VIEW_W - (lx - 34) * size) / 2);
      this.root.add(row);
    });
  }

  show(on: boolean, g: GameScene): void {
    this.root.setVisible(on);
    if (on) this.map.update(g.dungeon.rooms, g.room, g.player.has('map'), g.player.cursed('context'), g.player.weapon === 'tome');
  }
}

/** Upgrade cards after a level-up, boss boons, what the forgotten forge can do or what the hero can sell or melt. other: draws the cards anew; leave: goes away with nothing. point: lights up a card for those who play without a mouse. */
export function choiceWindow(scene: Phaser.Scene, g: GameScene, choose: (i: number) => void, other: () => void, leave: () => void, pointed: (i: number) => void): { root: Root; point: (i: number) => void } {
  const { choiceKind: kind, player: hero } = g, options: Card[] = g.choice!;
  const boss = kind === 'boss', own = kind === 'pawn' || kind === 'melt', [title, hint] = { level: [T.levelUp, T.levelUpHint], boss: [T.boon, T.boonHint], forge: [T.forge, T.forgeHint], pawn: [T.shop.pawnTitle, T.shop.pawnHint(ART.pawnPrice)], melt: [T.vat.title, T.vat.about] }[kind];
  const root = backdrop(scene, title, boss ? '#e8655a' : GOLD, 250, kind === 'level' ? 170 : 140);
  follow(write(scene, root, VIEW_W / 2, 380, '', 34, DIM).setOrigin(0.5), () => keyed(hint, 'cards'));
  const below = (x: number, text: string, act: () => void) => follow(write(scene, root, x, 990, '', 36, '#5fe0c4').setOrigin(0.5), () => keyed(text, 'cards')).setInteractive({ useHandCursor: true }).on('pointerdown', act);
  if (own) {
    const aside = g.canRedraw ? 330 : 0;
    if (aside) below(VIEW_W / 2 - aside, T.shop.more, other);
    below(VIEW_W / 2 + aside, T.shop.keep, leave);
  }
  // What the Second Chance and the Second Signature allow
  else if (g.canRedraw) below(VIEW_W / 2, T.redraw, other);
  else if (hero.has('signature') && kind === 'level' && g.picks === 1) write(scene, root, VIEW_W / 2, 990, T.another, 36, '#5fe0c4').setOrigin(0.5);
  const many = options.length > 3, w = many ? 410 : 440, h = 480, gap = many ? 30 : 50, x0 = VIEW_W / 2 - ((options.length - 1) * (w + gap)) / 2;
  const lights = options.map((id, i) => {
    const x = x0 + i * (w + gap), top = 450, left = x - w / 2;
    const form = isForm(id) ? formText(id, hero) : null;
    const card = panel(scene, left, top, w, h, form ? 'violet' : boss ? 'blood' : 'stone', form ? '#1a1228' : boss ? '#1f1218' : '#1a1523'), lit = panel(scene, left, top, w, h, 'gold', '#2a2234').setVisible(false);
    const box = slot(scene, x, top + 140, 160, 'stone');
    const hit = scene.add.zone(x, top + h / 2, w, h).setInteractive({ useHandCursor: true });
    const light = (on: boolean) => { lit.setVisible(on); setTrim(box, 160, on ? 'gold' : 'stone'); };
    hit.on('pointerover', () => pointed(i));
    hit.on('pointerout', () => pointed(-1));
    hit.on('pointerdown', () => choose(i));
    const { icon, max } = isUpgrade(id) ? UPGRADES[id] : { icon: id, max: 1 }, have = isUpgrade(id) ? hero.upgrades.get(id) ?? 0 : 0;
    const [name, about] = form ? [form.name, form.gain] : isUpgrade(id) ? upgradeText(id, have, hero.weapon) : artifactText(id as ArtifactId, hero.weapon);
    root.add([card, lit, box, fitIcon(scene.add.image(x, top + 140, 'px'), icon, 136), hit]);
    write(scene, root, left + 34, top + 22, String(i + 1), 36, GOLD);
    if (form) root.add(fitIcon(scene.add.image(left + w - 54, top + 50, 'px'), 'forged', 40));
    if (!isUpgrade(id)) write(scene, root, left + w - (form ? 88 : 34), top + 26, form ? T.form : T.artifact, 28, form ? '#c79bf0' : '#5fe0c4').setOrigin(1, 0);
    write(scene, root, x, top + 262, name, 44, WHITE).setOrigin(0.5);
    const text = { align: 'center', wordWrap: { width: w - 70 } }, gain = write(scene, root, x, top + 296, about, 29, form ? BETTER : SOFT, text).setOrigin(0.5, 0);
    if (form) write(scene, root, x, gain.y + gain.height + 8, form.price, 29, WORSE, text).setOrigin(0.5, 0);
    // Dots show how many times the upgrade was taken and how many times it still can be
    if (!boss && !form && !own) for (let n = 0; n < max; n++) root.add(scene.add.rectangle(x + (n - (max - 1) / 2) * 26, top + h - 42, 16, 16, n < have ? 0xe8a93c : 0x07050b).setStrokeStyle(2, n < have ? 0xffe9a3 : 0x574a64));
    return light;
  });
  return { root, point: (at) => lights.forEach((light, i) => light(i === at)) };
}
