import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { SPELLS, type SpellId } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';
import type { Foe } from './Foe';

/** Whom the Swap would exchange with the hero: whoever they look at comes before whoever is close. */
function swapped(g: GameScene): Foe | undefined {
  const p = g.player;
  const far = (e: Foe) => Math.hypot(e.x - p.x, e.cy - p.cy) / 100 + Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.cy - p.cy, e.x - p.x) - p.aim)) * 2;
  return g.enemiesNear(p.x, p.cy, SPELLS.swap.range).filter((o) => o.vulnerable).sort((a, b) => far(a) - far(b))[0];
}

/** Without anybody to work on, a spell is not cast and keeps its charges. */
export const hasTarget = (g: GameScene, id: SpellId): boolean => g.enemies.length > 0 && (id !== 'swap' || !!swapped(g));

/** Casts a spell where the hero aims; leap: where the Shadow Step goes. Damage goes through Player.strike, so it combines with artifacts. */
export function castSpell(g: GameScene, id: SpellId, leap: { x: number; y: number }): void {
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
      const dx = leap.x - p.x, dy = leap.y - p.cy, len = Math.hypot(dx, dy) || 1;
      // Looks for the furthest free spot on the way; obstacles can be jumped over.
      for (let d = Math.min(len, s.distance); d > 0; d -= 3) {
        const x = p.x + (dx / len) * d, y = p.y + (dy / len) * d;
        // Jumping behind rocks could trap the hero.
        if (!g.canStand(x, y)) continue;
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
    case 'firewall': {
      const s = SPELLS.firewall;
      g.conjured.wall(p.x + cos * s.ahead, p.y - 3 + sin * s.ahead * 0.85, p.aim + Math.PI / 2, s.damage * power);
      break;
    }
    case 'bell': {
      const s = SPELLS.bell;
      sfx.bigbell();
      g.shake('slam');
      g.tollBell(p.x, p.cy);
      g.silenceShots();
      for (const e of g.enemies) {
        if (e.dead) continue;
        if (e.vulnerable) p.strike(e, s.damage * power, Math.atan2(e.cy - p.cy, e.x - p.x), s.knockback, false);
        e.daze(s.stun, s.boss);
      }
      break;
    }
    case 'stoneEye': {
      const x = p.x + cos * 16, y = p.y + sin * 14, free = g.canStand(x, y);
      g.conjured.eye(free ? x : p.x, free ? y : p.y, SPELLS.stoneEye.damage * power);
      break;
    }
    case 'soulChain': g.conjured.chainUp(); break;
    case 'undo': g.conjured.undo(); break;
    case 'hallucination': g.conjured.hallucinate(); break;
    case 'double': g.conjured.copy(SPELLS.double.damage * power); break;
    case 'swap': {
      const s = SPELLS.swap, x0 = p.x, y0 = p.y, e = swapped(g);
      if (!e) break;
      sfx.swap();
      const to = g.footingNear(e.x, e.y);
      p.blinkTo(to.x, to.y, s.invulnerable);
      e.moveTo(x0, y0);
      for (const [x, y] of [[x0, y0 - 8], [to.x, to.y - 8]]) {
        g.fx.flare('swap-ring', x, y, 0.45, { scale: 1.2 });
        g.fx.burst('soul', x, y, 16);
      }
      p.strike(e, s.damage * power, Math.atan2(y0 - to.y, x0 - to.x), 0, true);
      e.daze(s.stun, s.boss);
      break;
    }
  }
}
