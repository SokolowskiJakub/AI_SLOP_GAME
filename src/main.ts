import '@fontsource/jersey-20/latin-400.css';
import '@fontsource/jersey-20/latin-ext-400.css';
import '@fontsource/jacquard-24/latin-400.css';
import '@fontsource/jacquard-24/latin-ext-400.css';
import Phaser from 'phaser';
import { loadImages } from './art/images';
import { render } from './core/synth';
import { SCORES } from './data/scores';
import { GameScene } from './scenes/GameScene';
import { HeroScene } from './scenes/HeroScene';
import { HudScene } from './scenes/HudScene';
import { TitleScene } from './scenes/TitleScene';
import { loadLanguage } from './i18n';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from './view';

declare global {
  /** For the tests only. */
  interface Window { __game?: Phaser.Game; __music?: { render: typeof render; SCORES: typeof SCORES } }
}

async function boot(): Promise<void> {
  loadLanguage();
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
    scene: [TitleScene, HeroScene, GameScene, HudScene],
  });
}

void boot();
