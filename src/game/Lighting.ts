import Phaser from 'phaser';
import { lightCanvas } from '../art/textures';
import { VISION } from '../data/balance';
import { ROOM_H, ROOM_W } from '../world/grid';

const RADII = { big: VISION.radius, torch: 58, small: 30 } as const;
export type LightSize = keyof typeof RADII;

/** Opaque darkness with drifting fog, with circles of light cut out of it. Hides everything outside them. */
export class Lighting {
  private tex: Phaser.Textures.CanvasTexture;
  private lights = {} as Record<LightSize, HTMLCanvasElement>;
  private fog: HTMLCanvasElement;
  readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.tex = scene.textures.exists('darkness')
      ? (scene.textures.get('darkness') as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas('darkness', ROOM_W, ROOM_H)!;
    for (const k of Object.keys(RADII) as LightSize[]) this.lights[k] = lightCanvas(RADII[k]);
    this.fog = tinted(scene.textures.get('fog').getSourceImage() as HTMLCanvasElement, '#323b50');
    this.image = scene.add.image(0, 0, 'darkness').setOrigin(0).setDepth(9000);
  }

  /** Changes the radius in which the hero can see the room. */
  setVision(radius: number): void {
    this.lights.big = lightCanvas(Math.round(radius));
  }

  /** mist: fog density in this room, 1 is normal. */
  begin(time: number, mist = 1): void {
    const c = this.tex.context;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, ROOM_W, ROOM_H);
    c.fillStyle = '#07070d';
    c.fillRect(0, 0, ROOM_W, ROOM_H);
    this.drift(time * 6, Math.sin(time * 0.2) * 14, Math.min(0.7, 0.34 * mist));
    this.drift(90 - time * 10, 70 + time * 3, Math.min(0.6, 0.24 * mist));
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'destination-out';
  }

  private drift(ox: number, oy: number, alpha: number): void {
    const s = this.fog.width;
    const x0 = Math.round(((ox % s) + s) % s) - s, y0 = Math.round(((oy % s) + s) % s) - s;
    this.tex.context.globalAlpha = alpha;
    for (let y = y0; y < ROOM_H; y += s) for (let x = x0; x < ROOM_W; x += s) this.tex.context.drawImage(this.fog, x, y);
  }

  add(x: number, y: number, size: LightSize, strength = 1): void {
    const r = this.lights[size].width / 2;
    this.tex.context.globalAlpha = Math.max(0, Math.min(1, strength));
    this.tex.context.drawImage(this.lights[size], Math.round(x - r), Math.round(y - r));
  }

  end(): void {
    this.tex.refresh();
  }
}

/** A copy of a texture in the given colour, keeping its transparency. */
function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const c = canvas.getContext('2d')!;
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}
