import Phaser from 'phaser';
import { lightCanvas } from '../art/textures';
import { ROOM_H, ROOM_W } from '../world/grid';

const RADII = { big: 104, torch: 66, small: 30 } as const;
export type LightSize = keyof typeof RADII;

/** Ciemność jako półprzezroczysta warstwa, z której wycinamy kręgi światła. */
export class Lighting {
  private tex: Phaser.Textures.CanvasTexture;
  private lights = {} as Record<LightSize, HTMLCanvasElement>;
  readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.tex = scene.textures.exists('darkness')
      ? (scene.textures.get('darkness') as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas('darkness', ROOM_W, ROOM_H)!;
    for (const k of Object.keys(RADII) as LightSize[]) this.lights[k] = lightCanvas(RADII[k]);
    this.image = scene.add.image(0, 0, 'darkness').setOrigin(0).setDepth(9000);
  }

  begin(): void {
    const c = this.tex.context;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, ROOM_W, ROOM_H);
    c.fillStyle = 'rgba(5,3,10,0.88)';
    c.fillRect(0, 0, ROOM_W, ROOM_H);
    c.globalCompositeOperation = 'destination-out';
  }

  add(x: number, y: number, size: LightSize, strength = 1): void {
    const r = RADII[size];
    this.tex.context.globalAlpha = Math.max(0, Math.min(1, strength));
    this.tex.context.drawImage(this.lights[size], Math.round(x - r), Math.round(y - r));
  }

  end(): void {
    this.tex.refresh();
  }
}
