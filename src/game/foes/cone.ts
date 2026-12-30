import Phaser from 'phaser';
import type { Foe } from '../Foe';

/** How far a point lies from the enemy, if it is within a cone in front of it; null outside. */
export function inCone(from: Foe, dir: number, x: number, y: number, reach: number, halfArc: number): number | null {
  const dx = x - from.x, dy = y - from.cy, d = Math.hypot(dx, dy);
  return d < reach && (d < 9 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - dir)) < halfArc + 5 / d) ? d : null;
}

/** Pseudo-random numbers that stay the same for the same streak. */
const of = (i: number, salt: number): number => (Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1;

/** Streaks of hot air that fly away from the enemy; strong: from 0 to 1. */
export function gust(gfx: Phaser.GameObjects.Graphics, from: Foe, dir: number, reach: number, halfArc: number, time: number, strong: number): void {
  for (let i = 0; i < 26; i++) {
    const a = dir + of(i, 1) * halfArc * 0.95, d = 14 + ((time * (190 + 90 * Math.abs(of(i, 2))) + i * 53) % (reach - 14)), long = 9 + 9 * Math.abs(of(i, 3)), fade = Math.sin(Math.min(1, d / reach) * Math.PI);
    const cos = Math.cos(a), sin = Math.sin(a);
    gfx.lineStyle(i % 3 ? 1 : 1.5, i % 4 ? 0xe9dcc8 : 0xffa24a, Math.max(0, strong * fade * 0.6)).lineBetween(from.x + cos * d, from.cy + sin * d, from.x + cos * (d + long), from.cy + sin * (d + long));
  }
}

/** Sparks that shower from the grindstone and fall a little on their way. */
export function sparks(gfx: Phaser.GameObjects.Graphics, x: number, y: number, dir: number, reach: number, halfArc: number, time: number): void {
  gfx.fillStyle(0xff9a3a, 0.1).slice(x, y, reach, dir - halfArc, dir + halfArc, false).fillPath();
  for (let i = 0; i < 46; i++) {
    const lap = time * (2.1 + Math.abs(of(i, 2)) * 1.4) + Math.abs(of(i, 4)), q = lap % 1, n = i + Math.floor(lap) * 46;
    const a = dir + of(n, 1) * halfArc, d = 4 + q * (reach - 4), fall = q * q * 7, cos = Math.cos(a), sin = Math.sin(a), long = 3 + 5 * (1 - q);
    gfx.lineStyle(q < 0.3 ? 1.25 : 1, q < 0.15 ? 0xffffff : q < 0.6 ? 0xffe08a : 0xff8a2e, 1 - q * 0.75).lineBetween(x + cos * d, y + sin * d + fall, x + cos * (d + long), y + sin * (d + long) + fall + 0.8);
  }
}
