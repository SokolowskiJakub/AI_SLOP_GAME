import { sfx } from '../core/sfx';
import { SPELLS, type SpellId } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';

/** Rzuca zaklęcie w stronę kursora. Obrażenia przechodzą przez Player.strike, więc łączą się z artefaktami. */
export function castSpell(g: GameScene, id: SpellId, cursor: { x: number; y: number }): void {
  const p = g.player, power = p.spellPower;
  const cos = Math.cos(p.aim), sin = Math.sin(p.aim);
  switch (id) {
    case 'fireball': {
      const s = SPELLS.fireball;
      g.shoot({
        x: p.x + cos * 8, y: p.cy + sin * 8, vx: cos * s.speed, vy: sin * s.speed, fromPlayer: true, look: 'shot-fireball',
        damage: 0, pierce: false, knockback: 0, explode: { damage: s.damage * power, radius: s.radius, knockback: s.knockback },
      });
      sfx.fireball();
      break;
    }
    case 'frost': {
      const s = SPELLS.frost;
      sfx.frost();
      g.fx.nova(p.x, p.cy, 420, 0x9fd8ff);
      for (const e of g.enemies) if (!e.dead) p.strike(e, s.damage * power, Math.atan2(e.cy - p.cy, e.x - p.x), 40, false);
      g.freezeRoom(s.freeze);
      break;
    }
    case 'storm':
      g.startStorm(SPELLS.storm.damage * power);
      break;
    case 'ward':
      p.raiseWard(SPELLS.ward.time);
      sfx.ward();
      g.fx.ring(p.x, p.cy);
      break;
    case 'blink': {
      const s = SPELLS.blink;
      const fromX = p.x, fromY = p.cy;
      const dx = cursor.x - p.x, dy = cursor.y - p.cy, len = Math.hypot(dx, dy) || 1;
      // Szuka najdalszego wolnego miejsca na drodze do kursora; przeszkody można przeskoczyć.
      for (let d = Math.min(len, s.distance); d > 0; d -= 3) {
        const x = p.x + (dx / len) * d, y = p.y + (dy / len) * d;
        // Skok za kamienie mógłby uwięzić bohatera.
        if (g.grid.boxHits(x, y - 3, 4, 3) || !g.reachable(x, y)) continue;
        p.blinkTo(x, y, s.invulnerable);
        break;
      }
      sfx.blink();
      g.fx.burst('violet', fromX, fromY, 22);
      g.fx.nova(fromX, fromY, s.radius, 0x7a49ad);
      for (const e of g.enemiesNear(fromX, fromY, s.radius)) p.strike(e, s.damage * power, Math.atan2(e.cy - fromY, e.x - fromX), 160, true);
      break;
    }
    case 'spirits': {
      const s = SPELLS.spirits;
      sfx.spirits();
      for (let i = 0; i < s.count; i++) {
        const a = p.aim + (i - (s.count - 1) / 2) * 0.9;
        g.shoot({
          x: p.x, y: p.cy, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, fromPlayer: true, look: 'shot-spirit',
          damage: s.damage * power, pierce: false, knockback: 70, homing: s.homing, ghost: true, ignites: true,
        });
      }
      break;
    }
  }
}
