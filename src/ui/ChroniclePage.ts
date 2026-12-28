import type Phaser from 'phaser';
import { boxOf } from '../art/images';
import { depthOf, type Book, type RecordId, type Run } from '../core/chronicle';
import type { Culprit } from '../data/culprits';
import { FLOORS } from '../data/floors';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { fitIcon } from './icons';

/** Colours of ink on old paper. */
const INK = '#2e2019', PALE = '#6f5a45', RED = '#8e2323', GOLD = '#8a5a12', LINE = 0x6f5a45;
/** The two pages of the open book: the left edge of the text, its width and the middle. */
const PAGE = { w: 570, left: 340, right: 1010, top: 158, bottom: 906 };
const LEFT = PAGE.left + PAGE.w / 2, RIGHT = PAGE.right + PAGE.w / 2;
/** The illustration on the left page and the ground its figures stand on. */
const PLATE = { y: 402, w: 540, h: 250, ground: 498 };

/** What is not an enemy is shown by a thing. */
const THINGS: Partial<Record<Culprit, string>> = { spikes: 'spikes-up', keg: 'keg', bomb: 'bomb', tips: 'blastTips', trail: 'fireTrail', shade: 'hero-sword' };

export const clock = (time: number): string => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

/** One page of the chronicle: on the left who died and how, on the right what they had and how far they got. */
export function chroniclePage(scene: Phaser.Scene, { runs, records }: Book, index: number): Phaser.GameObjects.Container {
  const run = runs[index], root = scene.add.container(0, 0), C = T.chronicle;
  const write = (x: number, y: number, text: string, size: number, color = INK, extra: Phaser.Types.GameObjects.Text.TextStyle = {}) => {
    const t = scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
    root.add(t);
    return t;
  };
  const picture = (x: number, y: number, key: string, size: number) => { const image = fitIcon(scene.add.image(x, y, 'px'), key, size); root.add(image); return image; };
  const line = (x: number, y: number, w: number) => root.add(scene.add.rectangle(x, y, w, 2, LINE, 0.5));

  root.add(scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b).setOrigin(0));
  root.add(scene.add.text(VIEW_W / 2, 62, run.won ? T.won : T.dead, { fontFamily: FONT_TITLE, fontSize: '92px', color: run.won ? '#e8a93c' : '#c23a3a' }).setOrigin(0.5));
  drawBook(scene, root, run.won);

  // --- Left page: the illustration and the story
  write(LEFT, PAGE.top + 28, T.heroNames[run.hero][0], 68, INK, { fontFamily: FONT_TITLE }).setOrigin(0.5);
  write(LEFT, PAGE.top + 82, `${T.floorName(run.floor)}  ·  ${T.level} ${run.level}`, 28, PALE).setOrigin(0.5);
  illustration(scene, root, run);
  const story = write(PAGE.left + 6, 552, C.story(run), 32, INK, { wordWrap: { width: PAGE.w - 12 }, lineSpacing: 1 });
  // Somebody else has been here with a red pencil
  const joke = run.won ? C.wonNotes[pick(run.ink, C.wonNotes.length)] : run.killer && run.ink * 10 % 1 < 0.6 ? C.culprits[run.killer][2] : T.deadNotes[pick(run.ink, T.deadNotes.length)];
  write(LEFT + 20, Math.max(story.y + story.height + 46, 812), joke, 31, RED, { fontStyle: 'italic', align: 'center', wordWrap: { width: PAGE.w - 90 } }).setOrigin(0.5).setAngle(-3).setAlpha(0.9);

  // --- Right page: what the hero had
  let y = PAGE.top + 14;
  const heading = (text: string, total = '') => { write(PAGE.right, y, text, 36, INK, { fontFamily: FONT_TITLE }); write(PAGE.right + PAGE.w - 40, y + 4, total, 32, RED).setOrigin(1, 0); line(RIGHT, y + 46, PAGE.w); y += 60; };
  heading(C.carried);
  const main = [run.hero, ...run.forms, ...run.spells];
  main.forEach((id, i) => picture(PAGE.right + 36 + i * 78, y + 32, id, i ? 56 : 64));
  y += 76;
  const across = Math.max(10, Math.ceil(run.relics.length / 2)), step = PAGE.w / across;
  run.relics.forEach((id, i) => picture(PAGE.right + step * ((i % across) + 0.5), y + 20 + Math.floor(i / across) * 48, id, Math.min(44, step - 4)));
  y += run.relics.length > across ? 104 : run.relics.length ? 56 : 0;

  // Numbers in two columns; a broken record is golden, an unbroken one stands next to it in pale ink
  const row = (column: number, line: number, name: string, value: string, id?: RecordId) => {
    const x = PAGE.right + column * (PAGE.w / 2 + 10), w = PAGE.w / 2 - 10, best = id !== undefined && run.best.includes(id), top = y + line * 40;
    write(x, top, name, 30, PALE);
    write(x + w, top, value, 32, best ? GOLD : INK).setOrigin(1, 0);
  };
  row(0, 0, T.stats.time, clock(run.time), 'time');
  row(1, 0, T.stats.kills, String(run.kills), 'kills');
  row(0, 1, T.stats.rooms, String(run.rooms), 'depth');
  row(1, 1, T.stats.coins, String(run.coins));
  y += 92;
  const marks = ([['depth', (v: number) => `${T.floorName(Math.floor(v / 1000))}, ${T.stats.rooms.toLowerCase()} ${v % 1000}`], ['kills', (v: number) => `${T.stats.kills.toLowerCase()} ${v}`], ['time', (v: number) => `${T.stats.time.toLowerCase()} ${clock(v)}`]] as const)
    .filter(([id]) => run.best.includes(id)).map(([id, show]) => show(id === 'depth' ? depthOf(run) : id === 'kills' ? run.kills : run.time));
  if (marks.length) write(RIGHT, y + 6, `${C.record}: ${marks.join(', ')}`, 28, GOLD, { align: 'center', wordWrap: { width: PAGE.w } }).setOrigin(0.5, 0);
  else if (records.depth !== undefined && !run.won) write(RIGHT, y + 6, C.best(`${T.floorName(Math.floor(records.depth / 1000))}, ${T.stats.rooms.toLowerCase()} ${records.depth % 1000}, ${T.stats.kills.toLowerCase()} ${records.kills}`), 26, PALE).setOrigin(0.5, 0);
  y += 52;

  heading(C.toll, T.number(run.lost / 2));
  run.toll.slice(0, 3).forEach(([who, lost], i) => {
    const top = y + i * 42;
    mug(scene, root, PAGE.right + 24, top + 18, who, 38);
    write(PAGE.right + 60, top, C.culprits[who][0], 30);
    write(PAGE.right + PAGE.w - 40, top, T.number(lost / 2), 32).setOrigin(1, 0);
    picture(PAGE.right + PAGE.w - 16, top + 19, 'heart', 26);
  });

  wayDown(scene, root, run);
  return root;
}

const pick = (ink: number, count: number): number => Math.floor(ink * 100) % count;

/** The open book: until its drawing is there, plain paper in a leather cover. */
function drawBook(scene: Phaser.Scene, root: Phaser.GameObjects.Container, won: boolean): void {
  const key = `book-${won ? 'won' : 'dead'}`;
  if (scene.textures.exists(key)) { root.add(scene.add.image(VIEW_W / 2, 536, key).setDisplaySize(1460, 860)); return; }
  const g = scene.add.graphics(), paper = won ? 0xeadbb2 : 0xc9b893, dark = won ? 0xcbb581 : 0xa8946c;
  g.fillStyle(won ? 0x7a4a1c : 0x35211a).fillRect(262, 116, 1396, 836).fillStyle(won ? 0xd9a13a : 0x57606b);
  for (const [x, y] of [[262, 116], [1608, 116], [262, 902], [1608, 902]]) g.fillRect(x, y, 50, 50);
  g.fillStyle(dark).fillRect(284, 134, 1352, 800).fillStyle(paper).fillRect(294, 140, 660, 786).fillRect(966, 140, 660, 786);
  for (let i = 0; i < 6; i++) g.fillStyle(0x3a2a1c, 0.05).fillRect(954 - i * 9, 140, 12 + i * 18, 786);
  root.add(g);
}

/** The hero where they fell, and next to them whoever did it; after a victory only the hero on the way up. */
function illustration(scene: Phaser.Scene, root: Phaser.GameObjects.Container, run: Run): void {
  const key = `plate-${run.won ? 'dawn' : run.floor + 1}`;
  if (scene.textures.exists(key)) root.add(scene.add.image(LEFT, PLATE.y, key).setDisplaySize(PLATE.w, PLATE.h));
  else root.add([scene.add.rectangle(LEFT, PLATE.y, PLATE.w, PLATE.h, 0x8d7750), scene.add.rectangle(LEFT, PLATE.y, PLATE.w - 12, PLATE.h - 12, 0xb39d72), scene.add.rectangle(LEFT, PLATE.ground - 4, PLATE.w - 12, 46, 0x9c8659).setOrigin(0.5, 0.5)]);
  const death = `death-${run.hero}`, drawn = scene.textures.exists(death), x = LEFT - (run.won || !run.killer ? 0 : 110);
  const hero = scene.add.image(x, PLATE.ground, drawn && !run.won ? death : `hero-${run.hero}`, drawn && !run.won ? 'f7' : 'f0').setOrigin(0.5, 1).setScale(2);
  if (!run.won && !drawn) hero.setAngle(-90).setPosition(x + 40, PLATE.ground - 26);
  root.add([scene.add.ellipse(x, PLATE.ground - 2, 130, 18, 0x2e2019, 0.35), hero]);
  if (run.won || !run.killer) return;
  root.add(scene.add.ellipse(LEFT + 130, PLATE.ground - 2, 150, 20, 0x2e2019, 0.35));
  // Small ones are drawn as big as in the game next to the hero, the biggest ones only as big as the picture allows
  const { w, h } = boxOf(keyOf(run.killer)), foe = placed(figure(scene, run.killer), run.killer, LEFT + 130, PLATE.ground, Math.min(2, 200 / h, 230 / w), true);
  root.add(foe);
}

const keyOf = (who: Culprit): string => THINGS[who] ?? who;

/** Puts the drawn part of a picture on the ground in the given place; its frame may be much wider. */
function placed(image: Phaser.GameObjects.Image, who: Culprit, x: number, ground: number, scale: number, mirror = false): Phaser.GameObjects.Image {
  const box = boxOf(keyOf(who)), middle = box.x + box.w / 2 - image.width / 2;
  return image.setOrigin(0.5, 1).setScale(scale).setFlipX(mirror).setPosition(x - middle * scale * (mirror ? -1 : 1), ground + (image.height - box.y - box.h) * scale);
}

/** The killer or the trap as it looks in the game. */
function figure(scene: Phaser.Scene, who: Culprit): Phaser.GameObjects.Image {
  const key = keyOf(who), image = scene.add.image(0, 0, key, scene.textures.get(key).has('f0') ? 'f0' : undefined);
  return who === 'shade' ? image.setTint(0x5a4a8c) : image;
}

function mug(scene: Phaser.Scene, root: Phaser.GameObjects.Container, x: number, y: number, who: Culprit, size: number): void {
  const { w, h } = boxOf(keyOf(who)), scale = size / Math.max(w, h);
  root.add(placed(figure(scene, who), who, x, y + (h * scale) / 2, scale));
}

/** All floors with their bosses on one line, and a skull where the hero stopped. */
function wayDown(scene: Phaser.Scene, root: Phaser.GameObjects.Container, run: Run): void {
  const y = 842, x0 = PAGE.right + 8, w = PAGE.w - 40, part = w / FLOORS.length, at = x0 + part * (run.floor + run.share);
  const g = scene.add.graphics();
  root.add(g);
  g.fillStyle(LINE, 0.35).fillRect(x0, y - 3, w, 6).fillStyle(run.won ? 0xc08a1e : 0x8e2323).fillRect(x0, y - 3, (run.won ? x0 + w : at) - x0, 6);
  FLOORS.forEach(({ boss }, i) => {
    const gate = x0 + part * (i + 1), passed = run.won || i < run.floor;
    root.add(scene.add.text(gate - part / 2, y + 14, T.floorName(i), { fontFamily: FONT, fontSize: '24px', color: i <= run.floor ? INK : PALE }).setOrigin(0.5, 0).setAlpha(i <= run.floor ? 1 : 0.6));
    const face = scene.add.image(gate, y + 4, boss, 'f0').setOrigin(0.5, 1);
    face.setScale(54 / face.height).setAlpha(passed ? 1 : 0.55);
    if (!passed) face.setTint(0x6f5a45);
    root.add(face);
  });
  if (run.won) return;
  const skull = scene.textures.exists('mark-skull') ? 'mark-skull' : 'skulls', mark = scene.add.image(at, y - 2, skull).setOrigin(0.5, 0.5);
  root.add(mark.setScale(40 / Math.max(mark.width, mark.height)));
}
