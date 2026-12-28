import Phaser from 'phaser';
import { lightCanvas } from '../art/textures';
import { VISION } from '../data/balance';
import { ROOM_H, ROOM_W } from '../world/grid';

const RADII = { big: VISION.radius, torch: 52, small: 28 } as const;
export type LightSize = keyof typeof RADII;
/** Something tall enough to cast a shadow, in world pixels. */
export interface Blocker { x: number; y: number; hw: number; hh: number }

/** Normal fog reaches this far into a circle of light; thick fog leaves less of it clear. */
const CLEAR = { normal: 0.74, thick: 0.5 };
/** How much light furnishings take away behind them. */
const SHADE = 0.55;

/**
 * Opaque darkness with circles of light cut out of it; hides everything outside them.
 * Fog is a separate veil. Its holes are smaller than the lights, so its wisps creep over the edge of every light.
 */
export class Lighting {
  private tex: Phaser.Textures.CanvasTexture;
  private lights = {} as Record<LightSize, HTMLCanvasElement>;
  /** Holes in the veil, one for each light. */
  private holes = {} as Record<LightSize, HTMLCanvasElement>;
  private clear = CLEAR.normal;
  private fog!: HTMLCanvasElement;
  private veil = canvas(ROOM_W, ROOM_H);
  private beam = canvas(ROOM_W, ROOM_H);
  readonly image: Phaser.GameObjects.Image;
  /** Every light added from now on is this much weaker, from 0 to 1. */
  dim = 1;
  /** How much of the fog is left, from 0 to 1. */
  mist = 1;

  constructor(private scene: Phaser.Scene) {
    this.tex = scene.textures.exists('darkness')
      ? (scene.textures.get('darkness') as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas('darkness', ROOM_W, ROOM_H)!;
    for (const k of Object.keys(RADII) as LightSize[]) this.resize(k, RADII[k]);
    this.image = scene.add.image(0, 0, 'darkness').setOrigin(0).setDepth(9000);
  }

  private resize(size: LightSize, radius: number): void {
    this.lights[size] = lightCanvas(Math.round(radius));
    this.holes[size] = lightCanvas(Math.round(radius * this.clear));
  }

  /** Fog has another colour on every floor. */
  setFog(color: string): void {
    this.fog = tinted(this.scene.textures.get('fog').getSourceImage() as HTMLCanvasElement, color);
  }

  /** Changes the radius in which the hero can see the room. */
  setVision(radius: number): void {
    this.resize('big', radius);
  }

  /** mist: fog density in this room, 1 is normal; gloom: how dark it is where no light reaches, 1 is black. */
  begin(time: number, mist = 1, gloom = 1): void {
    const clear = mist > 1 ? CLEAR.thick : CLEAR.normal;
    if (clear !== this.clear) {
      this.clear = clear;
      for (const k of Object.keys(RADII) as LightSize[]) this.resize(k, this.lights[k].width / 2);
    }
    const c = this.tex.context, v = this.veil;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, ROOM_W, ROOM_H);
    c.globalAlpha = gloom;
    c.fillStyle = '#040409';
    c.fillRect(0, 0, ROOM_W, ROOM_H);
    c.globalCompositeOperation = 'destination-out';

    v.globalCompositeOperation = 'source-over';
    v.clearRect(0, 0, ROOM_W, ROOM_H);
    this.drift(time * 5, Math.sin(time * 0.2) * 12, Math.min(0.85, 0.5 * mist));
    this.drift(90 - time * 9, 70 + time * 2.5, Math.min(0.7, 0.36 * mist));
    v.globalCompositeOperation = 'destination-out';
  }

  private drift(ox: number, oy: number, alpha: number): void {
    const s = this.fog.width;
    const x0 = Math.round(((ox % s) + s) % s) - s, y0 = Math.round(((oy % s) + s) % s) - s;
    this.veil.globalAlpha = alpha;
    for (let y = y0; y < ROOM_H; y += s) for (let x = x0; x < ROOM_W; x += s) this.veil.drawImage(this.fog, x, y);
  }

  add(x: number, y: number, size: LightSize, strength = 1): void {
    this.cut(this.tex.context, this.lights[size], x, y, strength);
    this.cut(this.veil, this.holes[size], x, y, strength);
  }

  private cut(c: CanvasRenderingContext2D, light: HTMLCanvasElement, x: number, y: number, strength: number): void {
    const r = light.width / 2;
    c.globalAlpha = Math.max(0, Math.min(1, strength * this.dim));
    c.drawImage(light, Math.round(x - r), Math.round(y - r));
  }

  /** The hero's lamp; tall things around throw shadows away from it. foot: where the hero touches the floor. */
  lamp(x: number, y: number, foot: number, strength: number, blockers: Blocker[]): void {
    const b = this.beam, reach = this.lights.big.width / 2;
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, ROOM_W, ROOM_H);
    this.cut(b, this.lights.big, x, y, 1);
    b.globalCompositeOperation = 'destination-out';
    b.globalAlpha = SHADE;
    // Two passes, the second one narrower: the edge of a shadow is softer than its middle.
    for (const q of blockers) if (Math.hypot(q.x - x, q.y - foot) < reach + 12) for (const k of [1, 0.6]) this.shadow(x, foot, q, k, reach * 2);
    this.tex.context.globalAlpha = strength;
    this.tex.context.drawImage(b.canvas, 0, 0);
    this.cut(this.veil, this.holes.big, x, y, strength);
  }

  private shadow(x: number, y: number, q: Blocker, narrow: number, length: number): void {
    const mid = Math.atan2(q.y - y, q.x - x);
    let left = 0, right = 0, l = [0, 0], r = [0, 0];
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const cx = q.x + sx * q.hw * narrow - x, cy = q.y + sy * q.hh * narrow - y;
      const turn = Phaser.Math.Angle.Wrap(Math.atan2(cy, cx) - mid);
      if (turn <= left) { left = turn; l = [cx, cy]; }
      if (turn >= right) { right = turn; r = [cx, cy]; }
    }
    // The shadow starts behind the thing, so the thing itself stays lit.
    const at = ([cx, cy]: number[], far: number): [number, number] => { const d = Math.hypot(cx, cy) || 1; return [x + (cx / d) * (d + far), y + (cy / d) * (d + far)]; };
    const b = this.beam;
    b.beginPath();
    b.moveTo(...at(l, q.hh));
    b.lineTo(...at(l, length));
    b.lineTo(...at(r, length));
    b.lineTo(...at(r, q.hh));
    b.fill();
  }

  end(): void {
    const c = this.tex.context;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = this.mist;
    c.drawImage(this.veil.canvas, 0, 0);
    this.tex.refresh();
  }
}

function canvas(w: number, h: number): CanvasRenderingContext2D {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d')!;
}

/** A copy of a texture in the given colour, keeping its transparency. */
function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, src.width, src.height);
  return c.canvas;
}
