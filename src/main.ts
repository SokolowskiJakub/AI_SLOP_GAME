import '@fontsource/jersey-20/latin-400.css';
import '@fontsource/jersey-20/latin-ext-400.css';
import '@fontsource/jacquard-24/latin-400.css';
import '@fontsource/jacquard-24/latin-ext-400.css';
import Phaser from 'phaser';
import { loadImages } from './art/images';
import { readPad } from './core/pad';
import { render } from './core/synth';
import { SCORES } from './data/scores';
import { DescentScene } from './scenes/DescentScene';
import { GameScene } from './scenes/GameScene';
import { HeroScene } from './scenes/HeroScene';
import { HudScene } from './scenes/HudScene';
import { TitleScene } from './scenes/TitleScene';
import { loadLanguage, T } from './i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from './view';

declare global {
  /** For the tests only. */
  interface Window { __game?: Phaser.Game; __music?: { render: typeof render; SCORES: typeof SCORES } }
}

/** Phones and tablets hear first that the game needs a mouse and a keyboard. */
async function warnTouch(): Promise<void> {
  const screen = document.getElementById('loading');
  if (!screen || matchMedia('(any-pointer: fine)').matches) return;
  const note = document.createElement('p'), go = document.createElement('button'), bar = screen.querySelector('i')!;
  note.textContent = T.needsMouse;
  go.textContent = T.openAnyway;
  bar.replaceWith(note, go);
  await new Promise((resolve) => go.addEventListener('click', resolve, { once: true }));
  note.replaceWith(bar);
  go.remove();
}

async function boot(): Promise<void> {
  loadLanguage();
  await warnTouch();
  // Canvas text does not wait for the font, so it is loaded before the start (with Polish letters), together with images.
  const sample = 'Aaąćęłńóśźż';
  await Promise.allSettled([document.fonts.load(`32px ${FONT}`, sample), document.fonts.load(`32px ${FONT_TITLE}`, sample), loadImages()]);
  window.__music = { render, SCORES };
  window.__game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#07050b',
    pixelArt: true,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [TitleScene, HeroScene, GameScene, DescentScene, HudScene],
  });
  window.__game.events.on(Phaser.Core.Events.PRE_STEP, readPad);
}

void boot();
