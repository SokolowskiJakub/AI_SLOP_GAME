import type Phaser from 'phaser';

export type Ctx = CanvasRenderingContext2D;

/** Creates a texture and paints it with the draw function. */
export function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): Phaser.Textures.CanvasTexture {
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.context);
  tex.refresh();
  return tex;
}

/** Several frames side by side, named f0, f1... */
export function sheet(scene: Phaser.Scene, key: string, w: number, h: number, count: number, draw: (ctx: Ctx, i: number) => void): void {
  const tex = make(scene, key, w * count, h, (ctx) => {
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.translate(i * w, 0);
      draw(ctx, i);
      ctx.restore();
    }
  });
  for (let i = 0; i < count; i++) tex.add(`f${i}`, 0, i * w, 0, w, h);
}
