import type Phaser from 'phaser';
import { DENSITY, imageOf } from '../art/images';
import { flow } from '../art/pixels';
import type { GameScene } from '../scenes/GameScene';
import type { Reach } from '../world/channels';
import { COLS, TILE } from '../world/grid';

/** Side of a tile in pixels of the picture. */
const SIDE = TILE * DENSITY;
/** Pictures per second; the glow moves in steps, like everything drawn. */
const RATE = 20;
/** From a dull glow to white heat: the least heat of a pixel, its colour and how much of the floor it hides. */
const RAMP = [[0.86, 255, 240, 184, 255], [0.62, 255, 190, 84, 255], [0.38, 240, 122, 36, 245], [0.17, 184, 60, 20, 225], [0, 107, 28, 16, 165]] as const;
/** On bare slabs the glow ends in ragged edges, this many pixels wide. */
const RAGGED = 9;

/** How deep in a crack every pixel of the crust lies, from 0 on a plate to 1 in the brightest place. */
let cracks: { side: number; depth: Float32Array } | undefined;
function crackMap(): NonNullable<typeof cracks> {
  if (cracks) return cracks;
  const img = imageOf('metal-crust'), side = img.width, canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, side, side);
  return (cracks = { side, depth: Float32Array.from({ length: side * side }, (_, i) => Math.max(0, Math.min(1, (data[i * 4] - 60) / 180))) });
}

/** How hot a place is; q: how much of the warning is behind, along: how far down the way it lies, both from 0 to 1. The whole way glows a little from the first moment. */
export const heatAt = (q: number, along: number): number => Math.max(0.42 * Math.min(1, q * 9), Math.min(1, q * 1.8 - along * 0.7));

/** The floor that gets hot before molten metal comes: its cracks begin to glow, first where the metal is going to start, and waves of light run down its way. */
export class Heat {
  private static made = 0;
  private image: Phaser.GameObjects.Image;
  private tex: Phaser.Textures.CanvasTexture;
  private picture: ImageData;
  /** For every pixel: its place in the picture, how deep in a crack it is, how far down the way in tiles, and what it loses at a ragged edge. */
  private at: Uint32Array; private depth: Float32Array; private along: Float32Array; private loss: Float32Array;
  private shown = -1;

  /** far: the number of the last tile; bare: on slabs instead of a channel. */
  constructor(private g: GameScene, way: readonly Reach[], private far: number, bare: boolean, layer: number) {
    const c0 = Math.min(...way.map(({ c }) => c)), r0 = Math.min(...way.map(({ r }) => r)), w = (Math.max(...way.map(({ c }) => c)) - c0 + 1) * SIDE, h = (Math.max(...way.map(({ r }) => r)) - r0 + 1) * SIDE;
    const { side, depth } = crackMap(), count = way.length * SIDE * SIDE, taken = new Set(way.map(({ c, r }) => r * COLS + c));
    this.at = new Uint32Array(count); this.depth = new Float32Array(count); this.along = new Float32Array(count); this.loss = new Float32Array(count);
    let i = 0;
    for (const { c, r, d, dx, dy } of way) {
      const free = (dc: number, dr: number) => bare && !taken.has((r + dr) * COLS + c + dc), [left, right, up, down] = [free(-1, 0), free(1, 0), free(0, -1), free(0, 1)];
      for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++, i++) {
        const px = c * SIDE + x, py = r * SIDE + y, ahead = dx > 0 ? x : dx < 0 ? SIDE - 1 - x : dy < 0 ? SIDE - 1 - y : y;
        this.at[i] = ((r - r0) * SIDE + y) * w + (c - c0) * SIDE + x;
        this.depth[i] = depth[(py % side) * side + (px % side)];
        const edge = Math.min(left ? x : 99, right ? SIDE - 1 - x : 99, up ? y : 99, down ? SIDE - 1 - y : 99), rough = 3 * Math.sin((px >> 1) * 1.7 + (py >> 1) * 0.9) + 2 * Math.sin((px >> 1) * 0.6 - (py >> 1) * 1.3);
        // Nothing runs in a straight line across the floor
        this.along[i] = d + ahead / SIDE + rough * 0.09;
        this.loss[i] = Math.max(0, 1 - (edge + rough) / RAGGED) * 1.1;
      }
    }
    const key = `heat-${Heat.made++}`;
    this.tex = g.textures.createCanvas(key, w, h)!;
    this.picture = this.tex.context.createImageData(w, h);
    this.image = g.add.image(c0 * TILE, r0 * TILE, key).setOrigin(0).setScale(1 / DENSITY).setDepth(layer).setVisible(false);
    // The end of a run takes the image away, but not its picture
    g.events.once('shutdown', this.forget);
  }

  private forget = (): void => { this.g.textures.remove(this.tex); };

  /** q: how much of the warning is behind; at 0 and from 1 on there is nothing to see. */
  show(q: number, time: number): void {
    const on = q > 0 && q < 1, step = Math.floor(time * RATE);
    this.image.setVisible(on);
    if (!on || step === this.shown) return;
    this.shown = step;
    const { data } = this.picture, { at, depth, along, loss, far } = this, wave = flow(step / RATE, q, 7, 3);
    for (let i = 0; i < at.length; i++) {
      // Two and a half tiles from crest to crest; every crest has a sharp front and a long tail behind it
      const crest = (((along[i] - wave) / 2.5) % 1 + 1) % 1, heat = depth[i] + heatAt(q, along[i] / (far + 1)) * 0.95 + crest * crest * 0.32 - loss[i] - 1.12, o = at[i] * 4;
      const tone = heat > 0 ? RAMP.find(([least]) => heat >= least)! : null;
      if (tone) { data[o] = tone[1]; data[o + 1] = tone[2]; data[o + 2] = tone[3]; }
      data[o + 3] = tone ? tone[4] : 0;
    }
    this.tex.context.putImageData(this.picture, 0, 0);
    this.tex.refresh();
  }

  destroy(): void {
    this.image.destroy();
    this.g.events.off('shutdown', this.forget);
    this.forget();
  }
}
