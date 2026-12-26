import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ART, ON_TAKE, type ArtifactId } from '../data/artifacts';
import { ENEMIES, PLAYER, VISION } from '../data/balance';
import { MOODS, START_BOMBS } from '../data/props';
import { SPELLS, SPELL_SLOTS, type SpellId } from '../data/spells';
import { UPGRADES, xpToNext, type UpgradeId } from '../data/upgrades';
import { T } from '../i18n';
import { HEROES } from '../data/heroes';
import { WEAPONS, type BowWeapon, type ChakramWeapon, type CrossbowWeapon, type MeleeWeapon, type OrbsWeapon, type StaffWeapon, type Swing, type TomeWeapon, type Weapon, type WeaponId } from '../data/weapons';
import { Chakram, Orbs, Runes, type Arm } from './arms';
import type { Foe } from './Foe';
import { Imp } from './Imp';
import { castSpell } from './spells';
import { scaleOf } from '../art/images';
import { flash } from './Fx';
import type { GameScene, Shot } from '../scenes/GameScene';

export interface PlayerInput {
  mx: number; my: number;
  aimX: number; aimY: number;
  attackPressed: boolean; attackHeld: boolean;
  dodgePressed: boolean;
  /** Number of the pressed spell slot (0 = Q, 1 = E) or null. */
  spellPressed: number | null;
}

/** The position (x, y) is the point at the feet; the body centre is 7 pixels higher. */
export class Player {
  x = 240;
  y = 132;
  maxHp: number;
  hp: number;
  level = 1;
  xp = 0;
  /** Level-ups waiting for an upgrade choice. */
  pendingLevels = 0;
  readonly upgrades = new Map<UpgradeId, number>();
  readonly artifacts = new Set<ArtifactId>();
  /** Guardian's Skull: protection from one hit. */
  shield = false;
  readonly spells: (SpellId | null)[] = new Array(SPELL_SLOTS).fill(null);
  /** Collected charges; a full set is SPELLS[id].rooms. */
  readonly spellCharge: number[] = new Array(SPELL_SLOTS).fill(0);
  keys = 0;
  bombs = START_BOMBS;
  coins = 0;
  /** Armor in half hearts; takes hits before health does. */
  armor = 0;
  /** Soul Ward: how many more seconds it waits for a hit. */
  wardT = 0;
  /** Caught in a web: slower until it ends or until a dodge. */
  private snareT = 0;
  private threads: Phaser.GameObjects.Image;
  aim = 0;
  charge = 0;
  charging = false;
  dodgeCooldown = 0;
  dead = false;
  /** Multipliers from items and upgrades; 1 = base value. */
  readonly mods = { damage: 1, attackSpeed: 1,
    /** Range of swings, speed of shots, size of runes and circles. */
    reach: 1,
    spellPower: 1, freeCast: 0, moveSpeed: 1, dodgeWait: 1, vision: 1, dropChance: 0,
    /** Armor halves received at the start of every floor. */
    floorArmor: 0 };

  private vx = 0; private vy = 0;
  private kx = 0; private ky = 0;
  private dodgeT = 0; private dodgeX = 0; private dodgeY = 0; private dodgeBuffer = 0;
  private invulnerable = 0;
  private attackCooldown = 0;
  private attackBuffer = 0;
  private combo = 0; private comboTimer = 0;
  private swingT = 0; private swingSide = 1; private swingHits = new Set<object>();
  private swing: Swing = WEAPONS.sword.combo[0];
  private delayT = 0;
  private cursor = { x: 0, y: 0 };
  private spellBuffer: { slot: number; t: number } | null = null;
  /** Spells whose last cast was free: the next one always uses charges. */
  private wasFree = [false, false];
  private swingPower = 1;
  private hitCount = 0;
  /** Hits counted by Titan Gauntlet and Frozen Shard. */
  private fistCount = 0; private chillCount = 0;
  /** Artifacts that were used up, so they are not offered again. */
  readonly spent = new Set<ArtifactId>();
  /** Broken Crown: extra damage collected since the last hit taken. */
  pride = 0;
  /** Cracked Hourglass: seconds for which enemies stay slow. */
  slowT = 0;
  /** Mirror Shield: seconds until it is ready again. */
  private mirrorT = 0;
  private candleT = 0; private candleGlow: Phaser.GameObjects.Image | null = null;
  private roomsCleared = 0;
  private imp: Imp | null = null;
  /** Staff bolts since the last heavy one. */
  private bolts = 0;
  private vengeanceT = 0; private featherT = 0;
  private thornsHits = new Set<object>();
  private cooldownFull = 1; private dodgeFull = 1;
  private anim = 0; private ghostT = 0; private flashT = 0; private stepT = 0;

  readonly sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private held: Phaser.GameObjects.Image;
  private nocked: Phaser.GameObjects.Image;
  /** A weapon that acts outside the hand: chakram, runes or orbs. */
  readonly arm: Arm | null = null;

  /** The weapon decides who the hero is (data/heroes.ts). */
  constructor(private g: GameScene, readonly weapon: WeaponId) {
    const hero = HEROES[weapon], w: Weapon = WEAPONS[weapon], m = this.mods;
    this.maxHp = this.hp = hero.hp;
    this.armor = hero.armor ?? 0;
    this.keys = hero.keys ?? 0;
    this.bombs = hero.bombs ?? START_BOMBS;
    m.moveSpeed = hero.moveSpeed ?? 1;
    m.dodgeWait = hero.dodgeWait ?? 1;
    m.vision = hero.vision ?? 1;
    m.dropChance = hero.dropChance ?? 0;
    if (hero.spell) this.learn(hero.spell, 0);
    if (w.kind === 'chakram') this.arm = new Chakram(g, this, w);
    else if (w.kind === 'tome') this.arm = new Runes(g, this, w);
    else if (w.kind === 'orbs') this.arm = new Orbs(g, this, w);

    this.shadow = g.add.image(0, 0, 'shadow').setDepth(6);
    this.sprite = g.add.image(0, 0, `hero-${weapon}`, 'f0');
    this.threads = g.add.image(0, 0, 'web-net', 'f1').setScale(scaleOf('web-net') * 0.5).setAngle(-90).setVisible(false);
    this.held = g.add.image(0, 0, weapon).setScale(scaleOf(weapon));
    const ammo = w.kind === 'crossbow' ? 'bolt' : 'arrow';
    this.nocked = g.add.image(0, 0, ammo).setScale(scaleOf(ammo)).setVisible(false);
  }

  get cy(): number { return this.y - 7; }
  /** Readiness of the weapon in hand: 0 right after an attack, 1 when it can attack again. */
  get attackReady(): number { return Math.min(this.arm?.ready ?? 1, Phaser.Math.Clamp(1 - this.attackCooldown / this.cooldownFull, 0, 1)); }
  /** How many times faster than normal the hero attacks. */
  get pace(): number { return this.mods.attackSpeed * (this.has('breath') && this.hp <= ART.breathHp ? 1 + ART.breathSpeed : 1); }
  /** Whether the spell in this slot has all its charges. */
  spellReady(slot: number): boolean {
    const id = this.spells[slot];
    return id !== null && this.spellCharge[slot] >= SPELLS[id].rooms;
  }
  /** Spell power: upgrades and the staff. */
  get spellPower(): number { return this.mods.spellPower + (this.weapon === 'staff' ? WEAPONS.staff.spellPower : 0); }
  get dodgeReady(): number { return Phaser.Math.Clamp(1 - this.dodgeCooldown / this.dodgeFull, 0, 1); }
  get visionRadius(): number { return VISION.radius * this.mods.vision * MOODS[this.g.room.mood].vision; }
  get dodging(): boolean { return this.dodgeT > 0; }

  has(artifact: ArtifactId): boolean { return this.artifacts.has(artifact); }

  heal(halves: number): void { this.hp = Math.min(this.maxHp, this.hp + halves); }
  /** There can never be more armor than hearts. */
  addArmor(halves: number): void { this.armor = Math.min(this.maxHp, this.armor + halves); }

  gainXp(amount: number): void {
    this.xp += amount;
    while (this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      this.pendingLevels++;
      sfx.levelup();
      this.g.fx.burst('ember', this.x, this.cy, 26);
      this.g.fx.ring(this.x, this.cy);
    }
  }

  takeUpgrade(id: UpgradeId): void {
    this.upgrades.set(id, (this.upgrades.get(id) ?? 0) + 1);
    UPGRADES[id].apply(this);
  }

  takeArtifact(id: ArtifactId): void {
    this.artifacts.add(id);
    ON_TAKE[id]?.(this);
  }

  /** Raven Feather boosts one attack: the whole swing or the whole shot. */
  private spendFeather(): number {
    if (this.featherT <= 0) return 1;
    this.featherT = 0;
    this.g.fx.burst('violet', this.x, this.cy, 10);
    return 2;
  }

  /** Every hit dealt by the hero goes through here, so this is where artifacts work. */
  strike(e: Foe, damage: number, angle: number, knockback: number, heavy: boolean, ignites = heavy, sly = false): void {
    let power = 1 + this.pride;
    if (this.vengeanceT > 0) power += ART.vengeanceBonus;
    if (this.has('eye') && Math.hypot(e.x - this.x, e.cy - this.cy) > this.visionRadius) power += ART.eyeBonus;
    if (this.has('bile')) e.poison();
    if (this.has('ember') && ignites) e.ignite();
    if (this.has('gauntlet')) {
      knockback *= ART.gauntletThrow;
      if (++this.fistCount % ART.gauntletEvery === 0) heavy = true;
    }
    e.hurt(damage * power, angle, knockback, heavy, sly);
    if (this.has('icicle') && !e.dead && ++this.chillCount % ART.icicleEvery === 0) { e.freeze(ART.icicleTime); this.g.fx.burst('crystal', e.x, e.cy, 10); }
    if (this.has('hood') && !e.dead && e.vulnerable && e !== this.g.boss && e.hp < e.maxHp * ART.hoodShare) { sfx.crit(); e.drain(e.hp, '#ff6a5a', 'blood'); }
    if (this.has('spark') && ++this.hitCount % ART.sparkEvery === 0) this.g.chainSpark(e);
  }

  /** Learns a spell in the given slot and returns the one that was there. A new spell comes fully charged. */
  learn(spell: SpellId, slot: number, charge: number = SPELLS[spell].rooms): SpellId | null {
    const old = this.spells[slot];
    this.spells[slot] = spell;
    this.wasFree[slot] = false;
    this.spellCharge[slot] = charge;
    return old;
  }

  /** After every fight: charges for spells and what artifacts add to that. */
  roomCleared(): void {
    this.chargeSpells();
    if (this.has('echo')) this.chargeSpells();
    if (this.has('chainmail') && ++this.roomsCleared % ART.chainEvery === 0 && this.armor < this.maxHp) {
      this.addArmor(1);
      sfx.armorUp();
      this.g.fx.burst('spark', this.x, this.cy, 14);
    }
  }

  /** Mirror Shield throws a shot back, once in a while. */
  mirrors(): boolean {
    if (!this.has('mirror') || this.mirrorT > 0 || this.dodging || this.dead) return false;
    this.mirrorT = ART.mirrorEvery;
    return true;
  }

  /** A cleared room adds one charge to every spell. */
  chargeSpells(): void {
    let ready = false;
    this.spells.forEach((id, i) => {
      if (!id || this.spellCharge[i] >= SPELLS[id].rooms) return;
      this.spellCharge[i]++;
      ready ||= this.spellReady(i);
    });
    if (ready) sfx.ready();
  }

  snare(time: number): void { if (!this.dodging && !this.has('ironBoots')) this.snareT = Math.max(this.snareT, time); }

  /** Caught by a web thrown straight at the hero. */
  tangle(time: number): void {
    this.kx = this.ky = 0;
    this.snare(time);
  }

  raiseWard(time: number): void { this.wardT = time; }

  blinkTo(x: number, y: number, invulnerable: number): void {
    this.g.fx.ghost(this.sprite);
    this.x = x;
    this.y = y;
    this.invulnerable = Math.max(this.invulnerable, invulnerable);
    this.g.fx.burst('violet', this.x, this.cy, 14);
  }

  private cancelAttack(): void {
    this.charging = false;
    this.charge = 0;
    this.swingT = 0;
    this.delayT = 0;
  }

  update(dt: number, input: PlayerInput): void {
    this.invulnerable -= dt;
    this.dodgeCooldown -= dt;
    this.vengeanceT -= dt;
    this.featherT -= dt;
    this.wardT -= dt;
    this.snareT -= dt;
    this.slowT -= dt;
    this.attackCooldown -= dt;
    this.updateCharms(dt);
    this.cursor.x = input.aimX;
    this.cursor.y = input.aimY;
    this.attackBuffer = input.attackPressed ? 0.16 : this.attackBuffer - dt;
    this.dodgeBuffer = input.dodgePressed ? 0.15 : this.dodgeBuffer - dt;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    if (this.swingT <= 0) this.aim = Math.atan2(input.aimY - this.cy, input.aimX - this.x);

    if (this.dodgeBuffer > 0 && this.dodgeCooldown <= 0 && this.dodgeT <= 0) this.startDodge(input);

    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      this.step(this.dodgeX * PLAYER.dodgeSpeed * dt, this.dodgeY * PLAYER.dodgeSpeed * dt);
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghostT = 0.035; this.g.fx.ghost(this.sprite); }
      if (this.has('thorns'))
        for (const e of this.g.enemies) {
          if (e.dead || this.thornsHits.has(e) || Math.hypot(e.x - this.x, e.cy - this.cy) > e.radius + 9) continue;
          this.thornsHits.add(e);
          this.strike(e, ART.thornsDamage, Math.atan2(this.dodgeY, this.dodgeX), 90, false);
        }
      if (this.dodgeT <= 0) {
        this.vx = this.dodgeX * PLAYER.speed;
        this.vy = this.dodgeY * PLAYER.speed;
        if (this.has('feather')) this.featherT = ART.featherTime;
      }
    } else {
      const len = Math.hypot(input.mx, input.my) || 1;
      let speed = PLAYER.speed * this.mods.moveSpeed;
      if (this.charging) speed *= WEAPONS.bow.slowWhileCharging;
      if (this.swingT > 0 || this.delayT > 0) speed *= 0.6;
      if (this.snareT > 0) speed *= ENEMIES.weaver.web.slow;
      const k = Math.min(1, dt * 18);
      this.vx += ((input.mx / len) * speed - this.vx) * k;
      this.vy += ((input.my / len) * speed - this.vy) * k;
      this.step((this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      this.updateSpells(dt, input);
      this.attack(dt, input, WEAPONS[this.weapon]);
    }
    const decay = Math.exp(-dt * 11);
    this.kx *= decay;
    this.ky *= decay;
    if (this.swingT > 0) { this.swingT -= dt; this.sweep(); }
    this.arm?.update(dt);
    this.draw(dt);
  }

  /** Artifacts that act on their own. */
  private updateCharms(dt: number): void {
    if (this.has('mirror') && this.mirrorT > 0 && (this.mirrorT -= dt) <= 0) { sfx.ready(); this.g.fx.burst('spark', this.x, this.cy, 12); }
    if (this.has('imp')) (this.imp ??= new Imp(this.g, this)).update(dt);
    if (!this.has('candle')) return;
    this.candleGlow ??= this.g.add.image(0, 0, 'glow').setTint(0x4fae6a).setBlendMode(Phaser.BlendModes.ADD).setDepth(5).setScale((ART.candleRange * 2) / 96);
    this.candleGlow.setPosition(this.x, this.y - 2).setAlpha(0.3 + Math.sin(this.anim * 2) * 0.05);
    this.candleT -= dt;
    if (this.candleT > 0) return;
    this.candleT = ART.candleEvery;
    for (const e of this.g.enemiesNear(this.x, this.cy, ART.candleRange)) if (!e.dead && e.vulnerable) e.drain(ART.candleDamage, '#8fe0a0', 'soul');
  }

  private attack(dt: number, input: PlayerInput, w: Weapon): void {
    switch (w.kind) {
      case 'melee': return this.updateMelee(dt, input, w);
      case 'bow': return this.updateBow(dt, input, w);
      case 'crossbow': return this.updateCrossbow(dt, input, w);
      case 'staff': return this.updateStaff(input, w);
      case 'chakram': return this.updateChakram(input, w);
      case 'tome': return this.updateTome(input, w);
      case 'orbs': return this.updateOrbs(input, w);
    }
  }

  /** Whether the hero wants to attack and can; starts the cooldown. */
  private begins(input: PlayerInput, cooldown: number): boolean {
    if (this.attackCooldown > 0 || !(input.attackHeld || this.attackBuffer > 0)) return false;
    this.attackBuffer = 0;
    this.attackCooldown = this.cooldownFull = cooldown / this.pace;
    return true;
  }

  private body = { x: 0, y: 0 };
  private feet(): { x: number; y: number } {
    this.body.x = this.x;
    this.body.y = this.y - 3;
    return this.body;
  }

  private step(dx: number, dy: number): void {
    const b = this.feet();
    this.g.grid.move(b, dx, dy, 4, 3);
    this.x = b.x;
    this.y = b.y + 3;
  }

  private startDodge(input: PlayerInput): void {
    let dx = input.mx, dy = input.my;
    if (!dx && !dy) { dx = Math.cos(this.aim); dy = Math.sin(this.aim); }
    const len = Math.hypot(dx, dy);
    this.dodgeX = dx / len;
    this.dodgeY = dy / len;
    this.dodgeT = PLAYER.dodgeTime;
    this.snareT = 0;
    this.dodgeCooldown = this.dodgeFull = PLAYER.dodgeTime + PLAYER.dodgeCooldown * this.mods.dodgeWait;
    this.thornsHits.clear();
    if (this.has('hourglass')) { this.slowT = ART.hourglassTime; this.g.fx.nova(this.x, this.cy, 60, 0x5fe0c4); }
    this.dodgeBuffer = 0;
    this.cancelAttack();
    this.kx = this.ky = 0;
    this.ghostT = 0;
    sfx.dodge();
    this.g.fx.burst('dust', this.x, this.y - 1, 6);
  }

  private updateSpells(dt: number, input: PlayerInput): void {
    if (input.spellPressed !== null) {
      this.spellBuffer = { slot: input.spellPressed, t: 0.2 };
      if (this.g.room.cleared && this.spells[input.spellPressed]) this.g.events.emit('hint', T.hints.spellInFight);
    }
    if (!this.spellBuffer) return;
    const { slot } = this.spellBuffer, id = this.spells[slot];
    // Without enemies the spell does nothing, so nobody wastes charges collected over several rooms.
    if (id && this.spellReady(slot) && this.g.enemies.length) {
      this.spellBuffer = null;
      const free = !this.wasFree[slot] && Math.random() < this.mods.freeCast;
      this.wasFree[slot] = free;
      if (free) this.g.fx.burst('soul', this.x, this.cy, 24);
      else this.spellCharge[slot] = 0;
      castSpell(this.g, id, this.cursor);
    } else if ((this.spellBuffer.t -= dt) <= 0) this.spellBuffer = null;
  }

  private updateMelee(dt: number, input: PlayerInput, w: MeleeWeapon): void {
    if (this.delayT > 0) {
      this.delayT -= dt;
      if (this.delayT <= 0) this.releaseSwing(w);
      return;
    }
    if (this.combo >= w.combo.length) this.combo = 0;
    const next = w.combo[this.combo];
    if (!this.begins(input, next.cooldown)) return;
    this.swing = next;
    this.combo = (this.combo + 1) % w.combo.length;
    this.comboTimer = this.swing.cooldown + w.comboReset;
    this.swingPower = this.mods.damage * this.spendFeather();
    this.delayT = w.delay;
    if (w.delay === 0) this.releaseSwing(w);
  }

  private releaseSwing(w: MeleeWeapon): void {
    const cos = Math.cos(this.aim), sin = Math.sin(this.aim), { heavy, lunge } = this.swing;
    this.swingT = w.active;
    this.swingSide = -this.swingSide;
    this.swingHits.clear();
    this.kx += cos * lunge;
    this.ky += sin * lunge;
    if (w.thrust) this.g.fx.thrust(this.x + cos * 6, this.cy + sin * 6, this.aim, (w.range * this.mods.reach + 4) / 56, heavy ? 1.5 : 1);
    else {
      const look = this.weapon === 'axe' ? 'slash-wide' : this.weapon === 'daggers' ? 'slash-small' : 'slash';
      this.g.fx.slash(this.x + cos * 2, this.cy + sin * 2, this.aim, this.swingSide < 0, (w.range * this.mods.reach + (heavy ? 5 : 1)) / 32.5, look);
    }
    if (this.weapon === 'axe') sfx.axe();
    else if (this.weapon === 'daggers') sfx.dagger();
    else if (this.weapon === 'spear') sfx.spear();
    else if (heavy) sfx.heavy();
    else sfx.swing();
  }

  private inSwing(w: MeleeWeapon, x: number, y: number, radius: number): boolean {
    const dx = x - this.x, dy = y - this.cy;
    const d = Math.hypot(dx, dy), range = w.range * this.mods.reach;
    if (w.thrust) {
      const along = dx * Math.cos(this.aim) + dy * Math.sin(this.aim), across = Math.abs(dy * Math.cos(this.aim) - dx * Math.sin(this.aim));
      return along > -4 && along < range + radius && across < w.thrust + radius;
    }
    if (d > range + (this.swing.heavy ? 5 : 0) + radius) return false;
    return d < 11 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.aim)) < w.halfArc + radius / d;
  }

  private sweep(): void {
    const w: Weapon = WEAPONS[this.weapon];
    if (w.kind !== 'melee') return;
    this.g.props.strike((x, y, radius) => this.inSwing(w, x, y, radius));
    for (const e of this.g.enemies) {
      if (this.swingHits.has(e) || !e.vulnerable || !this.inSwing(w, e.x, e.cy, e.radius)) continue;
      this.swingHits.add(e);
      const ambush = w.ambush && e.exposed ? w.ambush : 1;
      if (ambush > 1) this.g.fx.burst('spark', e.x, e.cy, 8);
      this.strike(e, this.swing.damage * this.swingPower * ambush, Math.atan2(e.cy - this.cy, e.x - this.x), this.swing.knockback, this.swing.heavy, this.swing.heavy || this.swing.sly, this.swing.sly);
    }
    this.g.parry((x, y) => this.inSwing(w, x, y, 5));
  }

  /** Fires a shot; Triple String adds two weaker ones on the sides. */
  private volley(speed: number, damage: number, shot: Pick<Shot, 'pierce' | 'knockback'> & Partial<Shot>): void {
    const total = damage * this.mods.damage * this.spendFeather();
    for (const side of this.has('split') ? [0, -1, 1] : [0]) {
      const a = this.aim + side * ART.splitAngle;
      this.g.shoot({
        ...shot, fromPlayer: true, x: this.x + Math.cos(this.aim) * 7, y: this.cy + Math.sin(this.aim) * 7,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, damage: side ? total * ART.splitDamage : total,
      });
    }
  }

  private recoil(force: number): void {
    this.kx -= Math.cos(this.aim) * force;
    this.ky -= Math.sin(this.aim) * force;
  }

  private updateStaff(input: PlayerInput, w: StaffWeapon): void {
    if (!this.begins(input, w.cooldown)) return;
    const heavy = ++this.bolts % w.every === 0;
    this.volley(w.speed, w.damage * (heavy ? w.surge : 1), { pierce: false, heavy, knockback: heavy ? 140 : 25, homing: w.homing, life: w.life * this.mods.reach, look: heavy ? 'shot-surge' : 'shot-bolt' });
    this.recoil(heavy ? 60 : 25);
    sfx.staff();
  }

  private updateCrossbow(dt: number, input: PlayerInput, w: CrossbowWeapon): void {
    // The click of a loaded weapon tells when to shoot without looking at the bar.
    if (this.attackCooldown <= 0 && this.attackCooldown > -dt) sfx.reload();
    if (!this.begins(input, w.cooldown)) return;
    this.volley(w.speed * this.mods.reach, w.damage, { pierce: true, knockback: w.knockback, look: 'bolt' });
    this.recoil(130);
    this.g.shake(0.003, 90);
    this.g.fx.burst('dust', this.x + Math.cos(this.aim) * 12, this.cy + Math.sin(this.aim) * 12, 6);
    sfx.crossbow();
  }

  private updateChakram(input: PlayerInput, w: ChakramWeapon): void {
    const arm = this.arm as Chakram;
    if (!arm.away && this.begins(input, w.cooldown)) arm.throw(this.aim, this.mods.damage * this.spendFeather());
  }

  /** The chakram is back in hand; the next throw needs a moment. */
  caught(cooldown: number): void {
    this.attackCooldown = this.cooldownFull = cooldown / this.pace;
  }

  private updateTome(input: PlayerInput, w: TomeWeapon): void {
    if (this.begins(input, w.cooldown)) (this.arm as Runes).lay(input.aimX, input.aimY, this.mods.damage * this.spendFeather());
  }

  private updateOrbs(input: PlayerInput, w: OrbsWeapon): void {
    if (this.arm!.ready > 0 && this.begins(input, w.cooldown)) (this.arm as Orbs).send(input.aimX, input.aimY, this.mods.damage * this.spendFeather());
  }

  private updateBow(dt: number, input: PlayerInput, w: BowWeapon): void {
    if (!this.charging) {
      if (this.attackCooldown <= 0 && (input.attackHeld || this.attackBuffer > 0)) {
        this.charging = true;
        this.charge = 0;
        this.attackBuffer = 0;
      } else return;
    }
    if (input.attackHeld) {
      const before = this.charge;
      this.charge = Math.min(1, this.charge + (dt * this.pace) / w.chargeTime);
      if (this.charge === 1 && before < 1) {
        sfx.charged();
        this.g.fx.burst('spark', this.x + Math.cos(this.aim) * 12, this.cy + Math.sin(this.aim) * 12, 5);
      }
      return;
    }
    const q = this.charge;
    this.volley((w.minSpeed + (w.maxSpeed - w.minSpeed) * q) * this.mods.reach, w.minDamage + (w.maxDamage - w.minDamage) * q, { pierce: q >= 1, knockback: 60 + q * 130 });
    this.recoil(40 * q);
    this.charging = false;
    this.charge = 0;
    this.attackCooldown = this.cooldownFull = w.cooldown / this.pace;
    sfx.bow();
  }

  /** Returns false when the hit did not land (dodge or brief invulnerability). */
  hurt(damage: number, fromX: number, fromY: number): boolean {
    if (this.dead || this.dodgeT > 0 || this.invulnerable > 0 || this.g.finished) return false;
    if (this.wardT > 0 || this.shield) {
      if (this.wardT > 0) this.burstWard();
      else this.shield = false;
      this.invulnerable = 0.6;
      sfx.block();
      this.g.fx.burst('spark', this.x, this.cy, 16);
      this.g.fx.ring(this.x, this.cy);
      this.g.freeze(0.06);
      return true;
    }
    if (this.has('glass')) damage += ART.glassHurt;
    this.pride = 0;
    const soaked = Math.min(this.armor, damage), lost = damage - soaked;
    this.armor -= soaked;
    this.hp = Math.max(0, this.hp - lost);
    if (this.has('vengeance')) this.vengeanceT = ART.vengeanceTime;
    this.g.stats.damage += lost;
    this.invulnerable = PLAYER.hurtInvulnerable;
    this.flashT = 0.12;
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    this.kx = Math.cos(a) * 210;
    this.ky = Math.sin(a) * 210;
    this.charging = false;
    this.charge = 0;
    this.delayT = 0;
    if (soaked) { sfx.armor(); this.g.fx.burst('spark', this.x, this.cy, 14); }
    if (lost) { sfx.hurt(); this.g.fx.burst('blood', this.x, this.cy, 14); }
    this.g.freeze(0.08);
    this.g.shake(0.007, 170);
    this.g.events.emit('player-hurt');
    if (this.hp === 0 && !this.wakeAgain()) this.die();
    return true;
  }

  /** Soul Ward takes the hit and pushes enemies away. */
  private burstWard(): void {
    const w = SPELLS.ward;
    this.g.fx.nova(this.x, this.cy, w.radius, 0x5fe0c4);
    for (const e of this.g.enemiesNear(this.x, this.cy, w.radius)) this.strike(e, w.damage * this.spellPower, Math.atan2(e.cy - this.cy, e.x - this.x), w.knockback, true);
  }

  /** The Spare Soul saves the hero once and is gone. */
  private wakeAgain(): boolean {
    if (!this.has('soulJar')) return false;
    this.artifacts.delete('soulJar');
    this.spent.add('soulJar');
    this.hp = Math.ceil(this.maxHp / 2);
    this.invulnerable = 2;
    sfx.levelup();
    this.g.fx.nova(this.x, this.cy, 90, 0x5fe0c4);
    this.g.fx.burst('soul', this.x, this.cy, 40);
    for (const e of this.g.enemiesNear(this.x, this.cy, 90)) e.hurt(1, Math.atan2(e.cy - this.cy, e.x - this.x), 320, true);
    this.g.events.emit('hint', T.hints.soulJar);
    return true;
  }

  private die(): void {
    this.dead = true;
    this.imp?.destroy();
    this.candleGlow?.setVisible(false);
    this.held.setVisible(false);
    this.nocked.setVisible(false);
    this.arm?.clear();
    flash(this.sprite, null);
    this.sprite.setAlpha(1);
    this.g.tweens.add({ targets: this.sprite, angle: this.sprite.flipX ? -90 : 90, y: this.y - 3, duration: 380, ease: 'Bounce.easeOut' });
    this.g.fx.burst('blood', this.x, this.cy, 30);
    this.g.onPlayerDead();
  }

  placeAt(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.vx = this.vy = this.kx = this.ky = 0;
    this.dodgeT = 0;
    this.cancelAttack();
    this.arm?.clear();
    this.draw(0);
  }

  /** Frame of the drawing: standing, two steps, wind-up, attack or roll. */
  private pose(moving: boolean): number {
    if (this.dodgeT > 0) return 5;
    if (this.delayT > 0 || this.charging) return 3;
    if (this.swingT > 0 || (this.attackCooldown > 0 && this.attackReady < 0.3)) return 4;
    return moving ? [1, 0, 2, 0][Math.floor(this.anim) % 4] : 0;
  }

  draw(dt: number): void {
    const moving = Math.hypot(this.vx, this.vy) > 18, rolling = this.dodgeT > 0, size = scaleOf(this.sprite.texture.key);
    this.anim += dt * (moving ? 9 : 2.2);
    const left = rolling ? this.dodgeX < 0 : Math.cos(this.aim) < 0;
    this.flashT -= dt;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : null);
    const blink = this.invulnerable > 0 && this.dodgeT <= 0 && Math.floor(this.invulnerable * 16) % 2 === 0;
    const hop = moving && !rolling ? Math.abs(Math.sin(this.anim * 1.57)) * 1.2 : 0, breath = moving ? 0 : Math.sin(this.anim * 1.4) * 0.018;
    this.sprite.setFrame(`f${this.pose(moving)}`).setFlipX(left).setDepth(this.y).setAlpha(blink ? 0.35 : 1).setScale(size, size * (1 + breath));
    // The roll turns around the middle of the ball, every other pose stands on its feet
    if (rolling) this.sprite.setOrigin(0.5, 0.66).setPosition(this.x, this.y - 7).setAngle((1 - this.dodgeT / PLAYER.dodgeTime) * (left ? -330 : 330));
    else this.sprite.setOrigin(0.5, 1).setPosition(this.x, this.y + 1 - hop).setAngle(0);
    this.shadow.setPosition(this.x, this.y);
    this.threads.setPosition(this.x, this.y - 1).setDepth(this.y + 0.2).setVisible(this.snareT > 0);
    if (moving && dt > 0) {
      this.stepT -= dt;
      if (this.stepT <= 0) { this.stepT = 0.3; this.g.fx.burst('dust', this.x, this.y, 1); }
    }

    this.drawHeld(WEAPONS[this.weapon], this.dodgeT <= 0);
  }

  /** The weapon in hand. Hands of the drawing are slightly above the body centre used in fights. */
  private drawHeld(w: Weapon, show: boolean): void {
    const cos = Math.cos(this.aim), sin = Math.sin(this.aim), hand = this.cy - 1, held = this.held;
    if (this.featherT > 0) held.setTint(0xc79bf0); else if (this.vengeanceT > 0) held.setTint(0xff7a6a); else held.clearTint();
    held.setVisible(show).setDepth(this.y + (sin < -0.35 ? -0.5 : 0.5));
    this.nocked.setVisible(false);
    switch (w.kind) {
      case 'melee': {
        if (w.thrust) {
          // The spear points at the cursor, pulls back before a thrust and shoots forward
          const push = this.swingT > 0 ? 15 : this.delayT > 0 ? -7 : 0;
          held.setOrigin(0.35, 0.5).setPosition(this.x + cos * (3 + push), hand + sin * (3 + push)).setRotation(this.aim);
          break;
        }
        const wide = this.weapon === 'axe' ? 1.75 : 1.25;
        const since = 1 - Math.max(0, this.swingT) / w.active;
        const windup = this.delayT > 0 ? 0.35 : 0;
        const angle = this.swingT > 0 ? this.aim - this.swingSide * wide + this.swingSide * 2 * wide * since : this.aim + this.swingSide * (wide + windup);
        held.setOrigin(0.18, 0.5).setPosition(this.x + Math.cos(angle) * 6, hand + Math.sin(angle) * 5).setRotation(angle).setFlipY(this.swingSide < 0);
        break;
      }
      case 'staff': {
        const kick = this.attackReady < 0.25 ? 3 : 0;
        held.setOrigin(0.45, 0.5).setPosition(this.x + cos * (7 - kick), hand + sin * (6 - kick)).setRotation(this.aim);
        break;
      }
      case 'crossbow': {
        // Tilted towards the ground while it is being wound up
        const loaded = this.attackCooldown <= 0, kick = this.attackReady < 0.12 ? 4 : 0, tilt = loaded ? 0 : (cos < 0 ? -0.35 : 0.35);
        const x = this.x + cos * (8 - kick), y = hand + sin * (7 - kick);
        held.setOrigin(0.4, 0.5).setPosition(x, y).setRotation(this.aim + tilt).setFlipY(cos < 0);
        this.nocked.setVisible(show && loaded).setPosition(x + cos * 2, y + sin * 2).setRotation(this.aim).setDepth(held.depth + 0.1);
        break;
      }
      case 'chakram':
        held.setVisible(show && this.arm!.ready > 0).setPosition(this.x + cos * 8, hand + sin * 6);
        break;
      case 'tome': {
        // The book floats at the hero's side and jumps when a rune is laid
        const hop = this.attackReady < 0.3 ? 2 : 0;
        held.setPosition(this.x + (cos < 0 ? -9 : 9), hand + 1 - hop + Math.sin(this.anim * 0.8)).setFlipX(cos < 0);
        break;
      }
      case 'orbs':
        held.setVisible(false);
        break;
      case 'bow': {
        const jitter = this.charge >= 1 ? Math.random() * 0.8 - 0.4 : 0, back = 9 - this.charge * 5;
        held.setPosition(this.x + cos * 9 + jitter, hand + sin * 8).setRotation(this.aim);
        this.nocked.setVisible(show && this.charging).setPosition(this.x + cos * back, hand + sin * back).setRotation(this.aim).setDepth(held.depth + 0.1);
        flash(this.nocked, this.charge >= 1 ? 0xffe9a3 : null);
      }
    }
  }
}
