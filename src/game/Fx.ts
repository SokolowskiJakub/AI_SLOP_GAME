import Phaser from 'phaser';
import { DENSITY } from '../art/images';
import { area, spike } from '../art/pixels';
import { FONT } from '../view';

export type Burst = 'blood' | 'bone' | 'ichor' | 'violet' | 'spark' | 'dust' | 'ember' | 'soul' | 'wood' | 'clay' | 'stone' | 'water' | 'crystal' | 'paper' | 'metal' | 'bronze';

const BURSTS: Record<Burst, { tint: number[]; speed: number; life: number; gravity: number }> = {
  blood: { tint: [0xc23a3a, 0x7a1f2b], speed: 95, life: 380, gravity: 190 },
  bone: { tint: [0xefe6d2, 0xc2b6ab], speed: 105, life: 420, gravity: 220 },
  ichor: { tint: [0xa6c062, 0x5f8449], speed: 100, life: 420, gravity: 200 },
  violet: { tint: [0xc79bf0, 0x7a49ad], speed: 80, life: 420, gravity: 0 },
  spark: { tint: [0xffffff, 0xffe9a3], speed: 150, life: 200, gravity: 0 },
  dust: { tint: [0x7d6c84, 0x574a64], speed: 35, life: 350, gravity: -15 },
  wood: { tint: [0x9a6a48, 0x4a2f26], speed: 110, life: 420, gravity: 220 },
  clay: { tint: [0xc98a5c, 0x6b3a28], speed: 100, life: 380, gravity: 220 },
  stone: { tint: [0xa596a0, 0x574a64, 0x372d45], speed: 125, life: 480, gravity: 260 },
  water: { tint: [0x9fcfe4, 0x3f6f92], speed: 105, life: 420, gravity: 240 },
  crystal: { tint: [0xb9b4ff, 0x5f58c8], speed: 115, life: 420, gravity: 120 },
  paper: { tint: [0xf4ead0, 0xd6c6a4, 0x7d2c34], speed: 80, life: 700, gravity: 60 },
  metal: { tint: [0xffe08a, 0xff9a3a, 0xd9521e], speed: 100, life: 460, gravity: 210 },
  bronze: { tint: [0xd8a35a, 0x8a5a34, 0x5fa08a], speed: 115, life: 440, gravity: 240 },
  soul: { tint: [0x8ff0dc, 0x1f6f6b], speed: 30, life: 380, gravity: -20 },
  ember: { tint: [0xe8a93c, 0xd0702f], speed: 60, life: 600, gravity: -60 },
};

/** Sizes of the numbers over whoever was hit: at first and a moment later. */
const SIZES = { plain: [1.25, 0.9], big: [1.7, 1.2], critical: [2.5, 1.7] };
const NUMBER_STYLE = { fontFamily: FONT, fontSize: '10px', color: '#ffffff', stroke: '#0b0910', strokeThickness: 2, resolution: 4 };
/** Size of the picture next to a gain, the time it stays readable, and the time during which the next one lines up above it. */
const GAIN = { icon: 8, stay: 450, fade: 450, row: 10, queue: 400 };

/** Particles, damage numbers and dodge afterimages. */
export class Fx {
  private emitters = {} as Record<Burst, Phaser.GameObjects.Particles.ParticleEmitter>;
  private numbers: Phaser.GameObjects.Text[] = [];
  private nextNumber = 0;
  private lastGain = { time: -Infinity, y: 0 };

  constructor(private scene: Phaser.Scene) {
    for (const key of Object.keys(BURSTS) as Burst[]) {
      const b = BURSTS[key];
      this.emitters[key] = scene.add.particles(0, 0, 'px', {
        emitting: false,
        tint: b.tint,
        speed: { min: b.speed * 0.25, max: b.speed },
        lifespan: { min: b.life * 0.5, max: b.life },
        gravityY: b.gravity,
        scale: { start: 1, end: 0.4 },
        alpha: { start: 1, end: 0.2 },
      }).setDepth(9050);
    }
    for (let i = 0; i < 20; i++)
      this.numbers.push(scene.add.text(0, 0, '', NUMBER_STYLE).setOrigin(0.5).setDepth(9500).setVisible(false));
  }

  burst(kind: Burst, x: number, y: number, count: number): void {
    this.emitters[kind].explode(count, x, y);
  }

  number(x: number, y: number, value: number, color = '#ffffff', size: keyof typeof SIZES = 'plain'): void {
    const [from, to] = SIZES[size];
    const t = this.numbers[this.nextNumber++ % this.numbers.length];
    this.scene.tweens.killTweensOf(t);
    t.setText(String(Math.round(value))).setColor(color).setPosition(x + Math.random() * 8 - 4, y).setVisible(true).setAlpha(1).setScale(from);
    this.scene.tweens.add({ targets: t, scale: to, duration: 120 });
    this.scene.tweens.add({ targets: t, y: y - 15, alpha: 0, duration: 620, ease: 'Quad.easeIn', onComplete: () => t.setVisible(false) });
  }

  /** What the hero has just picked up or paid: "+5" and a small picture of the thing. Several at once stand in a column. */
  gain(x: number, y: number, amount: number, picture: string, color: string): void {
    const { scene } = this, now = scene.time.now;
    if (now - this.lastGain.time < GAIN.queue) y = this.lastGain.y - GAIN.row;
    this.lastGain = { time: now, y };
    const text = scene.add.text(x, y, `${amount > 0 ? '+' : ''}${amount}`, { ...NUMBER_STYLE, color }).setOrigin(0, 0.5).setDepth(9500).setName('gain');
    const icon = scene.add.image(x, y, picture).setOrigin(0, 0.5).setDepth(9500).setName('gain');
    icon.setScale(GAIN.icon / Math.sqrt(icon.width * icon.height));
    text.setX(x - (text.width + icon.displayWidth) / 2);
    icon.setX(text.x + text.width);
    scene.tweens.add({ targets: [text, icon], y: y - 6, duration: GAIN.stay + GAIN.fade });
    scene.tweens.add({ targets: [text, icon], alpha: 0, delay: GAIN.stay, duration: GAIN.fade, onComplete: () => { text.destroy(); icon.destroy(); } });
  }

  ghost(src: Phaser.GameObjects.Image): void {
    const g = this.scene.add.image(src.x, src.y, src.texture.key, src.frame.name)
      .setOrigin(src.originX, src.originY).setFlipX(src.flipX).setScale(src.scaleX, src.scaleY).setAngle(src.angle).setDepth(src.depth - 1)
      .setTint(0x5fe0c4).setAlpha(0.5);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }

  /** A jagged lightning bolt between two points. */
  zap(x0: number, y0: number, x1: number, y1: number): void {
    const g = this.scene.add.graphics().setDepth(9060);
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9));
    for (const [width, color] of [[3, 0x7a49ad], [1, 0xffffff]] as const) {
      g.lineStyle(width, color, 1).beginPath().moveTo(x0, y0);
      for (let i = 1; i < n; i++) g.lineTo(x0 + ((x1 - x0) * i) / n + Math.random() * 8 - 4, y0 + ((y1 - y0) * i) / n + Math.random() * 8 - 4);
      g.lineTo(x1, y1).strokePath();
    }
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  /** Plays the frames of a strip once in the given place. */
  play(key: string, x: number, y: number, frames: number, time: number, { scale = 1, angle = 0, flip = false, depth = 9040, originX = 0.5, originY = 0.5, alpha = 1 } = {}): void {
    const image = this.scene.add.image(x, y, key, 'f0').setAlpha(alpha).setOrigin(flip ? 1 - originX : originX, originY).setScale(scale / DENSITY).setRotation(flip ? -angle : angle).setFlipX(flip).setDepth(depth);
    for (let i = 1; i < frames; i++) this.scene.time.delayedCall((time * 1000 * i) / frames, () => image.active && image.setFrame(`f${i}`));
    this.scene.time.delayedCall(time * 1000, () => image.destroy());
  }

  /** Shows a single picture that grows, turns if it should and fades away. angle: where it points, in radians; then it is never upside down. turn: in degrees. */
  flare(key: string, x: number, y: number, time: number, { scale = 1, from = 0.5, turn = 0, depth = 9046, angle = 0, originX = 0.5 } = {}): void {
    const image = this.scene.add.image(x, y, key).setDepth(depth).setScale((from * scale) / DENSITY).setOrigin(originX, 0.5).setRotation(angle).setFlipY(Math.cos(angle) < 0), ms = time * 1000;
    this.scene.tweens.add({ targets: image, scale: scale / DENSITY, duration: ms * 0.5, ease: 'Quad.easeOut' });
    if (turn) this.scene.tweens.add({ targets: image, angle: turn, duration: ms * 0.5, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: image, alpha: 0, delay: ms * 0.45, duration: ms * 0.55, onComplete: () => image.destroy() });
  }

  ring(x: number, y: number): void {
    const r = this.scene.add.image(x, y, 'rune').setTint(0xffe9a3).setDepth(9045).setScale(0.6);
    this.scene.tweens.add({ targets: r, scale: 3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
  }

  blast(x: number, y: number, radius: number): void {
    const c = this.scene.add.image(x, y, 'glow').setTint(0xe8a93c).setBlendMode(Phaser.BlendModes.ADD).setDepth(9045).setScale(0.2);
    this.scene.tweens.add({ targets: c, scale: (radius * 2.6) / 96, alpha: 0, duration: 300, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
    this.burst('ember', x, y, 24);
    this.burst('spark', x, y, 10);
  }

  /** A beam of light that fades at once. The one of crystal also breaks into shards at its end. */
  beam(x0: number, y0: number, x1: number, y1: number, kind: 'crystal' | 'soul' = 'crystal'): void {
    const g = this.scene.add.graphics().setDepth(9048), soul = kind === 'soul';
    for (const [width, color, alpha] of [[soul ? 7 : 11, soul ? 0x1f6f6b : 0x5f58c8, 0.35], [soul ? 4 : 6, soul ? 0x8ff0dc : 0xa9a4ff, 0.7], [soul ? 1.5 : 2.5, 0xffffff, 1]] as const) g.lineStyle(width, color, alpha).lineBetween(x0, y0, x1, y1);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 240, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
    if (soul) return;
    this.play('crystal-burst', x1, y1, 3, 0.24, { depth: 9049 });
    this.burst('crystal', x1, y1, 10);
  }

  /** An expanding ring with the given radius. */
  nova(x: number, y: number, radius: number, color: number): void {
    const g = this.scene.add.graphics().setDepth(9045);
    const state = { q: 0 };
    this.scene.tweens.add({
      targets: state, q: 1, duration: 320, ease: 'Quad.easeOut',
      onUpdate: () => {
        g.clear().fillStyle(color, 0.28 * (1 - state.q)).fillCircle(x, y, radius * state.q);
        g.lineStyle(3 * (1 - state.q) + 1, color, 1 - state.q * 0.8).strokeCircle(x, y, radius * state.q);
      },
      onComplete: () => g.destroy(),
    });
  }

  /** The end of a boss: light breaks out of the body in shafts of its own colour. No ring, because a ring that grows means a wave that hurts. */
  demise(x: number, y: number, color: number): void {
    const { scene } = this, gfx = scene.add.graphics().setDepth(9045), state = { q: 0 };
    const shafts = Array.from({ length: 11 }, (_, i) => ({ angle: (i / 11) * Math.PI * 2 + Math.random() * 0.4, half: 3 + Math.random() * 4, long: 60 + Math.random() * 80, wait: Math.random() * 0.25 }));
    for (const [tint, size, time] of [[color, 2.6, 700], [0xffffff, 1.1, 320]] as const) {
      const glow = scene.add.image(x, y, 'glow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(9044).setScale(size * 0.4);
      scene.tweens.add({ targets: glow, scale: size, alpha: 0, duration: time, ease: 'Quad.easeOut', onComplete: () => glow.destroy() });
    }
    scene.tweens.add({
      targets: state, q: 1, duration: 850,
      onUpdate: () => {
        gfx.clear();
        for (const { angle, half, long, wait } of shafts) {
          const q = Phaser.Math.Clamp((state.q - wait) / (1 - wait), 0, 1), tip = long * Math.min(1, q * 3.2), from = 6 + long * Math.max(0, q - 0.3) * 1.3;
          if (!q || from >= tip) continue;
          // Wide at the body, thin out of it, gone from the middle outwards
          for (const [share, tint, alpha] of [[1, color, 0.4], [0.45, 0xffffff, 0.75]] as const) gfx.fillStyle(tint, alpha * (1 - q)), area(gfx, x, y, tip, spike(angle, from, tip, half * share * (1 - q * 0.5)));
        }
      },
      onComplete: () => gfx.destroy(),
    });
  }

  thrust(x: number, y: number, angle: number, length: number, width: number): void {
    const s = this.scene.add.image(x, y, 'thrust', 'f0').setOrigin(0, 0.5).setRotation(angle).setScale(length, width).setDepth(9040);
    this.scene.time.delayedCall(50, () => s.setFrame('f1'));
    this.scene.time.delayedCall(95, () => s.setFrame('f2'));
    this.scene.time.delayedCall(140, () => s.destroy());
  }

  slash(x: number, y: number, angle: number, flip: boolean, scale: number, look = 'slash'): void {
    const s = this.scene.add.image(x, y, look, 'f0').setRotation(angle).setFlipY(flip).setScale(scale).setDepth(9040).setAlpha(0.95);
    this.scene.time.delayedCall(45, () => s.setFrame('f1'));
    this.scene.time.delayedCall(90, () => s.setFrame('f2'));
    this.scene.time.delayedCall(140, () => s.destroy());
  }
}

/** The light in which an enemy stands for the last moment before its attack. */
export const READY = 0x9c3420;

/** Briefly covers the whole sprite after a hit, or lights it up before an attack. */
export function flash(img: Phaser.GameObjects.Image, color: number | null): void {
  if (color === null) img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  else img.setTint(color).setTintMode(color === READY ? Phaser.TintModes.ADD : Phaser.TintModes.FILL);
}
