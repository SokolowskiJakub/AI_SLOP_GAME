import type Phaser from 'phaser';
import { scaleOf } from '../art/images';
import { DEATH_FRAMES } from '../art/poses';
import { sfx } from '../core/sfx';
import type { WeaponId } from '../data/weapons';
import type { GameScene } from '../scenes/GameScene';
import { ZOOM } from '../view';
import { ROOM_H, ROOM_W } from '../world/grid';
import type { Foe } from './Foe';

/** Times are in seconds since the last blow. */
const DYING = {
  /** Time in the room slows down to this pace within the first moments. */
  pace: 0.1, slowed: 0.3,
  /** The view comes closer by this much. */
  closer: 1.75, near: 1.7,
  /** Torches go out one after another, the furthest one first; every other light fades with them. */
  firstOut: 0.7, lastOut: 1.9,
  /** Then the hero's lamp dies as well, and the eyes of the killer are the last to close. */
  lamp: [2.2, 3], eyes: [3.2, 3.6], end: 3.7,
  /** When the hero begins to fall, and how long every frame of it lasts. */
  fall: 0.12, frame: 0.26,
  /** Artifacts fall off the hero: how long they fly and how many there can be. */
  drop: 0.7, dropped: 10,
} as const;

type Cue = (g: GameScene, x: number, y: number) => void;
const thud: Cue = (g, x, y) => { sfx.slam(); g.shake(0.004, 160); g.fx.burst('dust', x, y, 14); };
const clang: Cue = (g, x, y) => { sfx.catch(); g.fx.burst('spark', x, y, 4); };
/** What is heard and seen with a frame of a death; x is how far in front of the hero it happens, y how high. */
const CUES: Record<WeaponId, { frame: number; x: number; y: number; cue: Cue }[]> = {
  sword: [{ frame: 1, x: 8, y: 0, cue: (g, x, y) => { clang(g, x, y); g.fx.burst('stone', x, y, 6); } }],
  axe: [{ frame: 2, x: 24, y: 0, cue: clang }, { frame: 5, x: 4, y: 0, cue: thud }],
  daggers: [{ frame: 2, x: 26, y: 0, cue: clang }, { frame: 3, x: 0, y: 6, cue: (g, x, y) => { sfx.dodge(); g.fx.burst('violet', x, y, 18); } }],
  spear: [{ frame: 1, x: 10, y: 0, cue: (g, x, y) => { sfx.block(); g.fx.burst('stone', x, y, 6); } }],
  bow: [{ frame: 1, x: 12, y: 24, cue: () => sfx.bow() }, { frame: 3, x: -4, y: 0, cue: thud }, { frame: 6, x: -20, y: 0, cue: (g, x, y) => { sfx.block(); g.fx.burst('dust', x, y, 6); } }],
  crossbow: [{ frame: 1, x: 10, y: 4, cue: () => sfx.fuse() }, { frame: 4, x: 0, y: 10, cue: (g, x, y) => { sfx.explosion(); g.shake(0.012, 320); g.fx.burst('ember', x, y, 30); g.fx.burst('spark', x, y, 14); } }],
  chakram: [{ frame: 1, x: 0, y: 8, cue: () => sfx.chakram() }, { frame: 5, x: 4, y: 0, cue: (g, x, y) => g.fx.burst('dust', x, y, 10) }, { frame: 7, x: 28, y: 0, cue: clang }],
  staff: [{ frame: 1, x: 6, y: 10, cue: (g, x, y) => { sfx.smash(); g.fx.burst('crystal', x, y, 14); } }, { frame: 3, x: -4, y: 24, cue: (g, x, y) => { sfx.spirits(); g.fx.burst('soul', x, y, 12); } }],
  tome: [{ frame: 1, x: 0, y: 14, cue: (g, x, y) => { sfx.dodge(); g.fx.burst('paper', x, y, 12); } }, { frame: 4, x: 0, y: 20, cue: (g, x, y) => { sfx.dodge(); g.fx.burst('paper', x, y, 20); } }],
  orbs: [{ frame: 1, x: -20, y: 0, cue: () => sfx.lightsout() }, { frame: 2, x: 20, y: 0, cue: () => sfx.lightsout() }, { frame: 4, x: 8, y: 0, cue: () => sfx.lightsout() }, { frame: 5, x: 0, y: 14, cue: (g, x, y) => { sfx.chime(); g.fx.burst('violet', x, y, 16); } }],
};

export interface Torch { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; phase: number }

/** Goes from 0 to 1 between two moments, slowly at both ends. */
const ease = (t: number, from: number, to: number): number => { const q = Math.max(0, Math.min(1, (t - from) / (to - from))); return q * q * (3 - 2 * q); };

/** What happens between the last blow and the chronicle: time slows down, the view comes closer and the darkness closes in. */
export class LastMoments {
  t = 0;
  private readonly outAt: { torch: Torch; at: number }[];
  private frame = 0;
  private readonly things: { image: Phaser.GameObjects.Image; x: number; y: number; spin: number }[];

  constructor(private g: GameScene, readonly killer: Foe | null, torches: readonly Torch[]) {
    const far = (torch: Torch) => Math.hypot(torch.sprite.x - g.player.x, torch.sprite.y - g.player.y);
    const step = (DYING.lastOut - DYING.firstOut) / Math.max(1, torches.length - 1);
    this.outAt = [...torches].sort((a, b) => far(b) - far(a)).map((torch, i) => ({ torch, at: DYING.firstOut + i * step }));
    // The drawing of the death shows the hero alone, so everything they wore falls off and lies around
    const worn = [...g.player.artifacts].slice(-DYING.dropped), start = Math.random() * Math.PI * 2;
    this.things = worn.map((id, i) => {
      const a = start + (i / worn.length) * Math.PI * 2, reach = 30 + Math.random() * 14, inside = (v: number, size: number) => Math.max(26, Math.min(size - 20, v));
      return { image: g.add.image(g.player.x, g.player.cy, id).setScale(scaleOf(id) * 0.7), x: inside(g.player.x + Math.cos(a) * reach, ROOM_W), y: inside(g.player.y + Math.sin(a) * reach * 0.6, ROOM_H), spin: (Math.random() - 0.5) * 540 };
    });
    sfx.lastbeat();
  }

  get over(): boolean { return this.t >= DYING.end; }
  /** How fast time goes in the room. */
  get pace(): number { return 1 - (1 - DYING.pace) * ease(this.t, 0, DYING.slowed); }
  /** What is left of the lights in the room, and of the hero's lamp. */
  get light(): number { return 1 - ease(this.t, DYING.firstOut, DYING.lastOut); }
  get lamp(): number { return 1 - ease(this.t, ...DYING.lamp); }
  get eyes(): number { return 1 - ease(this.t, ...DYING.eyes); }

  update(dt: number): void {
    this.t += dt;
    while (this.outAt.length && this.outAt[0].at <= this.t) this.putOut(this.outAt.shift()!.torch);
    this.fall();
    // The hero is in the middle, but the view never leaves the room
    const q = ease(this.t, 0.1, DYING.near), zoom = 1 + (DYING.closer - 1) * q, w = ROOM_W / 2 / zoom, h = ROOM_H / 2 / zoom, { x, cy } = this.g.player;
    const inside = (v: number, half: number, size: number) => Math.max(half, Math.min(size - half, v));
    this.g.cameras.main.setZoom(ZOOM * zoom).centerOn(inside(ROOM_W / 2 + (x - ROOM_W / 2) * q, w, ROOM_W), inside(ROOM_H / 2 + (cy - ROOM_H / 2) * q, h, ROOM_H));
  }

  /** The next frame of the hero's death, and the artifacts on their way to the floor. */
  private fall(): void {
    const { player } = this.g, now = Math.max(0, Math.min(DEATH_FRAMES - 1, Math.floor((this.t - DYING.fall) / DYING.frame)));
    for (; this.frame < now; this.frame++) {
      const side = player.fall(this.frame + 1);
      for (const { frame, x, y, cue } of CUES[player.weapon]) if (frame === this.frame + 1) cue(this.g, player.x + x * side, player.y - y);
    }
    const q = Math.min(1, this.t / DYING.drop);
    for (const { image, x, y, spin } of this.things) {
      const ground = player.y + (y - player.y) * q;
      image.setPosition(player.x + (x - player.x) * q, ground - 6 * (1 - q) - Math.sin(q * Math.PI) * 20).setAngle(spin * (1 - q)).setDepth(ground - 0.5);
    }
  }

  private putOut(torch: Torch): void {
    this.g.torches = this.g.torches.filter((other) => other !== torch);
    torch.sprite.setTexture('torch-out');
    torch.glow.setVisible(false);
    this.g.fx.burst('dust', torch.sprite.x, torch.sprite.y - 14, 6);
    sfx.lightsout();
  }
}
