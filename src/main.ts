import '@fontsource/jersey-20/latin-400.css';
import '@fontsource/jersey-20/latin-ext-400.css';
import '@fontsource/jacquard-24/latin-400.css';
import '@fontsource/jacquard-24/latin-ext-400.css';
import Phaser from 'phaser';
import { loadImages } from './art/images';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { TitleScene } from './scenes/TitleScene';
import { FONT, FONT_TITLE, VIEW_H, VIEW_W } from './view';

declare global {
  interface Window { podziemie?: Phaser.Game }
}

async function boot(): Promise<void> {
  // Tekst na canvasie nie poczeka na czcionkę, więc ładujemy ją przed startem (z polskimi znakami), razem z obrazami.
  const sample = 'Aaąćęłńóśźż';
  await Promise.allSettled([document.fonts.load(`32px ${FONT}`, sample), document.fonts.load(`32px ${FONT_TITLE}`, sample), loadImages()]);
  window.podziemie = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#07050b',
    pixelArt: true,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [TitleScene, GameScene, HudScene],
  });
}

void boot();
