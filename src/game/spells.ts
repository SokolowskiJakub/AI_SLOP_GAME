import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { SPELLS, type SpellId } from '../data/spells';
import type { GameScene } from '../scenes/GameScene';
import { ROOM_W } from '../world/grid';
import type { Stand } from './Afterimages';
import type { Foe } from './Foe';

/** Whom the Swap would exchange with the hero: whoever they look at comes before whoever is close. */
function swapped(g: GameScene): Foe | undefined {
  const p = g.player;
  const far = (e: Foe) => Math.hypot(e.x - p.x, e.cy - p.cy) / 100 + Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.cy - p.cy, e.x - p.x) - p.aim)) * 2;
  return g.enemiesNear(p.x, p.cy, SPELLS.swap.range).filter((o) => o.vulnerable).sort((a, b) => far(a) - far(b))[0];
}

/** Whether the spell explodes next to a cracked wall: a fireball where it lands, the others where the hero stands. */
function opensWall(g: GameScene, id: SpellId): boolean {
  const { x, cy, aim } = g.player;
  if (id === 'blink' || id === 'double') return g.nearCrack(x, cy);
  if (id !== 'fireball' || !g.room.crack) return false;
  let far = 8;
  while (far < ROOM_W && !g.grid.stopsShot(x + Math.cos(aim) * far, cy + Math.sin(aim) * far + 5)) far += 4;
  return g.nearCrack(x + Math.cos(aim) * far, cy + Math.sin(aim) * far);
}

/** Without anybody to work on and any wall to open, a spell is not cast and keeps its charges. */
export const hasTarget = (g: GameScene, id: SpellId): boolean => g.enemies.length > 0 ? id !== 'swap' || !!swapped(g) : opensWall(g, id);

/** Casts a spell where the hero aims; leap: where the Shadow Step goes. Damage goes through Player.strike, so it combines with artifacts. */
export function castSpell(g: GameScene, id: SpellId, leap: { x: number; y: number }): void {
  cast(g, id, g.player, g.player.spellPower, leap);
}

/** Ring of Echoes: a ghost of the hero does the same once more, with a share of the power. What cannot be done twice lasts longer instead. */
export function echoSpell(g: GameScene, id: SpellId, from: Stand, share: number): void {
  const p = g.player, power = p.spellPower * share, { x, cy, aim } = from;
  const hit = (radius: number, damage: number, knockback: number) => { for (const e of g.enemiesNear(x, cy, radius)) p.strike(e, damage * power, Math.atan2(e.cy - cy, e.x - x), knockback, true); };
  g.fx.burst('soul', x, cy, 16);
  switch (id) {
    case 'fireball': case 'spirits': return cast(g, id, from, power);
    // A little further than the first one
    case 'firewall': return cast(g, id, { ...from, x: x + Math.cos(aim) * 26, cy: cy + Math.sin(aim) * 22 }, power);
    // On the other side
    case 'stoneEye': return cast(g, id, { ...from, aim: aim + Math.PI }, power);
    case 'frost': g.freezeRoom(SPELLS.frost.freeze * share, true); g.fx.nova(x, cy, 420, 0x9fd8ff); sfx.frost(); return;
    case 'storm': g.startStorm(0, SPELLS.storm.time * share); return;
    case 'ward': p.raiseWard(Math.max(0, p.wardT) + SPELLS.ward.time * share); sfx.ward(); g.fx.ring(p.x, p.cy); return;
    case 'blink': sfx.blink(); g.fx.nova(x, cy, SPELLS.blink.radius, 0x7a49ad); hit(SPELLS.blink.radius, SPELLS.blink.damage, 160); g.breach(x, cy); return;
    case 'bell': case 'swap': {
      const s = SPELLS[id], all = id === 'bell';
      if (all) { sfx.bigbell(); g.tollBell(x, cy); g.shots.silence(); } else g.fx.flare('swap-ring', x, cy, 0.45, { scale: 1.2 });
      hit(all ? 999 : 26, s.damage, all ? SPELLS.bell.knockback : 0);
      for (const e of all ? g.enemies : g.enemiesNear(x, cy, 26)) if (!e.dead) e.daze(s.stun, s.boss);
      return;
    }
    case 'soulChain': case 'double': g.conjured.prolong(id, share); return;
    case 'hallucination': g.conjured.hallucinate(share); return;
  }
}

/** from: whoever casts it, the hero or a ghost. */
function cast(g: GameScene, id: SpellId, from: Stand, power: number, leap = { x: from.x, y: from.cy }): void {
  const p = g.player, feet = from.cy + p.y - p.cy;
  const cos = Math.cos(from.aim), sin = Math.sin(from.aim);
  switch (id) {
    case 'fireball': {
      const s = SPELLS.fireball;
      g.shots.add({
        x: from.x + cos * 8, y: from.cy + sin * 8, vx: cos * s.speed, vy: sin * s.speed, fromPlayer: true, look: 'shot-fireball',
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
      g.breach(fromX, fromY);
      break;
    }
    case 'spirits': {
      const s = SPELLS.spirits;
      sfx.spirits();
      for (let i = 0; i < s.count; i++) {
        const a = from.aim + (i - (s.count - 1) / 2) * 0.9;
        g.shots.add({
          x: from.x, y: from.cy, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, fromPlayer: true, look: 'shot-spirit',
          damage: s.damage * power, pierce: false, knockback: 70, homing: s.homing, ghost: true, ignites: true,
        });
      }
      break;
    }
    case 'firewall': {
      const s = SPELLS.firewall;
      g.conjured.wall(from.x + cos * s.ahead, feet - 3 + sin * s.ahead * 0.85, from.aim + Math.PI / 2, s.damage * power);
      break;
    }
    case 'bell': {
      const s = SPELLS.bell;
      sfx.bigbell();
      g.shake('slam');
      g.tollBell(p.x, p.cy);
      g.shots.silence();
      for (const e of g.enemies) {
        if (e.dead) continue;
        if (e.vulnerable) p.strike(e, s.damage * power, Math.atan2(e.cy - p.cy, e.x - p.x), s.knockback, false);
        e.daze(s.stun, s.boss);
      }
      break;
    }
    case 'stoneEye': {
      const x = from.x + cos * 16, y = feet + sin * 14, free = g.canStand(x, y);
      g.conjured.eye(free ? x : from.x, free ? y : feet, SPELLS.stoneEye.damage * power);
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
