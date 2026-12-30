import { sfx } from '../../core/sfx';
import { ENEMIES } from '../../data/balance';
import { Enemy } from '../Enemy';
import { METAL } from '../Hazards';
import type { Lighting } from '../Lighting';

const C = ENEMIES.meltpot;

/** Spits drops of molten metal around the hero, one after another. Killed, it spills all it has left. */
export class Meltpot extends Enemy {
  get fireproof(): boolean { return true; }

  protected act(dt: number, dist: number): void {
    this.shoot(dt, dist, C, () => {
      const p = this.prey, turn = Math.random() * 6.28, from = { x: this.x + (this.faceLeft ? -8 : 8), y: this.y - 17 };
      // One drop where the hero stands and the others around it
      for (let i = 0; i < C.count; i++) {
        const a = turn + i * 3.14 + (Math.random() - 0.5), far = i ? C.apart : 0, x = p.x + Math.cos(a) * far, y = p.y - 3 + Math.sin(a) * far * 0.8;
        if (i && this.g.grid.solidAt(x, y)) continue;
        this.g.hazards.zone(this.kind, x, y, { ...C.drops, delay: C.drops.delay + i * 0.16 }, METAL, { from });
      }
      this.g.fx.burst('metal', from.x, from.y, 12);
      sfx.potspit();
    });
  }

  protected die(angle: number): void {
    this.g.litter('dead-crucible', this.x, this.y + 2);
    this.g.hazards.zone(this.kind, this.x, this.y - 3, C.spill, METAL);
    super.die(angle);
  }

  light(L: Lighting): void {
    super.light(L);
    L.add(this.x, this.y - 14, 'small', this.state === 'windup' ? 1 : 0.7);
  }
}
