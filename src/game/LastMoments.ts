import type Phaser from 'phaser';
import { sfx } from '../core/sfx';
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
  lamp: [1.9, 2.7], eyes: [2.9, 3.3], end: 3.4,
} as const;

export interface Torch { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; phase: number }

/** Goes from 0 to 1 between two moments, slowly at both ends. */
const ease = (t: number, from: number, to: number): number => { const q = Math.max(0, Math.min(1, (t - from) / (to - from))); return q * q * (3 - 2 * q); };

/** What happens between the last blow and the chronicle: time slows down, the view comes closer and the darkness closes in. */
export class LastMoments {
  t = 0;
  private readonly outAt: { torch: Torch; at: number }[];

  constructor(private g: GameScene, readonly killer: Foe | null, torches: readonly Torch[]) {
    const far = (torch: Torch) => Math.hypot(torch.sprite.x - g.player.x, torch.sprite.y - g.player.y);
    const step = (DYING.lastOut - DYING.firstOut) / Math.max(1, torches.length - 1);
    this.outAt = [...torches].sort((a, b) => far(b) - far(a)).map((torch, i) => ({ torch, at: DYING.firstOut + i * step }));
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
    // The hero is in the middle, but the view never leaves the room
    const q = ease(this.t, 0.1, DYING.near), zoom = 1 + (DYING.closer - 1) * q, w = ROOM_W / 2 / zoom, h = ROOM_H / 2 / zoom, { x, cy } = this.g.player;
    const inside = (v: number, half: number, size: number) => Math.max(half, Math.min(size - half, v));
    this.g.cameras.main.setZoom(ZOOM * zoom).centerOn(inside(ROOM_W / 2 + (x - ROOM_W / 2) * q, w, ROOM_W), inside(ROOM_H / 2 + (cy - ROOM_H / 2) * q, h, ROOM_H));
  }

  private putOut(torch: Torch): void {
    this.g.torches = this.g.torches.filter((other) => other !== torch);
    torch.sprite.setTexture('torch-out');
    torch.glow.setVisible(false);
    this.g.fx.burst('dust', torch.sprite.x, torch.sprite.y - 14, 6);
    sfx.lightsout();
  }
}
