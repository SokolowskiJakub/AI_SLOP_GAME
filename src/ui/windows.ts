import type Phaser from 'phaser';
import { damageRange, dec, heroStats, judge, showStat } from '../data/stats';
import type { ArtifactId } from '../data/artifacts';
import { HEROES } from '../data/heroes';
import type { Player } from '../game/Player';
import { T } from '../i18n';
import { isForm, isUpgrade, UPGRADES, type Card, type UpgradeId } from '../data/upgrades';
import type { FormId } from '../data/transformations';
import type { WeaponId } from '../data/weapons';
import type { ChoiceKind, GameScene } from '../scenes/GameScene';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { panel, setTrim, slot } from './frames';
import { fitIcon } from './icons';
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

interface ListItem { icon: string; name: string; about: string }

function list(scene: Phaser.Scene, root: Root, x: number, y: number, width: number, items: ListItem[], row: number): void {
  const big = row >= 84, box = big ? 76 : 48;
  items.forEach(({ icon, name, about }, i) => {
    const cy = y + i * row + row / 2;
    root.add([slot(scene, x + box / 2, cy, box, 'stone'), fitIcon(scene.add.image(x + box / 2, cy, 'px'), icon, box - 10)]);
    const title = write(scene, root, x + box + 18, 0, name, big ? 30 : 25, WHITE);
    const desc = write(scene, root, x + box + 18, 0, about, big ? 22 : 19, DIM, { wordWrap: { width: width - box - 18 }, lineSpacing: -2 });
    const gap = big ? 0 : -3, top = cy - (title.height + gap + desc.height) / 2;
    title.setY(top);
    desc.setY(top + title.height + gap);
  });
}

/** What a weapon transformation gives and what it costs. */
function formText(id: FormId, weapon: WeaponId): { name: string; gain: string; price: string } {
  const [name, gain, price] = T.forms[id];
  return { name, gain: typeof gain === 'string' ? gain : gain(weapon), price };
}

/** Name and description of a regular upgrade. Some of them give a different amount each time. */
function upgradeText(id: UpgradeId, have: number): [string, string] {
  const [name, about] = T.upgrades[id];
  return [name, typeof about === 'string' ? about : about(have)];
}

/** Pause window: statistics, upgrades, weapons, map and artifacts, with the controls at the bottom. */
export function pauseWindow(scene: Phaser.Scene, g: GameScene): Root {
  const root = backdrop(scene, T.paused, WHITE, 66, 100, 0.9), p = g.player, top = 130;
  write(scene, root, 1880, 78, T.floorName(g.floor), 40, SOFT).setOrigin(1, 0.5);
  write(scene, root, 40, 78, T.heroNames[p.weapon][0], 40, SOFT).setOrigin(0, 0.5);

  section(scene, root, 40, top, 600, 416, T.statsTitle);
  const L = T.heroStats, base = HEROES[p.weapon];
  // Values better than at the start of the run are green, worse ones red.
  const lines: [string, string, string, number][] = [
    ['heart', L.hearts, `${dec(p.hp / 2)} / ${dec(p.maxHp / 2)}`, p.maxHp - base.hp],
    ['armor', L.armor, dec(p.armor / 2), Math.max(0, p.armor - (base.armor ?? 0))],
    ...heroStats(p).map((s): [string, string, string, number] => [s.icon, L[s.id], s.id === 'damage' ? damageRange(p) : showStat(s), judge(s, s.now - s.start)]),
  ];
  lines.forEach(([icon, label, value, verdict], i) => {
    const y = top + 86 + i * 28;
    root.add(fitIcon(scene.add.image(84, y, 'px'), icon, 26));
    write(scene, root, 112, y, label, 27, SOFT).setOrigin(0, 0.5);
    write(scene, root, 604, y, value, 27, verdict > 0 ? BETTER : verdict < 0 ? WORSE : WHITE).setOrigin(1, 0.5);
  });

  section(scene, root, 40, top + 430, 600, 330, T.upgradesTitle);
  const taken = [...p.upgrades], row = Math.min(39, 230 / Math.ceil(taken.length / 2));
  if (!taken.length) write(scene, root, 340, top + 620, T.noUpgrades, 28, FAINT).setOrigin(0.5);
  taken.forEach(([id, count], i) => {
    const x = 68 + (i % 2) * 280, y = top + 528 + Math.floor(i / 2) * row;
    root.add(fitIcon(scene.add.image(x + 18, y, 'px'), UPGRADES[id].icon, 34));
    write(scene, root, x + 44, y, T.upgrades[id][0], 26, UPGRADES[id].boss ? '#e8655a' : WHITE).setOrigin(0, 0.5);
    if (!UPGRADES[id].boss) write(scene, root, x + 264, y, `x${count}`, 26, GOLD).setOrigin(1, 0.5);
  });

  section(scene, root, 660, top, 600, 456, T.gearTitle);
  const gear = [
    { icon: p.weapon, name: T.weapons[p.weapon][0], about: T.weapons[p.weapon][1] },
    ...[...p.forms].map((id) => { const { name, gain, price } = formText(id, p.weapon); return { icon: id, name, about: `${gain}. ${price}` }; }),
    ...p.spells.filter((id) => id !== null).map((id) => ({ icon: id, name: T.spells[id][0], about: T.spells[id][1] })),
  ];
  list(scene, root, 690, top + 74, 540, gear, Math.min(122, 372 / gear.length));

  section(scene, root, 660, top + 470, 600, 290, T.mapTitle);
  const map = new MapView(scene, 960, top + 650, MEDIUM);
  map.update(g.dungeon.rooms, g.room, p.has('map'));
  root.add(map.root);

  section(scene, root, 1280, top, 600, 760, T.artifactsTitle);
  const owned = [...p.artifacts].map((id) => ({ icon: id, name: T.artifacts[id][0], about: T.artifacts[id][1] }));
  if (owned.length) list(scene, root, 1310, top + 74, 540, owned, Math.min(92, 672 / owned.length));
  else write(scene, root, 1580, top + 390, T.noArtifacts, 28, FAINT).setOrigin(0.5);

  T.controls.forEach(([key, what], i) => {
    const x = 60 + (i % 6) * 308, y = 908 + Math.floor(i / 6) * 48;
    const name = write(scene, root, x, y, key, 25, WHITE);
    write(scene, root, x + name.width + 12, y, what, 25, DIM);
  });
  write(scene, root, VIEW_W / 2, 1040, T.pausedHint, 34, GOLD).setOrigin(0.5);
  return root;
}

/** Large map with a legend, visible while the key is held. */
export class MapWindow {
  private root: Root;
  private map: MapView;

  constructor(scene: Phaser.Scene) {
    const w = 1260, h = 800, x = (VIEW_W - w) / 2, y = 180;
    this.root = scene.add.container(0, 0).setVisible(false);
    this.root.add(panel(scene, x, y, w, h).setAlpha(0.96));
    this.root.add(scene.add.text(VIEW_W / 2, y + 60, T.mapTitle, { fontFamily: FONT_TITLE, fontSize: '72px', color: WHITE }).setOrigin(0.5));
    this.map = new MapView(scene, VIEW_W / 2, y + 390, LARGE);
    this.root.add(this.map.root);
    const legend = Object.entries(T.legend) as [MapMark, string][];
    const half = Math.ceil(legend.length / 2);
    [legend.slice(0, half), legend.slice(half)].forEach((marks, i) => {
      let lx = 0;
      const row = scene.add.container(0, y + h - 84 + i * 40);
      for (const [mark, text] of marks) {
        row.add(scene.add.image(lx + 14, 0, `map-${mark}`).setScale(3));
        const label = write(scene, row, lx + 36, 0, text, 24, SOFT).setOrigin(0, 0.5);
        lx += 36 + label.width + 34;
      }
      row.setX((VIEW_W - lx + 34) / 2);
      this.root.add(row);
    });
  }

  show(on: boolean, g: GameScene): void {
    this.root.setVisible(on);
    if (on) this.map.update(g.dungeon.rooms, g.room, g.player.has('map'));
  }
}

/** Upgrade cards after a level-up, boss boons or what the forgotten forge can do. */
export function choiceWindow(scene: Phaser.Scene, kind: ChoiceKind, options: Card[], hero: Player, choose: (i: number) => void): Root {
  const boss = kind === 'boss', [title, hint] = { level: [T.levelUp, T.levelUpHint], boss: [T.boon, T.boonHint], forge: [T.forge, T.forgeHint] }[kind];
  const root = backdrop(scene, title, boss ? '#e8655a' : GOLD, 250, kind === 'level' ? 170 : 140);
  write(scene, root, VIEW_W / 2, 380, hint, 34, DIM).setOrigin(0.5);
  const many = options.length > 3, w = many ? 410 : 440, h = 480, gap = many ? 30 : 50, x0 = VIEW_W / 2 - ((options.length - 1) * (w + gap)) / 2;
  options.forEach((id, i) => {
    const x = x0 + i * (w + gap), top = 450, left = x - w / 2;
    const form = isForm(id) ? formText(id, hero.weapon) : null;
    const card = panel(scene, left, top, w, h, form ? 'violet' : boss ? 'blood' : 'stone', form ? '#1a1228' : boss ? '#1f1218' : '#1a1523'), lit = panel(scene, left, top, w, h, 'gold', '#2a2234').setVisible(false);
    const box = slot(scene, x, top + 140, 160, 'stone');
    const hit = scene.add.zone(x, top + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => { lit.setVisible(true); setTrim(box, 160, 'gold'); });
    hit.on('pointerout', () => { lit.setVisible(false); setTrim(box, 160, 'stone'); });
    hit.on('pointerdown', () => choose(i));
    const { icon, max } = isUpgrade(id) ? UPGRADES[id] : { icon: id, max: 1 }, have = isUpgrade(id) ? hero.upgrades.get(id) ?? 0 : 0;
    const [name, about] = form ? [form.name, form.gain] : isUpgrade(id) ? upgradeText(id, have) : T.artifacts[id as ArtifactId];
    root.add([card, lit, box, fitIcon(scene.add.image(x, top + 140, 'px'), icon, 136), hit]);
    write(scene, root, left + 34, top + 22, String(i + 1), 36, GOLD);
    if (form) root.add(fitIcon(scene.add.image(left + w - 54, top + 50, 'px'), 'forged', 40));
    if (!isUpgrade(id)) write(scene, root, left + w - (form ? 88 : 34), top + 26, form ? T.form : T.artifact, 28, form ? '#c79bf0' : '#5fe0c4').setOrigin(1, 0);
    write(scene, root, x, top + 262, name, 44, WHITE).setOrigin(0.5);
    const text = { align: 'center', wordWrap: { width: w - 70 } }, gain = write(scene, root, x, top + 296, about, 29, form ? BETTER : SOFT, text).setOrigin(0.5, 0);
    if (form) write(scene, root, x, gain.y + gain.height + 8, form.price, 29, WORSE, text).setOrigin(0.5, 0);
    // Dots show how many times the upgrade was taken and how many times it still can be
    if (!boss && !form) for (let n = 0; n < max; n++) root.add(scene.add.rectangle(x + (n - (max - 1) / 2) * 26, top + h - 42, 16, 16, n < have ? 0xe8a93c : 0x07050b).setStrokeStyle(2, n < have ? 0xffe9a3 : 0x574a64));
  });
  return root;
}

/** Run summary. */
export function endWindow(scene: Phaser.Scene, g: GameScene): Root {
  const { stats, player } = g, won = g.finished === 'won';
  const root = backdrop(scene, won ? T.won : T.dead, won ? '#5fe0c4' : '#c23a3a', 230, 170);
  write(scene, root, VIEW_W / 2, 350, won ? T.wonNote : T.deadNotes[Math.floor(Math.random() * T.deadNotes.length)], 34, DIM).setOrigin(0.5);
  const w = 820, h = 480, x = (VIEW_W - w) / 2, y = 410;
  root.add(panel(scene, x, y, w, h));
  const time = `${Math.floor(stats.time / 60)}:${String(Math.floor(stats.time % 60)).padStart(2, '0')}`;
  const rows: [string, string][] = [
    [T.stats.time, time],
    [T.floor, T.floorName(g.floor)],
    [T.stats.rooms, String(stats.rooms)],
    [T.stats.kills, String(stats.kills)],
    [T.level, String(player.level)],
    [T.stats.coins, String(player.coins)],
    [T.stats.damage, T.number(stats.damage / 2)],
  ];
  rows.forEach(([name, value], i) => {
    write(scene, root, x + 90, y + 34 + i * 47, name, 38, SOFT);
    write(scene, root, x + w - 90, y + 34 + i * 47, value, 38, WHITE).setOrigin(1, 0);
  });
  const items = [player.weapon, ...player.forms, ...player.spells.filter((s) => s !== null), ...player.artifacts], step = Math.min(82, 660 / Math.max(1, items.length));
  items.forEach((id, i) => root.add(fitIcon(scene.add.image(VIEW_W / 2 + (i - (items.length - 1) / 2) * step, y + h - 74, 'px'), id, step < 66 ? 40 : 64)));
  write(scene, root, VIEW_W / 2, 950, T.again, 46, GOLD).setOrigin(0.5);
  write(scene, root, VIEW_W / 2, 1005, T.changeHero, 34, SOFT).setOrigin(0.5);
  return root;
}
