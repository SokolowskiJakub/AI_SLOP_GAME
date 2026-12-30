import Phaser from 'phaser';
import { ROOM_H, ROOM_W, TILE } from '../../world/grid';
import { Enemy } from '../Enemy';

/** Those who fly over rocks, shelves and pits; only the walls of the room stop them. */
export abstract class Flyer extends Enemy {
  get afloat(): boolean { return true; }
  private height = super.lift;

  step(dx: number, dy: number): boolean {
    const { half } = this.body, x = this.x + dx, y = this.y + dy;
    this.x = Phaser.Math.Clamp(x, TILE + half, ROOM_W - TILE - half);
    this.y = Phaser.Math.Clamp(y, TILE * 2 + 6, ROOM_H - TILE);
    return this.x !== x || this.y !== y;
  }

  protected chase(dt: number, speed: number, sway = 0): void {
    const p = this.prey;
    this.walk(dt, Math.atan2(p.y - this.y, p.x - this.x) + sway, speed);
  }

  /** Whoever loses consciousness falls to the floor. */
  protected get lift(): number { return this.height; }

  protected draw(dt: number): void {
    this.height += ((this.state === 'stun' ? 0 : super.lift) - this.height) * Math.min(1, dt * 9);
    super.draw(dt);
    // Over a shelf it has to be in front of it
    if (this.g.grid.solidAt(this.x, this.y - 3)) this.sprite.setDepth(this.y + TILE * 1.5);
  }
}
