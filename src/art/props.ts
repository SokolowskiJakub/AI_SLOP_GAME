import type Phaser from 'phaser';
import { make, type Ctx } from './canvas';
import { OUTLINE } from './palette';

/** Rysunki wyposażenia komnat. Każdy stoi na dolnej krawędzi, a kafel ma 16 pikseli. */
type Draw = (r: (color: string, x: number, y: number, w: number, h: number) => void, ctx: Ctx) => void;

const STONE = { base: '#5d536a', light: '#857a90', dark: '#3f374a', line: '#332b3e' };
const WOOD = { base: '#7b4f36', light: '#9a6a48', dark: '#4a2f26', line: '#2f1d18' };
const IRON = { base: '#4b5a6b', light: '#8799a6', dark: '#2f3845' };
const GOLD = '#e8a93c';

/** Prostokąt z konturem, jasną górą i ciemnym dołem. */
const block = (r: Parameters<Draw>[0], x: number, y: number, w: number, h: number, c: { base: string; light: string; dark: string }) => {
  r(OUTLINE, x, y, w, h);
  r(c.base, x + 1, y + 1, w - 2, h - 2);
  r(c.light, x + 1, y + 1, w - 2, 1);
  r(c.dark, x + 1, y + h - 3, w - 2, 2);
};
const flame = (r: Parameters<Draw>[0], x: number, y: number) => {
  r('#d0702f', x - 1, y + 1, 3, 3); r(GOLD, x, y, 1, 4); r('#ffe9a3', x, y + 2, 1, 2);
};
const chest = (lid: typeof WOOD, metal: string, open: boolean): Draw => (r) => {
  if (open) {
    block(r, 1, 1, 16, 8, { ...lid, base: lid.dark });
    r('#0b0910', 3, 8, 12, 3);
  } else block(r, 1, 3, 16, 7, lid);
  block(r, 1, 9, 16, 9, lid);
  for (const x of [3, 13]) r(metal, x, open ? 10 : 4, 2, open ? 7 : 13);
  r(metal, 1, 10, 16, 1);
  if (!open) { r(OUTLINE, 7, 9, 4, 5); r(metal, 8, 10, 2, 3); r(OUTLINE, 8, 11, 1, 1); }
};

const DRAW: Record<string, [w: number, h: number, draw: Draw]> = {
  pillar: [16, 27, (r) => {
    r(OUTLINE, 0, 0, 16, 27);
    r('#6d6278', 1, 1, 14, 10); r(STONE.light, 1, 1, 14, 1); r(STONE.light, 1, 1, 1, 10); r('#5a5066', 3, 4, 10, 5);
    r('#4b4257', 1, 12, 14, 14); r(STONE.base, 1, 12, 14, 2);
    r(STONE.line, 1, 18, 14, 1); r(STONE.line, 1, 23, 14, 1); r(STONE.line, 6, 14, 1, 4); r(STONE.line, 10, 19, 1, 4); r(STONE.line, 4, 24, 1, 2);
    r('#5f8449', 2, 22, 2, 1); r('#5f8449', 1, 24, 3, 1); r('#5f8449', 12, 10, 2, 1);
  }],
  broken: [16, 19, (r) => {
    r(OUTLINE, 0, 6, 16, 13); r(OUTLINE, 2, 3, 6, 4); r(OUTLINE, 10, 1, 5, 6);
    r('#4b4257', 1, 8, 14, 10); r(STONE.base, 1, 7, 14, 2); r(STONE.light, 3, 4, 4, 4); r('#6d6278', 11, 2, 3, 6);
    r(STONE.line, 1, 13, 14, 1); r(STONE.line, 7, 9, 1, 4); r(STONE.line, 11, 14, 1, 4); r('#5f8449', 1, 16, 4, 1);
  }],
  statue: [16, 30, (r) => {
    block(r, 1, 22, 14, 8, STONE);
    r(OUTLINE, 3, 6, 10, 17); r(OUTLINE, 5, 1, 6, 6); r(OUTLINE, 4, 3, 8, 6);
    r(STONE.base, 4, 9, 8, 13); r(STONE.light, 5, 3, 5, 2); r(STONE.base, 5, 5, 6, 4); r('#1d1826', 6, 5, 4, 4);
    r(STONE.light, 4, 9, 2, 13); r(STONE.dark, 9, 10, 1, 12); r(STONE.light, 6, 13, 4, 1); r(STONE.dark, 7, 14, 2, 8);
  }],
  sarcophagus: [32, 22, (r) => {
    block(r, 1, 8, 30, 14, { base: '#4b4257', light: STONE.base, dark: STONE.line });
    block(r, 0, 2, 32, 11, { base: '#6d6278', light: '#968ba1', dark: STONE.base });
    r(STONE.dark, 5, 6, 22, 1); r(STONE.dark, 9, 4, 1, 6); r('#968ba1', 13, 5, 10, 3); r(STONE.line, 6, 15, 1, 6); r(STONE.line, 25, 15, 1, 6);
  }],
  shelf: [32, 32, (r) => {
    block(r, 0, 0, 32, 32, WOOD);
    const books = ['#7a1f2b', '#35513a', '#4b5a6b', '#7a49ad', '#93867f', '#8a5a2b'];
    for (let s = 0; s < 3; s++) {
      r('#1d1210', 2, 3 + s * 9, 28, 7); r(WOOD.light, 1, 10 + s * 9, 30, 1);
      for (let i = 0, x = 3; x < 28; i++) { const w = 2 + ((i * 7 + s * 3) % 2), h = 4 + ((i * 5 + s) % 3); if ((i + s * 2) % 6 !== 4) { r(books[(i * 5 + s * 2) % 6], x, 10 + s * 9 - h, w, h); r('rgba(255,255,255,0.18)', x, 10 + s * 9 - h, w, 1); } x += w + (i % 4 === 3 ? 2 : 0); }
    }
  }],
  altar: [32, 26, (r) => {
    block(r, 2, 12, 28, 14, STONE); block(r, 0, 8, 32, 7, { base: '#6d6278', light: '#968ba1', dark: STONE.base });
    r('#7a1f2b', 11, 9, 10, 13); r('#c23a3a', 11, 9, 10, 1); r(GOLD, 15, 12, 2, 6); r(GOLD, 13, 14, 6, 2);
    for (const x of [4, 7, 26]) { r('#efe6d2', x, 5, 2, 5); flame(r, x, 0); }
  }],
  brazier: [16, 24, (r) => {
    r(OUTLINE, 3, 14, 10, 4); r(OUTLINE, 1, 10, 14, 6); r(IRON.base, 2, 11, 12, 4); r(IRON.light, 2, 11, 12, 1); r(IRON.dark, 4, 15, 8, 2);
    for (const x of [3, 7, 11]) { r(OUTLINE, x, 17, 3, 7); r(IRON.base, x + 1, 17, 1, 6); }
    r('#7a1f2b', 3, 9, 10, 2); r('#d0702f', 4, 5, 8, 5); r('#d0702f', 6, 2, 3, 4); r(GOLD, 5, 7, 6, 3); r(GOLD, 7, 4, 2, 4); r('#ffe9a3', 7, 7, 3, 3);
  }],
  barrel: [16, 19, (r) => {
    r(OUTLINE, 2, 1, 12, 18); r(OUTLINE, 1, 4, 14, 12);
    r(WOOD.base, 3, 5, 10, 13); r(WOOD.base, 2, 6, 12, 9); r(WOOD.dark, 3, 2, 10, 3); r(WOOD.light, 4, 2, 8, 1); r(WOOD.light, 4, 6, 1, 11); r(WOOD.dark, 7, 5, 1, 13); r(WOOD.dark, 11, 5, 1, 13);
    r(IRON.base, 2, 7, 12, 1); r(IRON.light, 3, 7, 4, 1); r(IRON.base, 2, 14, 12, 1); r(IRON.light, 3, 14, 4, 1);
  }],
  crate: [16, 19, (r) => {
    block(r, 0, 1, 16, 18, WOOD); r(WOOD.light, 1, 2, 14, 4); r(WOOD.dark, 1, 6, 14, 1); r(WOOD.dark, 5, 2, 1, 4); r(WOOD.dark, 10, 2, 1, 4);
    r(WOOD.dark, 3, 7, 10, 9); r(WOOD.base, 4, 8, 8, 7); for (let i = 0; i < 8; i++) r(WOOD.light, 4 + i, 8 + Math.floor(i * 0.9), 2, 1);
  }],
  jar: [16, 16, (r) => {
    r(OUTLINE, 5, 0, 6, 4); r(OUTLINE, 3, 4, 10, 11); r(OUTLINE, 2, 6, 12, 7); r(OUTLINE, 4, 14, 8, 2);
    r('#a8643f', 4, 5, 8, 9); r('#a8643f', 3, 7, 10, 5); r('#c98a5c', 6, 1, 4, 1); r('#6b3a28', 6, 2, 4, 2); r('#c98a5c', 4, 6, 2, 5); r('#6b3a28', 10, 6, 2, 8); r('#e0b083', 4, 9, 8, 1);
  }],
  keg: [16, 21, (r) => {
    r(OUTLINE, 2, 3, 12, 18); r(OUTLINE, 1, 6, 14, 12);
    r('#8c2b2b', 3, 7, 10, 13); r('#8c2b2b', 2, 8, 12, 9); r('#5a1a20', 3, 4, 10, 3); r('#b94a3f', 4, 8, 1, 11);
    r(IRON.base, 2, 9, 12, 1); r(IRON.base, 2, 17, 12, 1);
    r('#efe6d2', 6, 11, 4, 3); r('#efe6d2', 7, 14, 2, 1); r(OUTLINE, 6, 12, 1, 1); r(OUTLINE, 9, 12, 1, 1);
    r('#c2b6ab', 8, 1, 1, 3); r(GOLD, 8, 0, 1, 1);
  }],
  bones: [16, 12, (r) => {
    r('#241d2d', 1, 9, 14, 3); r('#93867f', 1, 8, 6, 1); r('#c2b6ab', 8, 9, 7, 1); r('#93867f', 3, 10, 9, 1);
    r(OUTLINE, 5, 1, 7, 8); r('#efe6d2', 6, 2, 5, 4); r('#c2b6ab', 7, 6, 3, 2); r(OUTLINE, 7, 4, 1, 2); r(OUTLINE, 9, 4, 1, 2);
  }],
  candles: [16, 14, (r) => {
    r('#2a2333', 2, 12, 12, 2);
    for (const [x, h] of [[3, 5], [7, 8], [11, 4]]) { r(OUTLINE, x - 1, 13 - h, 4, h + 1); r('#efe6d2', x, 13 - h, 2, h); r('#c2b6ab', x + 1, 13 - h, 1, h); flame(r, x, 9 - h); }
  }],
  rubble: [16, 11, (r) => {
    for (const [x, y, w, h] of [[1, 5, 6, 5], [6, 2, 6, 7], [11, 6, 4, 4], [4, 8, 4, 3]]) { r(OUTLINE, x - 1, y - 1, w + 2, h + 2); r(STONE.base, x, y, w, h); r(STONE.light, x, y, w, 1); r(STONE.dark, x, y + h - 1, w, 1); }
  }],
  spikes: [16, 16, (r) => {
    r(OUTLINE, 0, 0, 16, 16); r(IRON.dark, 1, 1, 14, 14); r(IRON.base, 1, 1, 14, 1); r(IRON.base, 1, 1, 1, 14);
    for (let y = 3; y < 15; y += 4) for (let x = 3; x < 15; x += 4) r(OUTLINE, x, y, 2, 2);
  }],
  'spikes-up': [16, 22, (r) => {
    r(OUTLINE, 0, 6, 16, 16); r(IRON.dark, 1, 7, 14, 14);
    for (let y = 9; y < 21; y += 4) for (let x = 3; x < 15; x += 4) { r(OUTLINE, x - 1, y - 6, 3, 8); r(IRON.light, x, y - 5, 1, 6); r('#dbe6e8', x, y - 5, 1, 2); }
  }],
  chest: [18, 19, chest(WOOD, IRON.light, false)],
  'chest-open': [18, 19, chest(WOOD, IRON.light, true)],
  strongbox: [18, 19, chest({ base: '#3f4757', light: '#6b7688', dark: '#2a303d', line: '#1d222c' }, GOLD, false)],
  'strongbox-open': [18, 19, chest({ base: '#3f4757', light: '#6b7688', dark: '#2a303d', line: '#1d222c' }, GOLD, true)],
};

export function createPropTextures(scene: Phaser.Scene): void {
  for (const [key, [w, h, draw]] of Object.entries(DRAW)) {
    if (scene.textures.exists(key)) continue;
    make(scene, key, w, h, (ctx) => draw((color, x, y, rw, rh) => { ctx.fillStyle = color; ctx.fillRect(x, y, rw, rh); }, ctx));
  }
}
