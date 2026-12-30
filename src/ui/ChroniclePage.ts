import type Phaser from 'phaser';
import { boxOf } from '../art/images';
import { DEATH_FRAMES } from '../art/poses';
import { sfx } from '../core/sfx';
import { depthOf, type Book, type RecordId, type Run } from '../core/chronicle';
import type { Culprit } from '../data/culprits';
import { FLOORS } from '../data/floors';
import { T } from '../i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from '../view';
import { fitIcon } from './icons';

/** Colours of ink on old paper. */
const INK = '#2e2019', PALE = '#6b5540', RED = '#8e2323', GOLD = '#8a5a12', LINE = 0x6f5a45;
/** What can be written on: the left page and what the ribbon leaves of the right one. */
const LEFT = { x: 340, w: 560 }, RIGHT = { x: 1096, w: 486 }, TOP = 180;
const MIDDLE = LEFT.x + LEFT.w / 2, CENTRE = RIGHT.x + RIGHT.w / 2, EDGE = RIGHT.x + RIGHT.w;
/** The upper edge of the book, and the illustration with the ground its figures stand on. */
const BOOK = 92, PLATE = { y: 424, ground: 528 };
/** Seconds: when the quill starts, how many letters it writes in one, and how long after the last one the seal falls. */
const PEN = { start: 0.45, speed: 130, seal: 0.25 };

/** What is not an enemy is shown by a thing. */
const THINGS: Partial<Record<Culprit, string>> = { spikes: 'spikes-up', keg: 'keg', bomb: 'bomb', tips: 'blastTips', trail: 'fireTrail', shade: 'hero-sword', metal: 'dead-crucible' };

export const clock = (time: number): string => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

/** One page of the chronicle: on the left who died and how, on the right what they had and how far they got. fresh: the page is being written right now. */
export function chroniclePage(scene: Phaser.Scene, { runs, records }: Book, index: number, fresh = false): Phaser.GameObjects.Container {
  const run = runs[index], root = scene.add.container(0, 0), C = T.chronicle;
  const write = (x: number, y: number, text: string, size: number, color = INK, extra: Phaser.Types.GameObjects.Text.TextStyle = {}) => {
    const t = scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
    root.add(t);
    return t;
  };
  const picture = (x: number, y: number, key: string, size: number) => { const image = fitIcon(scene.add.image(x, y, 'px'), key, size); root.add(image); return image; };
  const line = (x: number, y: number, w: number) => root.add(scene.add.rectangle(x, y, w, 2, LINE, 0.5));

  root.add(scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07050b).setOrigin(0));
  root.add(scene.add.text(VIEW_W / 2, 48, run.won ? T.won : T.dead, { fontFamily: FONT_TITLE, fontSize: '84px', color: run.won ? '#e8a93c' : '#c23a3a' }).setOrigin(0.5));
  root.add(scene.add.image(VIEW_W / 2, BOOK, `menu-book-${run.won ? 'won' : 'dead'}`).setOrigin(0.5, 0));

  // --- Left page: the illustration and the story
  write(MIDDLE, TOP + 26, T.heroNames[run.hero][0], 62, INK, { fontFamily: FONT_TITLE }).setOrigin(0.5);
  write(MIDDLE, TOP + 74, `${T.floorName(run.floor)}  ·  ${T.level} ${run.level}`, 27, PALE).setOrigin(0.5);
  illustration(scene, root, run);
  const story = write(LEFT.x + 4, 584, '', 30, INK, { wordWrap: { width: LEFT.w - 8 } });
  // A word of one letter goes to the next line together with what follows it
  story.setText(story.getWrappedText(C.story(run).replace(/ (\p{L}) /gu, ' $1\u00a0')).join('\n').replaceAll('\u00a0', ' '));
  const bottom = story.y + story.height;
  // Somebody else has been here with a red pencil
  const joke = run.won ? C.wonNotes[pick(run.ink, C.wonNotes.length)] : run.killer && run.ink * 10 % 1 < 0.6 ? C.culprits[run.killer][2] : T.deadNotes[pick(run.ink, T.deadNotes.length)];
  const remark = write(LEFT.x + 212, Math.max(bottom + 32, 748), joke, 27, RED, { fontStyle: 'italic', align: 'center', wordWrap: { width: 420 } }).setOrigin(0.5).setAngle(-3).setAlpha(0.9);
  const seal = scene.add.image(LEFT.x + LEFT.w - 66, Math.max(bottom + 40, 800), `menu-seal${run.won ? '-gold' : ''}`).setAngle(run.won ? 0 : 9);
  root.add(seal);
  if (fresh) inked(scene, root, story, remark, seal);

  // --- Right page: what the hero had
  let y = TOP;
  const heading = (text: string, total = '') => { write(RIGHT.x, y, text, 34, INK, { fontFamily: FONT_TITLE }); write(EDGE - 36, y + 3, total, 31, RED).setOrigin(1, 0); line(CENTRE, y + 42, RIGHT.w); y += 54; };
  heading(C.carried);
  const main = [run.hero, ...run.forms, ...run.spells];
  main.forEach((id, i) => picture(RIGHT.x + 34 + i * 70, y + 30, id, i ? 56 : 64));
  y += 76;
  const across = Math.max(10, Math.ceil(run.relics.length / 2)), step = RIGHT.w / across;
  run.relics.forEach((id, i) => picture(RIGHT.x + step * ((i % across) + 0.5), y + 20 + Math.floor(i / across) * 48, id, Math.min(44, step - 4)));
  y += run.relics.length > across ? 104 : run.relics.length ? 56 : 0;

  // Numbers in two columns; a broken record is golden, an unbroken one stands next to it in pale ink
  const row = (column: number, line: number, name: string, value: string, id?: RecordId) => {
    const x = RIGHT.x + column * (RIGHT.w / 2 + 10), w = RIGHT.w / 2 - 10, best = id !== undefined && run.best.includes(id), top = y + line * 37;
    write(x, top, name, 30, PALE);
    write(x + w, top, value, 32, best ? GOLD : INK).setOrigin(1, 0);
  };
  row(0, 0, T.stats.time, clock(run.time), 'time');
  row(1, 0, T.stats.kills, String(run.kills), 'kills');
  row(0, 1, T.stats.rooms, String(run.rooms), 'depth');
  row(1, 1, T.stats.coins, String(run.coins));
  y += 82;
  const marks = ([['depth', (v: number) => `${T.floorName(Math.floor(v / 1000))}, ${T.stats.rooms.toLowerCase()} ${v % 1000}`], ['kills', (v: number) => `${T.stats.kills.toLowerCase()} ${v}`], ['time', (v: number) => `${T.stats.time.toLowerCase()} ${clock(v)}`]] as const)
    .filter(([id]) => run.best.includes(id)).map(([id, show]) => show(id === 'depth' ? depthOf(run) : id === 'kills' ? run.kills : run.time));
  if (marks.length) write(CENTRE, y + 4, `${C.record}: ${marks.join(', ')}`, 26, GOLD, { align: 'center', wordWrap: { width: RIGHT.w } }).setOrigin(0.5, 0);
  else if (run.chosen) write(CENTRE, y + 4, C.unranked, 25, PALE).setOrigin(0.5, 0);
  else if (records.depth !== undefined && !run.won) write(CENTRE, y + 4, C.best(`${T.floorName(Math.floor(records.depth / 1000))}, ${T.stats.rooms.toLowerCase()} ${records.depth % 1000}, ${T.stats.kills.toLowerCase()} ${records.kills}`), 25, PALE).setOrigin(0.5, 0);
  y += 46;

  heading(C.toll, T.number(run.lost / 2));
  run.toll.slice(0, 3).forEach(([who, lost], i) => {
    const top = y + i * 38;
    mug(scene, root, RIGHT.x + 22, top + 17, who, 36);
    write(RIGHT.x + 54, top, C.culprits[who][0], 29);
    write(EDGE - 36, top, T.number(lost / 2), 31).setOrigin(1, 0);
    picture(EDGE - 14, top + 18, 'heart', 26);
  });

  wayDown(scene, root, run);
  // A record gets a seal of its own, which hangs over the edge of the page
  if (run.best.length && !run.won) {
    const medal = scene.add.image(EDGE + 4, TOP + 40, 'menu-seal-gold').setScale(0.8);
    root.add(medal);
    if (fresh) stamped(scene, root, medal, PEN.start + 0.3, () => sfx.record());
  }
  return root;
}

const pick = (ink: number, count: number): number => Math.floor(ink * 100) % count;

/** Presses a seal into the page after a while. */
function stamped(scene: Phaser.Scene, root: Phaser.GameObjects.Container, seal: Phaser.GameObjects.Image, delay: number, then: () => void): void {
  const size = seal.scale;
  seal.setAlpha(0).setScale(size * 2.4);
  const fall = scene.tweens.add({ targets: seal, alpha: 1, scale: size, delay: delay * 1000, duration: 170, ease: 'Quad.easeIn', onComplete: then });
  root.once('destroy', () => fall.stop());
}

/** The quill writes the story letter by letter, somebody adds a remark, and a seal closes the page. */
function inked(scene: Phaser.Scene, root: Phaser.GameObjects.Container, story: Phaser.GameObjects.Text, remark: Phaser.GameObjects.Text, seal: Phaser.GameObjects.Image): void {
  const lines = story.getWrappedText(story.text), text = lines.join('\n'), row = story.height / lines.length, time = text.length / PEN.speed;
  const quill = scene.add.image(story.x, story.y, 'menu-quill').setOrigin(0, 1).setAlpha(0), hand = { at: 0 }, alpha = remark.alpha;
  root.add(quill);
  story.setText('');
  remark.setAlpha(0);
  const pen = scene.tweens.add({
    targets: hand, at: text.length, delay: PEN.start * 1000, duration: time * 1000,
    onStart: () => { quill.setAlpha(1); sfx.quill(); },
    onUpdate: () => {
      const done = text.slice(0, Math.floor(hand.at)), last = done.slice(done.lastIndexOf('\n') + 1);
      story.setText(done);
      quill.setPosition(story.x + story.context.measureText(last).width, story.y + (done.split('\n').length - 0.35) * row + Math.sin(hand.at * 1.7) * 3);
    },
    onComplete: () => { story.setText(text); remark.setAlpha(alpha); quill.destroy(); },
  });
  root.once('destroy', () => pen.stop());
  stamped(scene, root, seal, PEN.start + time + PEN.seal, () => { sfx.seal(); scene.cameras.main.shake(120, 0.002); });
}

/** The hero where they fell, and next to them whoever did it; after a victory only the hero on the way up. */
function illustration(scene: Phaser.Scene, root: Phaser.GameObjects.Container, run: Run): void {
  root.add(scene.add.image(MIDDLE, PLATE.y, `menu-plate-${run.won ? 'dawn' : run.floor + 1}`));
  const x = MIDDLE - (run.won || !run.killer ? 0 : 96);
  const hero = scene.add.image(x, PLATE.ground, `${run.won ? 'hero' : 'death'}-${run.hero}`, run.won ? 'f0' : `f${DEATH_FRAMES - 1}`).setOrigin(0.5, 1).setScale(2);
  root.add([scene.add.ellipse(x, PLATE.ground - 2, 130, 18, 0x2e2019, 0.35), hero]);
  if (run.won || !run.killer) return;
  root.add(scene.add.ellipse(MIDDLE + 100, PLATE.ground - 2, 150, 20, 0x2e2019, 0.35));
  // Small ones are drawn as big as in the game next to the hero, the biggest ones only as big as the picture allows
  const { w, h } = boxOf(keyOf(run.killer)), foe = placed(figure(scene, run.killer), run.killer, MIDDLE + 100, PLATE.ground, Math.min(2, 185 / h, 200 / w), true);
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
  const y = 812, x0 = RIGHT.x + 6, w = RIGHT.w - 34, part = w / FLOORS.length, at = x0 + part * (run.floor + run.share);
  const g = scene.add.graphics();
  root.add(g);
  g.fillStyle(LINE, 0.35).fillRect(x0, y - 3, w, 6).fillStyle(run.won ? 0xc08a1e : 0x8e2323).fillRect(x0, y - 3, (run.won ? x0 + w : at) - x0, 6);
  FLOORS.forEach(({ boss }, i) => {
    const gate = x0 + part * (i + 1), passed = run.won || i < run.floor;
    root.add(scene.add.text(gate - part / 2, y + 10, T.floorName(i), { fontFamily: FONT, fontSize: '22px', color: i <= run.floor ? INK : PALE }).setOrigin(0.5, 0).setAlpha(i <= run.floor ? 1 : 0.85));
    const face = scene.add.image(gate, y + 4, boss, 'f0').setOrigin(0.5, 1);
    face.setScale(50 / face.height).setAlpha(passed ? 1 : 0.55);
    if (!passed) face.setTint(0x6f5a45);
    root.add(face);
  });
  if (run.won) return;
  root.add(scene.add.image(at, y - 2, 'menu-skull').setScale(0.8));
}
