import Phaser from 'phaser';
import { createTextures } from '../art/textures';
import { playMusic } from '../core/music';
import { unlockAudio } from '../core/sfx';
import { LANGUAGES, language, setLanguage, T, type Language } from '../i18n';
import { VolumeWindow, volumeButton } from '../ui/VolumeWindow';
import { FONT, FONT_TITLE, VIEW_W } from '../view';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  create(): void {
    playMusic('menu');
    if (!this.textures.exists('fog')) createTextures(this);
    const cx = VIEW_W / 2;
    this.cameras.main.setBackgroundColor('#0b0812').fadeIn(700, 7, 5, 11);

    for (const x of [cx - 640, cx + 640]) {
      const glow = this.add.image(x, 330, 'glow').setScale(9).setTint(0xd0702f).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3);
      const torch = this.add.image(x, 340, 'torch', 'f0').setScale(5);
      let f = 0;
      this.time.addEvent({ delay: 120, loop: true, callback: () => { torch.setFrame(`f${++f % 3}`); glow.setAlpha(0.25 + Math.random() * 0.08); } });
    }

    this.add.text(cx, 200, T.title, { fontFamily: FONT_TITLE, fontSize: '210px', color: '#efe6d2' }).setOrigin(0.5).setShadow(0, 10, '#7a1f2b', 0, true, true);
    this.add.text(cx, 470, T.intro.join('\n'), { fontFamily: FONT, fontSize: '36px', color: '#a596a0', align: 'center', lineSpacing: 14 }).setOrigin(0.5);

    const hero = this.add.image(cx, 740, 'hero-sword', 'f0').setOrigin(0.5, 1).setScale(4);
    this.tweens.add({ targets: hero, scaleY: 4.08, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const start = this.add.text(cx, 800, T.start, { fontFamily: FONT, fontSize: '50px', color: '#e8a93c' }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.45, duration: 800, yoyo: true, repeat: -1 });

    T.controls.forEach(([key, what], i) => {
      const x = cx - 860 + (i % 6) * 300, y = 910 + Math.floor(i / 6) * 80;
      this.add.text(x, y, key, { fontFamily: FONT, fontSize: '30px', color: '#efe6d2' });
      this.add.text(x, y + 34, what, { fontFamily: FONT, fontSize: '26px', color: '#7d6c84' });
    });

    this.add.text(cx, 345, T.credit, { fontFamily: FONT, fontSize: '32px', color: '#5fe0c4' }).setOrigin(0.5);

    let volume: VolumeWindow | null = null;

    // Language switch: a click or the L key. The click must not start the game
    const ids = Object.keys(LANGUAGES) as Language[];
    const change = (id: Language) => { if (volume) return; setLanguage(id); this.scene.restart(); };
    ids.forEach((id, i) => {
      const on = id === language;
      const label = this.add.text(VIEW_W - 60 - (ids.length - 1 - i) * 150, 56, LANGUAGES[id].name, { fontFamily: FONT, fontSize: '34px', color: on ? '#e8a93c' : '#7d6c84', padding: { x: 14, y: 10 } })
        .setOrigin(1, 0.5).setName(`language-${id}`).setInteractive({ useHandCursor: true });
      label.on('pointerdown', (_p: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => { event.stopPropagation(); if (!on) change(id); });
    });
    this.input.keyboard!.on('keydown-L', () => change(ids[(ids.indexOf(language) + 1) % ids.length]));

    const close = () => { volume?.close(); volume = null; };
    const toggle = () => { if (volume) close(); else volume = new VolumeWindow(this); };
    volumeButton(this, 60, 56, toggle).setOrigin(0, 0.5);
    this.input.keyboard!.on('keydown-V', toggle).on('keydown-ESC', close);

    const begin = () => {
      if (volume) return;
      unlockAudio();
      this.scene.start('heroes');
    };
    this.input.on('pointerdown', begin);
    this.input.keyboard!.on('keydown-ENTER', begin);
  }
}
