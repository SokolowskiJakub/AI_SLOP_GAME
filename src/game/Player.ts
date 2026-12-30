import Phaser from 'phaser';
import { sfx } from '../core/sfx';
import { ART, ON_TAKE, type ArtifactId } from '../data/artifacts';
import { CRIT, ENEMIES, PLAYER, VISION } from '../data/balance';
import { CLERIC, LAST_HEART, WITCH } from '../data/bargains';
import { isTrap, type Culprit } from '../data/culprits';
import { CURSE, ON_CURSE, type CurseId } from '../data/curses';
import { BOMB, MOODS, START_BOMBS } from '../data/props';
import { SPELLS, SPELL_SLOTS, type SpellId } from '../data/spells';
import { feastOf, FORM, FORMS, leechOf, type FormId } from '../data/transformations';
import { UP, UPGRADES, xpToNext, type UpgradeId } from '../data/upgrades';
import { T } from '../i18n';
import { HEROES } from '../data/heroes';
import { hitRange, schoolOf, WEAPONS, type BowWeapon, type ChakramWeapon, type CrossbowWeapon, type MeleeWeapon, type OrbsWeapon, type StaffWeapon, type Swing, type TomeWeapon, type Weapon, type WeaponId } from '../data/weapons';
import { Afterimages, type Stand } from './Afterimages';
import { Chakram, Orbs, Runes, type Arm } from './arms';
import type { Foe, Prey } from './Foe';
import { Imp } from './Imp';
import { Beam, Quiver, ThrownAxe } from './ownArms';
import { castSpell, echoSpell, hasTarget } from './spells';
import { dressHero, ROLL_ORIGIN } from '../art/outfit';
import { visible } from '../art/wardrobe';
import { POSE, runFrame, STEPS } from '../art/poses';
import { scaleOf } from '../art/images';
import { flash } from './Fx';
import type { GameScene } from '../scenes/GameScene';
import type { Shot } from './Shots';

export interface PlayerInput {
  mx: number; my: number;
  aimX: number; aimY: number;
  /** Where a jump goes, if somewhere else than the aim. */
  leap?: { x: number; y: number };
  attackPressed: boolean; attackHeld: boolean;
  dodgePressed: boolean;
  /** Number of the pressed spell slot (0 = Q, 1 = E) or null. */
  spellPressed: number | null;
}

/** One swing of a melee weapon, made by the hero or repeated by an afterimage. */
interface Cut {
  w: MeleeWeapon;
  swing: Swing;
  /** The last hit of a combo. */
  finale: boolean;
  flip: boolean;
  power: number;
  hits: Set<Foe>;
}

/** How far the hero leans up or down in a fight, in radians. */
const LEAN = 0.3;
/** A shot without its place, direction and damage. */
type Volley = Pick<Shot, 'pierce' | 'knockback'> & Partial<Shot> & { /** Triple String: the share of the damage in each of the two arrows on the sides. */ sides?: number };

/** All that is left to a hero whose axe lies on the other side of the room. */
const KICK: MeleeWeapon = {
  kind: 'melee', range: FORM.kickReach, halfArc: 0.9, active: 0.1, delay: 0, comboReset: 0,
  combo: [{ damage: FORM.kickDamage, cooldown: FORM.kickPace, knockback: FORM.kickThrow, lunge: 40, heavy: false }],
};
/** How much further than a dodge a leap may go to clear a pit, and how long the pistol stays in the hand. */
const VAULT_SPARE = 18, PISTOL_TIME = 0.28;
/** With an enemy this close to the direction of the aim the axe swings, and does not wait to be thrown; in radians. */
const FACING = 1;

/** World pixels covered in one run cycle, that is two steps. */
const STRIDE = 32;

/** The position (x, y) is the point at the feet; the body centre is 7 pixels higher. */
export class Player implements Prey {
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
  /** Weapon transformations and what they multiply. Unlike the bonuses in mods these do not add up, so a drawback always hurts equally. */
  readonly forms = new Set<FormId>();
  readonly form = { damage: 1 };
  /** Drawbacks of the transformations. The Indulgence takes them all away. */
  readonly burden = { damage: 1, pace: 1, dodgeWait: 1 };
  /** Curses taken from the Witch. */
  readonly curses = new Set<CurseId>();
  /** Glass Scythe: there can never be more hearts than this. It remembers those it took. */
  heartCap: number = PLAYER.mostHp;
  private shattered = 0;
  /** Glass Blade: pieces broken off so far. */
  cracks = 0;
  /** The last place on firm ground; the Broom flies over pits, and nobody can follow it there. */
  readonly footing = { x: 240, y: 132 };
  /** No key of movement is held. */
  idle = true;
  /** Small Wings: the second dodge is still to be had. */
  private wing = false;
  /** Half hearts lost to Cold Blood that add up to a whole one. */
  private warmth = 0;
  /** Rampage: kills in this room. */
  rampage = 0;
  /** Hits counted by Vampirism and Hungry Magic. */
  private bites = 0; private feast = 0;
  private echoes: Afterimages;
  /** Guardian's Skull: protection from one hit. */
  shield = false;
  /** One place for every spell the hero can hold: two, or three with the Third Hand. */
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
  private snareT = 0; private heldT = 0; private shelterT = 0; private knockT = 0;
  /** Inside the silence of a Librarian: no spell can be heard. */
  private hushT = 0;
  /** Something sits on the lantern, how much light it leaves, and how much there is now. */
  private smotherT = 0; private left = 1; private dusk = 1;
  /** Dodges and jumps made so far: any of them shakes off whatever holds the hero. */
  shakes = 0;
  /** Strokes from inside so far, for whatever can only be broken that way. */
  knocks = 0;
  private threads: Phaser.GameObjects.Image;
  aim = 0;
  charge = 0;
  charging = false;
  /** How long the bow has been fully drawn, and whether the last arrow left at the right moment. */
  private fullT = 0; private inRhythm = false;
  dodgeCooldown = 0;
  dead = false;
  /** Multipliers from items and upgrades; 1 = base value. */
  readonly mods = { damage: 1, attackSpeed: 1,
    /** Range of swings, speed of shots, size of runes and circles. */
    reach: 1,
    spellPower: 1, freeCast: 0, moveSpeed: 1, dodgeWait: 1, vision: 1, luck: 1, xp: 1,
    /** Chance of a critical hit. */
    crit: CRIT.chance,
    /** Armor halves received at the start of every floor. */
    floorArmor: 0 };

  private vx = 0; private vy = 0;
  private kx = 0; private ky = 0;
  private dodgeT = 0; private dodgeX = 0; private dodgeY = 0; private dodgeBuffer = 0;
  private invulnerable = 0;
  private attackCooldown = 0;
  private attackBuffer = 0;
  private combo = 0; private comboTimer = 0;
  private swingT = 0; private swingSide = 1;
  private cut!: Cut;
  private delayT = 0;
  /** Thrown Axe: for how long it has been raised. */
  private raiseT = 0;
  /** Riposte: time left in which a cut wards off a blow. */
  private guardT = 0;
  /** Pole Vault: the dodge that goes on now is a leap over everything low, and how long it takes. */
  private vaulting = false; private leapTime = 0;
  /** Time left in which a caught chakram counts as caught in a dodge. */
  private danceT = 0;
  /** Two pistols would be too much: the one shown in the other hand for a moment. */
  private pistol: Phaser.GameObjects.Image | null = null; private pistolT = 0;
  /** Where the Shadow Step would go. */
  private leap = { x: 0, y: 0 };
  /** Where the hero aims. */
  readonly mark = { x: 0, y: 0 };
  private spellBuffer: { slot: number; t: number } | null = null;
  /** Spells whose last cast was free: the next one always uses charges. */
  private wasFree = [false, false];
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
  /** Enemies already hurt by this dodge, and the way left to the next flame of Fire Trail. */
  private grazed = new Set<Foe>(); private flameGap = 0;
  private cooldownFull = 1; private dodgeFull = 1;
  private anim = 0; private ghostT = 0; private flashT = 0;
  /** Frames of the run made so far, and how far the hero leans into it. */
  private stride = 0;

  readonly sprite: Phaser.GameObjects.Image;
  /** What the picture of the hero was painted with. */
  private dressed = '';
  private shadow: Phaser.GameObjects.Image;
  /** Shows up under the hero over a pit. */
  private broom: Phaser.GameObjects.Image;
  /** Shows where a drawn bow aims. */
  private sight: Phaser.GameObjects.Image[] = [];
  /** A weapon that acts outside the hand: chakram, runes and orbs, or what some transformations bring. */
  arm: Arm | null = null;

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
    m.luck = hero.luck ?? 1;
    m.crit = hero.crit ?? CRIT.chance;
    if (hero.spell) this.learn(hero.spell, 0);
    this.echoes = new Afterimages(g);
    this.equip();

    this.shadow = g.add.image(0, 0, 'shadow').setDepth(6);
    this.broom = g.add.image(0, 0, 'broom-flat').setVisible(false);
    this.sprite = g.add.image(0, 0, dressHero(g, weapon, this.artifacts, this.forms), 'f0');
    this.threads = g.add.image(0, 0, 'web-net', 'f1').setScale(scaleOf('web-net') * 0.5).setAngle(-90).setVisible(false);
    if (w.kind === 'bow' || w.kind === 'melee') this.sight = [0, 1, 2].map(() => g.add.image(0, 0, 'px').setVisible(false));
  }

  /** Gives the hero whatever acts outside the hand; some transformations bring it later. */
  private equip(): void {
    const { g } = this, w: Weapon = WEAPONS[this.weapon];
    if (w.kind === 'chakram') this.arm ??= new Chakram(g, this, w);
    else if (w.kind === 'tome') this.arm ??= new Runes(g, this, w);
    else if (w.kind === 'orbs') this.arm ??= new Orbs(g, this, w);
    else if (this.turned('thrownAxe')) this.arm ??= new ThrownAxe(g, this);
    else if (this.turned('quiver')) this.arm ??= new Quiver(g, this);
    else if (this.turned('ray')) this.arm ??= new Beam(g, this);
  }

  get cy(): number { return this.y - 7; }
  /** Readiness of the weapon in hand: 0 right after an attack, 1 when it can attack again. */
  /** The moment to let go of the string. */
  get onBeat(): boolean { return this.charging && this.charge >= 1 && this.fullT <= WEAPONS.bow.beat; }
  get attackReady(): number { return Math.min(this.arm?.ready ?? 1, Phaser.Math.Clamp(1 - this.attackCooldown / this.cooldownFull, 0, 1)); }
  /** How many times faster than normal the hero attacks. */
  get pace(): number {
    const rage = this.turned('rampage') ? (this.forgiven ? 1 : FORM.rampageStart) + FORM.rampageStep * Math.min(this.rampage, FORM.rampageKills) : 1;
    return this.mods.attackSpeed * (this.forgiven ? 1 : this.burden.pace) * rage * (this.has('breath') && this.hp <= ART.breathHp ? 1 + ART.breathSpeed : 1);
  }
  /** What the hero has learned about their weapon. Magic heroes also learn from whatever strengthens spells; the staff's own gift to spells does not count. */
  get skill(): number {
    const taken = (id: UpgradeId) => this.upgrades.get(id) ?? 0;
    return this.mods.damage + (schoolOf(this.weapon) === 'magic' ? taken('power') * UP.powerWeapon + taken('archmage') * UP.archmageWeapon + (this.has('glasses') ? ART.glassesWeapon : 0) : 0);
  }
  get critChance(): number { return Math.min(1, this.mods.crit + (this.has('rabbitfoot') ? Math.max(0, this.mods.luck - 1) * ART.rabbitCrit : 0)); }
  /** Damage of the weapon with everything that changes it; 1 = base value. */
  get might(): number { return this.skill * this.form.damage * (this.forgiven ? 1 : this.burden.damage) * (this.g.trinkets.glowing ? 1 + ART.gloveBonus : 1); }
  /** Damage added for as long as something lasts: the Broken Crown, missing hearts, coins or full health. */
  get fury(): number {
    return this.pride + (this.has('moon') ? ((this.maxHp - this.hp) / 2) * WITCH.moonStep : 0) + (this.has('stone') ? Math.min(WITCH.stoneMost, this.coins * WITCH.stoneStep) : 0)
      + (this.has('halo') && this.hp >= this.maxHp ? CLERIC.haloPower : 0);
  }
  /** How long the dodge takes to come back, compared with the usual time. */
  get dodgeWait(): number { return this.mods.dodgeWait * (this.forgiven ? 1 : this.burden.dodgeWait); }
  /** Whether the spell in this slot has all its charges. */
  spellReady(slot: number): boolean {
    const id = this.spells[slot];
    return id !== null && this.spellCharge[slot] >= SPELLS[id].rooms;
  }
  /** Whether no more charges fit into this slot. Sixth Finger holds a second set. */
  spellFull(slot: number): boolean {
    const id = this.spells[slot];
    return id !== null && this.spellCharge[slot] >= this.room(id);
  }
  private room(id: SpellId): number { return SPELLS[id].rooms * (this.has('sixth') ? 2 : 1); }
  /** Spell power: upgrades and the staff. */
  get spellPower(): number { return this.mods.spellPower + (this.weapon === 'staff' ? WEAPONS.staff.spellPower : 0); }
  get dodgeReady(): number { return this.wing ? 1 : Phaser.Math.Clamp(1 - this.dodgeCooldown / this.dodgeFull, 0, 1); }
  get visionRadius(): number {
    const light = MOODS[this.g.room.mood].vision;
    return VISION.radius * this.mods.vision * this.dusk * (this.has('whitecandle') ? Math.max(1, light) * CLERIC.candleVision : light);
  }
  /** Drink Me: a smaller hero is harder to hit. */
  get size(): number { return this.has('drinkme') ? WITCH.drinkSize : 1; }
  get slack(): number { return this.has('drinkme') ? 4 : 0; }
  get dodging(): boolean { return this.dodgeT > 0; }
  /** As above, but a jump of the Void Step counts for as long as a dodge would take. */
  get dancing(): boolean { return this.danceT > 0; }

  has(artifact: ArtifactId): boolean { return this.artifacts.has(artifact); }
  /** Whether the weapon went through this transformation. */
  turned(form: FormId): boolean { return this.forms.has(form); }
  /** The chance that the Witch or the Cleric comes after the boss of this floor. */
  get gateChance(): number { return this.g.guestChance; }
  cursed(curse: CurseId): boolean { return this.curses.has(curse); }
  /** Transformations of the weapon have no drawbacks any more. */
  get forgiven(): boolean { return this.has('indulgence'); }

  heal(halves: number): void { this.hp = Math.min(this.maxHp, this.hp + halves); }
  /** A heart found or bought. Cold Blood takes half of it; what is left of a half waits for the next one. */
  warm(halves: number): void {
    if (this.cursed('cold')) {
      this.warmth += halves * CURSE.coldHeal;
      halves = Math.floor(this.warmth);
      this.warmth -= halves;
    }
    this.heal(halves);
  }
  /** There can never be more armor than hearts. */
  addArmor(halves: number): void { this.armor = Math.min(this.maxHp, this.armor + halves); }

  /** Returns how many of them there was room for. */
  addHearts(halves: number): number {
    const had = this.maxHp;
    this.maxHp = Math.max(had, Math.min(this.heartCap, had + halves));
    return this.maxHp - had;
  }
  /** Hearts of the Poisoned Apple, which takes back only what it has given. */
  borrowHearts(halves: number): void { this.g.pacts.bites = this.addHearts(halves) / WITCH.appleBite; }
  capHearts(halves: number): void {
    if (this.forgiven) return;
    this.heartCap = halves;
    this.shattered = Math.max(0, this.maxHp - halves);
    this.loseHearts(this.shattered);
  }
  /** Hearts gone for ever, or as good as that. The last one always stays. */
  loseHearts(halves: number): void {
    this.maxHp = Math.max(LAST_HEART, this.maxHp - halves);
    this.hp = Math.min(this.hp, this.maxHp);
    this.armor = Math.min(this.armor, this.maxHp);
  }
  /** The Indulgence gives back the room for hearts that the Glass Scythe took. */
  forgive(): void {
    this.heartCap = PLAYER.mostHp;
    this.addHearts(this.shattered);
    this.shattered = 0;
  }

  takeCurse(id: CurseId): void {
    this.curses.add(id);
    ON_CURSE[id]?.(this);
  }

  gainXp(amount: number): void {
    this.xp += amount * this.mods.xp;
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
    if (id === 'note') this.g.readNote();
    if (id === 'treasureMap') this.g.trinkets.bury(this.g.dungeon);
  }

  transform(id: FormId): void {
    this.forms.add(id);
    FORMS[id].apply?.(this);
    this.equip();
  }

  /** In the middle of a swing: this is what the shadow from the mirror waits for. */
  get striking(): boolean { return this.swingT > 0 || this.delayT > 0; }

  /** Executioner's Hood has just finished somebody off: the axe is ready for the next one sooner. */
  executed(): void { if (this.weapon === 'axe') this.attackCooldown *= ART.axeSooner; }

  /** Iron Boots: a Warden who stands still reaches further, and nobody moves them. */
  get planted(): boolean { return this.weapon === 'spear' && this.idle && this.has('ironBoots'); }
  /** How far the weapon reaches at this moment. */
  private get span(): number { return this.mods.reach * (this.planted ? 1 + ART.spearBoots : 1); }

  /** Raven Feather boosts one attack: the whole swing or the whole shot. */
  private spendFeather(): number {
    if (this.featherT <= 0) return 1;
    this.featherT = 0;
    this.g.fx.burst('violet', this.x, this.cy, 10);
    return 2;
  }

  /** Strength of a new attack with this weapon. */
  blow(): number { return this.might * this.spendFeather(); }

  /** The hero as a saved run keeps them: all that lasts longer than a room. */
  save() {
    const { weapon, maxHp, hp, level, xp, pendingLevels, shattered, warmth, bites, feast, keys, bombs, coins, armor, hitCount, fistCount, chillCount, pride, roomsCleared, bolts, cracks } = this;
    return {
      weapon, heartCap: this.heartCap,
      upgrades: [...this.upgrades], artifacts: [...this.artifacts], forms: [...this.forms], curses: [...this.curses], spent: [...this.spent],
      spells: [...this.spells], spellCharge: [...this.spellCharge], wasFree: [...this.wasFree],
      mods: this.mods, form: this.form, burden: this.burden,
      numbers: { maxHp, hp, level, xp, pendingLevels, shattered, warmth, bites, feast, keys, bombs, coins, armor, hitCount, fistCount, chillCount, pride, roomsCleared, bolts, cracks },
    };
  }

  /** What things have changed is already in the numbers, so nothing is taken for the second time here. */
  load(saved: ReturnType<Player['save']>): void {
    Object.assign(this, saved.numbers);
    // Runs saved before there was a limit know none and may be above it
    this.heartCap = saved.heartCap ?? PLAYER.mostHp;
    this.loseHearts(Math.max(0, this.maxHp - this.heartCap));
    for (const [id, count] of saved.upgrades) this.upgrades.set(id, count);
    for (const kept of ['artifacts', 'forms', 'curses', 'spent'] as const) for (const id of saved[kept]) (this[kept] as Set<string>).add(id);
    for (const kept of ['spells', 'spellCharge', 'wasFree', 'mods', 'form', 'burden'] as const) Object.assign(this[kept], saved[kept]);
    this.equip();
  }

  /** Every hit dealt by the hero goes through here, so this is where artifacts work. counts: for whatever waits for every so many hits. */
  strike(e: Foe, damage: number, angle: number, knockback: number, heavy: boolean, ignites = heavy, sly = false, counts = true): void {
    let power = 1 + this.fury + this.g.pacts.power(e) + this.g.trinkets.power(e);
    if (knockback && this.g.trinkets.spurred()) { power += ART.spursPower; knockback *= ART.spursThrow; }
    if (this.vengeanceT > 0) power += ART.vengeanceBonus;
    if (this.has('eye') && Math.hypot(e.x - this.x, e.cy - this.cy) > this.visionRadius) power += ART.eyeBonus;
    if (this.has('bile')) e.poison();
    if (this.has('ember') && ignites) e.ignite();
    if (this.has('gauntlet')) {
      knockback *= ART.gauntletThrow;
      if (counts && ++this.fistCount % ART.gauntletEvery === 0) heavy = true;
    }
    if (this.turned('chainLightning') && !this.forgiven) knockback = 0;
    if (this.has('nail') && Math.random() < WITCH.nailChance) {
      power *= WITCH.nailPower;
      sfx.crit();
      this.g.fx.burst('spark', e.x, e.cy, 14);
    }
    const critical = Math.random() < this.critChance;
    if (critical) power *= CRIT.damage;
    if (critical && this.has('monocle')) this.dodgeCooldown = 0;
    if (critical && this.has('bracelet')) { e.bleed(); this.g.fx.flare('blood-drops', e.x, e.cy + 4, 0.5); }
    e.hurt(damage * power, angle, knockback, heavy, sly, critical);
    this.g.pacts.struck(e, damage * power);
    if (this.turned('chainLightning')) this.g.chain(e, damage * power * FORM.chainDamage, FORM.chainRange, FORM.chainTargets, 0);
    if (!counts) return;
    this.feed();
    if (this.has('icicle') && !e.dead && ++this.chillCount % ART.icicleEvery === 0) { e.freeze(ART.icicleTime); this.g.fx.burst('crystal', e.x, e.cy, 10); }
    if (this.has('spark') && ++this.hitCount % ART.sparkEvery === 0) this.g.chainSpark(e);
  }

  /** Vampirism and Hungry Magic live on hits. A full hero or full spells keep the next bite for later. */
  private feed(): void {
    if (this.turned('vampirism') && ++this.bites >= leechOf(this.weapon, this.forms) && this.hp < this.maxHp) {
      this.bites = 0;
      this.heal(FORM.leechHeal);
      sfx.pickup('hero');
      this.g.fx.burst('blood', this.x, this.cy, 12);
    }
    if (this.turned('hungryMagic') && ++this.feast >= feastOf(this.weapon, this.forms) && this.spells.some((id, i) => id && !this.spellFull(i))) {
      this.feast = 0;
      this.chargeSpells();
      this.g.fx.burst('soul', this.x, this.cy, 16);
    }
  }

  /** Third Hand: one more place for a spell, empty until the hero finds something to hold in it. */
  growHand(): void {
    this.spells.push(null);
    this.spellCharge.push(0);
    this.wasFree.push(false);
  }

  /** Learns a spell in the given slot and returns the one that was there. A new spell comes fully charged. */
  learn(spell: SpellId, slot: number, charge: number = this.room(spell)): SpellId | null {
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
      if (!id || this.spellFull(i)) return;
      this.spellCharge[i]++;
      ready ||= this.spellCharge[i] % SPELLS[id].rooms === 0;
    });
    if (ready) sfx.ready();
  }

  /** Charges every spell to the full. */
  fillSpells(): void {
    this.spells.forEach((id, i) => { if (id) this.spellCharge[i] = this.room(id); });
    sfx.ready();
  }

  snare(time: number): void { if (!this.dodging && !this.has('ironBoots')) this.snareT = Math.max(this.snareT, time); }

  /** Held by somebody: nearly no steps, but a dodge still works. */
  hold(time: number): void { if (!this.dodging) this.heldT = time; }

  /** Caught by a web thrown straight at the hero. */
  tangle(time: number): void {
    this.kx = this.ky = 0;
    this.snare(time);
  }

  silence(time: number): void { this.hushT = time; }
  /** Something covers the lantern in this frame; share: how much of the light is left. */
  smother(share: number): void { this.smotherT = 0.12; this.left = share; }
  /** Something stands between the hero and every blow. */
  shelter(time: number): void { this.shelterT = time; }
  /** Pulled over the floor by somebody stronger. */
  tow(dx: number, dy: number): void {
    if (this.planted) return;
    this.kx = this.ky = 0;
    this.step(dx, dy);
  }

  raiseWard(time: number): void { this.wardT = time; }

  blinkTo(x: number, y: number, invulnerable: number): void {
    this.shakes++;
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
    this.raiseT = 0;
  }

  update(dt: number, input: PlayerInput): void {
    this.invulnerable -= dt;
    this.dodgeCooldown -= dt;
    this.vengeanceT -= dt;
    this.featherT -= dt;
    this.wardT -= dt;
    this.snareT -= dt;
    this.heldT -= dt;
    this.shelterT -= dt;
    this.hushT -= dt;
    this.smotherT -= dt;
    this.dim(dt);
    this.slowT -= dt;
    this.attackCooldown -= dt;
    this.guardT -= dt;
    this.danceT -= dt;
    this.updateCharms(dt);
    this.mark.x = input.aimX;
    this.mark.y = input.aimY;
    this.leap.x = input.leap?.x ?? input.aimX;
    this.leap.y = input.leap?.y ?? input.aimY;
    this.attackBuffer = input.attackPressed ? 0.16 : this.attackBuffer - dt;
    this.dodgeBuffer = input.dodgePressed ? 0.15 : this.dodgeBuffer - dt;
    this.hearSpell(input);
    this.knock(dt, input);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    if (this.swingT <= 0) this.aim = Math.atan2(input.aimY - this.cy, input.aimX - this.x);

    this.idle = !input.mx && !input.my && this.dodgeT <= 0;
    if (this.dodgeCooldown <= 0) this.wing = this.has('wings');
    if (this.dodgeBuffer > 0 && (this.dodgeCooldown <= 0 || this.wing) && this.dodgeT <= 0) this.startDodge(input);

    if (this.dodgeT > 0) {
      // A leap has to end exactly where there is firm ground
      const { x, y } = this, far = PLAYER.dodgeSpeed * (this.vaulting ? Math.min(dt, this.dodgeT) : dt);
      this.dodgeT -= dt;
      this.step(this.dodgeX * far, this.dodgeY * far);
      this.passThrough(x, y);
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghostT = 0.035; this.g.fx.ghost(this.sprite); }
      if (this.dodgeT <= 0) this.endDodge();
    } else {
      const len = Math.hypot(input.mx, input.my) || 1;
      let speed = PLAYER.speed * this.mods.moveSpeed * this.g.trinkets.haste;
      if (this.charging) speed *= WEAPONS.bow.slowWhileCharging;
      if (this.raiseT > 0 || (this.arm instanceof Beam && this.arm.burning)) speed *= FORM.raySlow;
      if (this.swingT > 0 || this.delayT > 0) speed *= 0.6;
      if (this.snareT > 0 || this.heldT > 0) speed *= ENEMIES.weaver.web.slow;
      const k = Math.min(1, dt * 18);
      this.vx += ((input.mx / len) * speed - this.vx) * k;
      this.vy += ((input.my / len) * speed - this.vy) * k;
      this.step((this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      this.updateSpells(dt);
      this.attack(dt, input, WEAPONS[this.weapon]);
    }
    const decay = Math.exp(-dt * 11);
    this.kx *= decay;
    this.ky *= decay;
    if (this.swingT > 0) {
      this.swingT -= dt;
      this.sweep();
      if (this.swingT <= 0 && this.cut.finale && this.turned('pistol')) this.firePistol();
    }
    this.echoes.update(dt);
    this.arm?.update(dt);
    this.draw(dt);
  }

  /** The light comes and goes in steps small enough not to be seen. */
  private dim(dt: number): void {
    const to = this.smotherT > 0 ? this.left : 1, way = to - this.dusk, step = dt * 2.5;
    this.dusk = Math.abs(way) < step ? to : this.dusk + Math.sign(way) * step;
  }

  /** Artifacts that act on their own. */
  private updateCharms(dt: number): void {
    if (this.has('mirror') && this.mirrorT > 0 && (this.mirrorT -= dt) <= 0) { sfx.ready(); this.g.fx.burst('spark', this.x, this.cy, 12); }
    if (this.has('imp')) (this.imp ??= new Imp(this.g, this)).update(dt);
    else if (this.imp) { this.imp.destroy(); this.imp = null; }
    if (!this.has('candle')) { this.candleGlow?.setVisible(false); return; }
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

  /** Struggling counts by the keys and not by the weapon, or whoever draws a bow would be lost inside a mould. */
  private knock(dt: number, input: PlayerInput): void {
    this.knockT -= dt;
    if (!input.attackPressed && !input.dodgePressed && !(input.attackHeld && this.knockT <= 0)) return;
    this.knocks++;
    this.knockT = PLAYER.knock;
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
    this.g.grid.move(b, dx, dy, 4, 3, this.has('broom') || this.vaulting);
    this.x = b.x;
    this.y = b.y + 3;
    if (!this.flying && !this.vaulting) Object.assign(this.footing, { x: this.x, y: this.y });
  }

  /** Over a pit, on the Broom. */
  get flying(): boolean { return this.has('broom') && this.g.grid.boxHits(this.x, this.y - 3, 4, 3); }

  private startDodge(input: PlayerInput): void {
    let dx = input.mx, dy = input.my;
    if (!dx && !dy) { dx = Math.cos(this.aim); dy = Math.sin(this.aim); }
    const len = Math.hypot(dx, dy);
    this.dodgeX = dx / len;
    this.dodgeY = dy / len;
    this.snareT = this.heldT = 0;
    this.shakes++;
    // The first of two dodges leaves the second one; that one leaves nothing
    this.wing = this.has('wings') && this.dodgeCooldown <= 0;
    this.dodgeCooldown = this.dodgeFull = PLAYER.dodgeTime + PLAYER.dodgeCooldown * this.dodgeWait;
    this.grazed.clear();
    this.flameGap = 4;
    if (this.has('hourglass')) { this.slowT = ART.hourglassTime; this.g.fx.nova(this.x, this.cy, 60, 0x5fe0c4); }
    this.dodgeBuffer = 0;
    this.danceT = PLAYER.dodgeTime;
    this.g.trinkets.dodged();
    this.cancelAttack();
    this.kx = this.ky = 0;
    if (this.arm instanceof Quiver) this.arm.call();
    if (this.turned('voidStep')) return this.slip();
    this.dodgeT = this.leapTime = PLAYER.dodgeTime;
    this.ghostT = 0;
    if (this.turned('vault')) this.leapOff(); else sfx.dodge();
    this.g.fx.burst('dust', this.x, this.y - 1, 6);
  }

  /** Pole Vault: over a pit as well, if there is something to land on behind it. It may take the hero a little further than usual. */
  private leapOff(): void {
    sfx.vault();
    const full = PLAYER.dodgeSpeed * PLAYER.dodgeTime, { grid } = this.g;
    for (let far = full; far <= full + VAULT_SPARE; far += 3) {
      const at = { x: this.x, y: this.y - 3 };
      grid.move(at, this.dodgeX * far, this.dodgeY * far, 4, 3, true);
      if (grid.boxHits(at.x, at.y, 4, 3)) continue;
      this.vaulting = true;
      this.dodgeT = this.leapTime = far / PLAYER.dodgeSpeed;
      return;
    }
  }

  /** The end of a leap: a blow at everyone around. */
  private touchDown(): void {
    this.vaulting = false;
    sfx.landing();
    this.g.shake('thud');
    const hit = ({ x, cy }: Stand, power: number): void => {
      const { g } = this, radius = FORM.vaultRadius * this.breadth, y = cy + 7;
      g.fx.flare('vault-landing', x, y, 0.45, { scale: radius / FORM.vaultRadius, depth: 5.6 });
      g.fx.burst('dust', x, y, 14);
      g.fx.burst('stone', x, y, 8);
      g.props.strike((px, py, r) => Math.hypot(px - x, py - y) < radius + r, this.has('pickaxe'));
      for (const e of g.enemiesNear(x, cy, radius)) if (e.vulnerable) this.strike(e, FORM.vaultDamage * power, Math.atan2(e.cy - cy, e.x - x), FORM.vaultThrow, false);
    };
    const { might } = this;
    hit(this, might);
    this.repeat((from) => hit(from, might * FORM.echoDamage));
  }

  /** Void Step: the hero vanishes and comes out a little further on, also behind an obstacle. */
  private slip(): void {
    const { x, y } = this;
    const full = PLAYER.dodgeSpeed * PLAYER.dodgeTime * (this.forgiven ? 1 : FORM.voidShare), to = { x, y };
    /** Jumps as far as there is room in the given direction and returns the distance. */
    const jump = (dx: number, dy: number, far: number): number => {
      while (far > 0 && !this.g.canStand(to.x + dx * far, to.y + dy * far)) far -= 3;
      if (far <= 0) return 0;
      to.x += dx * far;
      to.y += dy * far;
      return far;
    };
    // What is left of the way slides along the wall, like a normal dodge.
    const left = full - jump(this.dodgeX, this.dodgeY, full);
    jump(this.dodgeX, 0, left);
    jump(0, this.dodgeY, left);
    sfx.blink('hero');
    this.g.fx.burst('violet', x, this.cy, 14);
    this.blinkTo(to.x, to.y, FORM.voidSafe);
    this.passThrough(x, y);
    this.endDodge();
  }

  private endDodge(): void {
    this.vx = this.dodgeX * PLAYER.speed;
    this.vy = this.dodgeY * PLAYER.speed;
    if (this.turned('vault')) this.touchDown();
    if (!this.has('feather')) return;
    this.featherT = ART.featherTime;
    const w = WEAPONS[this.weapon];
    // The Wanderer comes out of a dodge with the cut that stuns
    if (this.weapon === 'sword' && 'combo' in w) { this.combo = w.combo.length - 1; this.comboTimer = ART.featherTime; }
  }

  /** What a dodge does on its way from the given point: flames of Fire Trail, thorns and the blades of Cutting Dodge. */
  private passThrough(x0: number, y0: number): void {
    const dx = this.x - x0, dy = this.y - y0, len = Math.hypot(dx, dy);
    if (this.turned('fireTrail')) {
      let d = this.flameGap;
      for (; d <= len; d += FORM.trailRadius) this.g.hazards.flame(x0 + (dx / len) * d, y0 + (dy / len) * d);
      this.flameGap = d - len;
    }
    const thorns = this.has('thorns'), blades = this.turned('cuttingDodge');
    if (!thorns && !blades) return;
    for (const e of this.g.enemies) {
      const q = Phaser.Math.Clamp(((e.x - x0) * dx + (e.cy + 7 - y0) * dy) / (len * len || 1), 0, 1);
      if (!e.vulnerable || this.grazed.has(e) || Math.hypot(e.x - x0 - dx * q, e.cy + 7 - y0 - dy * q) > e.radius + 9) continue;
      this.grazed.add(e);
      const angle = Math.atan2(this.dodgeY, this.dodgeX);
      if (thorns) this.strike(e, ART.thornsDamage, angle, 90, false);
      if (thorns && this.weapon === 'daggers') e.expose(ART.daggerThorns);
      if (!blades || !e.vulnerable) continue;
      sfx.dagger();
      this.g.fx.slash(e.x, e.cy, angle, Math.random() < 0.5, 0.75, 'slash-small');
      this.strike(e, hitRange(WEAPONS[this.weapon])[1] * this.might, angle, 90, false, true);
    }
  }

  /** A spell called for during a dodge waits for its end. */
  private hearSpell({ spellPressed: slot }: PlayerInput): void {
    if (slot === null) return;
    if (this.hushT > 0 && this.spells[slot]) {
      sfx.locked('spells');
      this.g.teach(T.hints.hush);
      return;
    }
    this.spellBuffer = { slot, t: 0.2 };
    const id = this.spells[slot];
    if (id && this.g.room.cleared && !hasTarget(this.g, id)) this.g.events.emit('hint', T.hints.spellInFight);
  }

  private updateSpells(dt: number): void {
    if (!this.spellBuffer) return;
    const { slot } = this.spellBuffer, id = this.spells[slot];
    // Blood Ink pays for what the charges do not cover, but never with the last drop
    const ready = this.spellReady(slot), blood = !ready && this.has('ink') && this.hp > WITCH.inkCost;
    // Nobody wastes charges collected over several rooms
    if (id && (ready || blood) && hasTarget(this.g, id)) {
      this.spellBuffer = null;
      const free = ready && !this.wasFree[slot] && Math.random() < this.mods.freeCast;
      if (ready) this.wasFree[slot] = free;
      if (free) this.g.fx.burst('soul', this.x, this.cy, 24);
      else if (ready) this.spellCharge[slot] -= SPELLS[id].rooms;
      else {
        this.hp -= WITCH.inkCost;
        sfx.altar('hero');
        this.g.fx.burst('blood', this.x, this.cy, 18);
      }
      this.g.pacts.spell();
      this.g.trinkets.spell();
      const { x, cy, aim } = this;
      castSpell(this.g, id, this.leap);
      if (this.g.trinkets.echoes(id)) this.echoes.add(this.sprite, { x, cy, aim }, ART.staffEchoWait, (from) => { if (!this.g.room.cleared) echoSpell(this.g, id, from, ART.staffEcho); });
    } else if ((this.spellBuffer.t -= dt) <= 0) this.spellBuffer = null;
  }

  /** Thrown Axe: held high for as long as the attack is, and let go with it. Tells whether the axe should swing instead. */
  private raise(dt: number, input: PlayerInput, axe: ThrownAxe): boolean {
    if (!this.raiseT) {
      const reach = WEAPONS.axe.range * this.span, near = (e: Foe) => e.vulnerable && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.cy - this.cy, e.x - this.x) - this.aim)) < FACING;
      if (this.attackCooldown > 0 || !input.attackHeld || this.g.enemiesNear(this.x, this.cy, reach).some(near)) return true;
      this.attackBuffer = 0;
    }
    const before = this.raiseT, full = FORM.axeRaise / this.pace;
    if (input.attackHeld) {
      this.raiseT += dt;
      if (before < full && this.raiseT >= full) { sfx.charged(); this.g.fx.burst('spark', this.x, this.cy - 14, 5); }
      return false;
    }
    this.raiseT = 0;
    if (before < full) {
      this.attackBuffer = 0.16;
      return true;
    }
    const power = this.blow();
    this.attackCooldown = this.cooldownFull = FORM.kickPace / this.pace;
    axe.throw(this, power);
    this.repeat((from) => axe.throw(from, power * FORM.echoDamage, true));
    this.recoil(50);
    sfx.axethrow();
    return false;
  }

  /** The axe is back in hand and ready at once. */
  regained(): void {
    this.attackCooldown = 0;
    sfx.catch();
    this.g.fx.burst('spark', this.x, this.cy, 12);
  }

  private updateMelee(dt: number, input: PlayerInput, w: MeleeWeapon): void {
    if (this.delayT > 0) {
      this.delayT -= dt;
      if (this.delayT <= 0) this.releaseSwing(w);
      return;
    }
    if (this.arm instanceof ThrownAxe) if (this.arm.away) w = KICK; else if (!this.raise(dt, input, this.arm)) return;
    if (this.combo >= w.combo.length) this.combo = 0;
    const next = w.combo[this.combo];
    if (!this.begins(input, next.cooldown)) return;
    this.combo = (this.combo + 1) % w.combo.length;
    this.comboTimer = next.cooldown / Math.min(1, this.pace) + w.comboReset;
    this.cut = { w, swing: next, finale: this.combo === 0 && w !== KICK, flip: false, power: this.blow(), hits: new Set() };
    this.delayT = w.delay;
    if (w.delay === 0) this.releaseSwing(w);
  }

  private releaseSwing(w: MeleeWeapon): void {
    const { cut } = this, { heavy, lunge } = cut.swing;
    this.swingT = w.active;
    if (this.turned('riposte')) this.guardT = FORM.riposteWindow;
    this.swingSide = -this.swingSide;
    cut.flip = this.swingSide < 0;
    this.kx += Math.cos(this.aim) * lunge;
    this.ky += Math.sin(this.aim) * lunge;
    this.showCut(this, cut);
    this.repeat((from) => {
      const again = { ...cut, power: cut.power * FORM.echoDamage, hits: new Set<Foe>() };
      this.showCut(from, again);
      this.land(from, again);
    });
    if (w === KICK) sfx.kick();
    else if (this.weapon === 'axe') sfx.axe();
    else if (this.weapon === 'daggers') sfx.dagger();
    else if (this.weapon === 'spear') sfx.spear();
    else if (heavy) sfx.heavy();
    else sfx.swing();
  }

  /** Echo: an afterimage does the same a moment later. */
  repeat(act: (from: Stand) => void): void {
    if (this.turned('afterimage')) this.echoes.add(this.sprite, this, FORM.echoDelay / this.pace, act);
  }

  /** Whirl turns the last hit of a combo into a full circle. */
  private around({ finale }: Cut): boolean { return finale && this.turned('whirl'); }

  /** The streak of a swing, and the wave that Shockwave sends with the last hit of a combo. */
  private showCut({ x, cy, aim }: Stand, cut: Cut): void {
    const { w, swing: { heavy, damage }, flip } = cut, cos = Math.cos(aim), sin = Math.sin(aim), range = w.range * this.span, { fx } = this.g;
    if (w === KICK) return fx.flare('kick-leg', x + cos * 3, cy + 3 + sin * 3, 0.2, { from: 0.8, angle: aim, originX: 0, depth: 9040 });
    if (this.around(cut)) for (const turn of [0, Math.PI]) fx.slash(x, cy, aim + turn, flip, (range + 5) / 32.5, 'slash-wide');
    else if (w.thrust) fx.thrust(x + cos * 6, cy + sin * 6, aim, (range + 4) / 56, (heavy ? 1.5 : 1) * this.breadth);
    else {
      const look = this.weapon === 'axe' ? 'slash-wide' : this.weapon === 'daggers' ? 'slash-small' : 'slash';
      fx.slash(x + cos * 2, cy + sin * 2, aim, flip, (range + (heavy ? 5 : 1)) / 32.5, look);
    }
    if (cut.finale && this.turned('shockwave')) this.sendWave({ x, cy, aim }, damage * cut.power);
  }

  /** Shockwave: goes on from here in the same direction. damage: of the hit that sends it. */
  sendWave({ x, cy, aim }: Stand, damage: number): void {
    const cos = Math.cos(aim), sin = Math.sin(aim);
    this.g.shots.add({
      fromPlayer: true, look: 'slash', x: x + cos * 8, y: cy + sin * 8, vx: cos * FORM.waveSpeed, vy: sin * FORM.waveSpeed, life: FORM.waveLife,
      damage: damage * FORM.waveDamage, pierce: true, heavy: false, knockback: 110, radius: FORM.waveRadius * this.breadth,
    });
  }

  /** Pistol: the other hand fires at the end of the last cut, and so does the ghost. */
  private firePistol(): void {
    const { power } = this.cut, { g } = this;
    const fire = ({ x, cy, aim }: Stand, share: number): void => {
      const cos = Math.cos(aim), sin = Math.sin(aim), side = cos < 0 ? -1 : 1, at = { x: x + cos * 14 - sin * 4 * side, y: cy + sin * 14 + cos * 4 * side };
      g.shots.add({ fromPlayer: true, look: 'pistol-ball', ...at, vx: cos * FORM.pistolSpeed, vy: sin * FORM.pistolSpeed, damage: FORM.pistolDamage * power * share, pierce: false, knockback: 40, life: 1, poisons: true });
      g.fx.flare('pistol-flash', at.x, at.y, 0.18, { scale: 0.75, from: 0.6, angle: aim, originX: 0 });
      sfx.pistol();
    };
    fire(this, 1);
    this.pistolT = PISTOL_TIME;
    this.repeat((from) => fire(from, FORM.echoDamage));
  }

  /** How many times wider than usual melee weapons cut. */
  get breadth(): number { return this.turned('giantEdge') ? 1 + FORM.giantReach : 1; }

  private inSwing(from: Stand, cut: Cut, x: number, y: number, radius: number): boolean {
    const { w } = cut, dx = x - from.x, dy = y - from.cy, around = this.around(cut);
    const d = Math.hypot(dx, dy), range = w.range * this.span;
    if (w.thrust && !around) {
      const along = dx * Math.cos(from.aim) + dy * Math.sin(from.aim), across = Math.abs(dy * Math.cos(from.aim) - dx * Math.sin(from.aim));
      return along > -4 && along < range + radius && across < w.thrust * this.breadth + radius;
    }
    if (d > range + (cut.swing.heavy ? 5 : 0) + radius) return false;
    return around || d < 11 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - from.aim)) < w.halfArc * this.breadth + radius / d;
  }

  /** Hurts everyone inside the swing, each one once. */
  private land(from: Stand, cut: Cut): void {
    const { w, swing: { damage, knockback, heavy, sly }, hits } = cut, power = cut.power * (cut.finale && this.turned('shockwave') && !this.forgiven ? FORM.waveHit : 1) * (this.around(cut) ? FORM.whirlDamage : 1);
    for (const e of this.g.enemies) {
      if (hits.has(e) || !e.vulnerable || !this.inSwing(from, cut, e.x, e.cy, e.radius)) continue;
      hits.add(e);
      const ambush = w.ambush && e.exposed ? w.ambush : 1;
      if (ambush > 1) this.g.fx.burst('spark', e.x, e.cy, 8);
      if (w === KICK) this.g.fx.flare('kick-burst', e.x - Math.cos(from.aim) * 4, e.cy - Math.sin(from.aim) * 4, 0.22);
      this.strike(e, damage * power * ambush, Math.atan2(e.cy - from.cy, e.x - from.x), knockback, heavy, heavy || sly, sly);
    }
  }

  private sweep(): void {
    const { cut } = this;
    this.g.props.strike((x, y, radius) => this.inSwing(this, cut, x, y, radius), this.has('pickaxe'));
    this.land(this, cut);
    this.g.shots.parry((x, y) => this.inSwing(this, cut, x, y, 5), this.turned('riposte'));
    this.g.hazards.bat((x, y, radius) => this.inSwing(this, cut, x, y, radius), this.aim);
  }

  /** Fires a shot, changed by every transformation of the weapon. */
  private volley(speed: number, damage: number, shot: Volley): void {
    const total = damage * this.blow(), changed = { ...shot };
    if (this.turned('soulHunters')) changed.homing = FORM.huntersTurn;
    if (this.turned('ricochet')) changed.bounces = FORM.bounces;
    // An exploding shot stops at the first enemy, but still hits as hard as a piercing one
    if (shot.shell) changed.shell = shot.shell * (this.turned('blastTips') ? FORM.cannonTips : 1);
    else if (this.turned('blastTips')) Object.assign(changed, { bursts: true, heavy: shot.heavy ?? shot.pierce, pierce: this.forgiven && shot.pierce });
    if (this.turned('fan') && !this.forgiven) {
      changed.life = Math.min(shot.life ?? Infinity, (FORM.fanRange * this.mods.reach) / speed);
      if (shot.homing) changed.homing = shot.homing * FORM.fanTurn;
    }
    this.fire(this, speed, total, changed);
    this.repeat((from) => this.fire(from, speed, total * FORM.echoDamage, { ...changed, sticks: false }));
  }

  /** One shot or a fan of five; Triple String adds two weaker ones on the sides. */
  private fire({ x, cy, aim }: Stand, speed: number, damage: number, { sides: aside = ART.splitDamage, ...shot }: Volley): void {
    const fan = this.turned('fan'), wing = fan ? (FORM.fanShots - 1) / 2 : 0, step = fan ? FORM.fanAngle : ART.splitAngle;
    const sides = Array.from({ length: wing * 2 + 1 }, (_, i) => ({ side: i - wing, share: fan ? FORM.fanDamage : 1 }));
    // A shot leaves from the end of the weapon, unless someone stands closer than that
    const muzzle = this.g.enemies.some((e) => e.vulnerable && Math.hypot(e.x - x, e.cy - cy) < e.radius + 4) ? 0 : 7;
    if (this.has('split')) sides.push(...[-1, 1].map((s) => ({ side: s * (wing + 1), share: aside })));
    for (const { side, share } of sides) {
      const a = aim + side * step;
      this.g.shots.add({
        ...shot, fromPlayer: true, x: x + Math.cos(aim) * muzzle, y: cy + Math.sin(aim) * muzzle, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, damage: damage * share,
        // Only one arrow of a fan comes from the quiver, and smaller balls make smaller explosions
        sticks: shot.sticks && side === 0, shell: shot.shell && shot.shell * (share < 1 ? FORM.cannonSmall : 1),
      });
    }
  }

  private recoil(force: number): void {
    this.kx -= Math.cos(this.aim) * force;
    this.ky -= Math.sin(this.aim) * force;
  }

  private updateStaff(input: PlayerInput, w: StaffWeapon): void {
    if (this.arm instanceof Beam) {
      if (input.attackHeld) this.arm.hold();
      return;
    }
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
    if (this.turned('cannon')) return this.fireCannon();
    const drag = this.has('gauntlet') && !(this.turned('chainLightning') && !this.forgiven) ? ART.gauntletDrag : undefined;
    this.volley(w.speed * this.mods.reach, w.damage, { pierce: true, knockback: w.knockback, look: 'bolt', drag });
    this.recoil(130);
    this.g.fx.burst('dust', this.x + Math.cos(this.aim) * 12, this.cy + Math.sin(this.aim) * 12, 6);
    sfx.crossbow();
  }

  /** Small Cannon: a bomb with every shot, as strong as the ones from the belt. */
  private fireCannon(): void {
    this.volley(FORM.cannonSpeed * this.mods.reach, BOMB.damage, { pierce: false, heavy: true, knockback: 0, look: 'cannon-ball', life: FORM.cannonLife, shell: 1 });
    const { x, y } = this.place(15, 17);
    this.g.fx.flare('pistol-flash', x, y, 0.24, { scale: 1.3, from: 0.6, angle: this.aim, originX: 0 });
    this.g.fx.burst('dust', x, y, 10);
    this.recoil(170);
    sfx.cannon();
  }

  private updateChakram(input: PlayerInput, w: ChakramWeapon): void {
    const arm = this.arm as Chakram;
    if (arm.away || !this.begins(input, this.turned('yinYang') ? FORM.discPause : w.cooldown)) return;
    const power = this.blow();
    arm.throw(this, power);
    this.repeat((from) => arm.throw(from, power * FORM.echoDamage, true));
  }

  /** The chakram is back in hand; the next throw needs a moment. */
  caught(cooldown: number): void {
    this.attackCooldown = this.cooldownFull = cooldown / this.pace;
  }

  private updateTome(input: PlayerInput, w: TomeWeapon): void {
    if (!this.begins(input, w.cooldown)) return;
    const arm = this.arm as Runes, { aimX, aimY } = input, power = this.blow();
    arm.lay(aimX, aimY, power);
    this.repeat(() => arm.lay(aimX, aimY, power * FORM.echoDamage, true));
  }

  private updateOrbs(input: PlayerInput, w: OrbsWeapon): void {
    const arm = this.arm as Orbs;
    // With no star at home one more press calls all of them back; holding the attack does not
    if (arm.spread) {
      if (input.attackPressed) arm.call();
      this.attackBuffer = 0;
      return;
    }
    if (arm.ready > 0 && this.begins(input, w.cooldown)) arm.send(input.aimX, input.aimY, this.blow());
  }

  private updateBow(dt: number, input: PlayerInput, w: BowWeapon): void {
    const quiver = this.arm instanceof Quiver ? this.arm : null;
    if (quiver && !quiver.left && !this.charging) {
      if (input.attackPressed) { sfx.locked(); this.g.teach(T.hints.quiver); }
      return;
    }
    if (!this.charging) {
      if (this.attackCooldown <= 0 && (input.attackHeld || this.attackBuffer > 0)) {
        this.charging = true;
        this.charge = 0;
        this.attackBuffer = 0;
      } else return;
    }
    if (input.attackHeld) {
      const before = this.charge;
      this.charge = Math.min(1, this.charge + (dt * this.pace) / (w.chargeTime * (this.inRhythm ? w.quick : 1)));
      this.fullT = before < 1 ? 0 : this.fullT + dt;
      if (this.charge === 1 && before < 1) {
        sfx.charged();
        this.g.fx.burst('spark', this.x + Math.cos(this.aim) * 12, this.cy + Math.sin(this.aim) * 12, 5);
      }
      return;
    }
    const q = this.charge, full = q >= 1;
    // Arrows are light: they pierce, but only the crossbow breaks shields
    this.volley((w.minSpeed + (w.maxSpeed - w.minSpeed) * q) * this.mods.reach, w.minDamage + (w.maxDamage - w.minDamage) * q, { pierce: full, heavy: false, ignites: full, knockback: 60 + q * 90, sides: this.onBeat ? 1 : undefined, sticks: !!quiver });
    if (quiver) quiver.left--;
    this.recoil(40 * q);
    this.inRhythm = this.onBeat;
    if (this.inRhythm) this.g.fx.nova(this.x + Math.cos(this.aim) * 12, this.cy + Math.sin(this.aim) * 12, 11, 0xffe9a3);
    this.charging = false;
    this.charge = 0;
    this.attackCooldown = this.cooldownFull = w.cooldown / this.pace;
    sfx.bow();
  }

  /** Returns false when the hit did not land (dodge or brief invulnerability). */
  hurt(damage: number, fromX: number, fromY: number, by: Culprit): boolean {
    if (this.dead || this.dodgeT > 0 || this.invulnerable > 0 || this.shelterT > 0 || this.g.finished) return false;
    if (this.g.trinkets.covers(fromX, fromY)) {
      this.invulnerable = 0.5;
      return true;
    }
    if (this.wards(fromX, fromY, by)) {
      this.invulnerable = 0.3;
      sfx.riposte();
      const a = Math.atan2(fromY - this.cy, fromX - this.x), x = this.x + Math.cos(a) * 13, y = this.cy + Math.sin(a) * 13;
      this.g.fx.flare('warded', x, y, 0.25);
      this.g.fx.burst('spark', x, y, 14);
      this.g.freeze(0.06);
      return true;
    }
    if (this.wardT > 0 || this.shield || this.g.pacts.serene) {
      if (this.wardT > 0) this.burstWard();
      else if (this.shield) this.shield = false;
      else this.g.pacts.spendCalm();
      this.invulnerable = 0.6;
      sfx.block();
      this.g.fx.burst('spark', this.x, this.cy, 16);
      this.g.fx.ring(this.x, this.cy);
      this.g.freeze(0.06);
      return true;
    }
    damage += this.g.spendForge(by, fromX, fromY);
    if (this.turned('bloodSteel') && !this.forgiven) damage *= FORM.bloodHurt;
    this.invulnerable = PLAYER.hurtInvulnerable + (this.has('cloak') ? CLERIC.cloakTime : 0);
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    if (!this.planted) { this.kx = Math.cos(a) * 210; this.ky = Math.sin(a) * 210; }
    this.charging = false;
    this.charge = 0;
    this.delayT = 0;
    this.raiseT = 0;
    if (!this.g.pacts.borrow(damage, fromX, fromY, by)) this.suffer(damage, fromX, fromY, by);
    else {
      this.flashT = 0.12;
      sfx.web('hero');
      this.g.freeze(0.05);
    }
    return true;
  }

  /** Riposte: whether the cut that has just begun meets a blow from there. Blades do not help against traps and explosions. */
  private wards(x: number, y: number, by: Culprit): boolean {
    if (this.guardT <= 0 || isTrap(by)) return false;
    return this.around(this.cut) || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - this.cy, x - this.x) - this.aim)) < this.cut.w.halfArc * this.breadth;
  }

  /** Takes the damage of a hit from armor and health, now or when borrowed time runs out. */
  suffer(damage: number, fromX: number, fromY: number, by: Culprit): void {
    this.pride = 0;
    this.crack();
    // Under Rust every half of a heart costs more armor than that
    const thick = this.cursed('rust') ? CURSE.rustArmor : 1, soaked = Math.min(damage, Math.ceil(this.armor / thick)), lost = damage - soaked;
    this.armor = Math.max(0, this.armor - soaked * thick);
    this.hp = Math.max(0, this.hp - lost);
    if (this.has('vengeance')) this.vengeanceT = ART.vengeanceTime;
    this.g.stats.damage += lost;
    if (lost) this.g.toll.set(by, (this.g.toll.get(by) ?? 0) + lost);
    this.flashT = 0.12;
    if (soaked) { sfx.armor(); this.g.fx.burst('spark', this.x, this.cy, 14); }
    if (lost) { sfx.hurt(); this.g.fx.burst('blood', this.x, this.cy, 14); }
    this.g.freeze(0.08);
    this.g.shake('hurt');
    this.g.events.emit('player-hurt');
    this.g.pacts.wounded(lost, fromX, fromY, by);
    this.g.trinkets.wounded(by);
    // After a penance armor alone may keep the hero on their feet
    if (this.hp === 0 && this.armor <= 0 && !this.wakeAgain()) this.die(by, fromX);
  }

  /** A piece of the Glass Blade breaks off. With the last one it is gone. */
  private crack(): void {
    if (!this.has('glass')) return;
    this.mods.damage -= ART.glassCrack;
    const gone = ++this.cracks * ART.glassCrack > ART.glassDamage - 0.01;
    sfx.lampbreak('hero');
    this.g.fx.burst('crystal', this.x + Math.cos(this.aim) * 9, this.cy + Math.sin(this.aim) * 9, gone ? 48 : 18);
    if (!gone) return;
    this.artifacts.delete('glass');
    this.spent.add('glass');
    this.g.events.emit('hint', T.hints.glass);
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

  /** The hero falls facing whoever did it; the frames are turned by LastMoments. */
  private die(by: Culprit, fromX: number): void {
    this.dead = true;
    this.imp?.destroy();
    this.candleGlow?.setVisible(false);
    this.broom.setVisible(false);
    this.sight.forEach((dot) => dot.setVisible(false));
    this.pistol?.setVisible(false);
    this.arm?.clear();
    this.echoes.clear();
    flash(this.sprite, null);
    const look = `death-${this.weapon}`;
    this.sprite.setTexture(look, 'f0').setOrigin(0.5, 1).setScale(scaleOf(look)).setRotation(0).setPosition(this.x, this.y + 1).setDepth(this.y).setAlpha(1);
    if (Math.abs(fromX - this.x) > 2) this.sprite.setFlipX(fromX < this.x);
    this.shadow.setPosition(this.x, this.y);
    this.threads.setVisible(false);
    this.g.fx.burst('blood', this.x, this.cy, 30);
    this.g.onPlayerDead(by);
  }

  placeAt(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.vx = this.vy = this.kx = this.ky = 0;
    this.dodgeT = this.guardT = this.danceT = 0;
    this.vaulting = false;
    Object.assign(this.footing, { x, y });
    this.cancelAttack();
    this.arm?.clear();
    this.echoes.clear();
    this.draw(0);
  }

  /** One frame of the hero's death, and which way they are turned: 1 is right. */
  fall(frame: number): 1 | -1 {
    this.sprite.setFrame(`f${frame}`);
    return this.sprite.flipX ? -1 : 1;
  }

  /** A place on the picture of the hero in a fight, who leans towards the target: so far ahead and so high above the feet. */
  place(ahead: number, up: number): { x: number; y: number } {
    const side = Math.cos(this.aim) < 0 ? -1 : 1, turn = Math.sin(this.aim) * side * LEAN, cos = Math.cos(turn), sin = Math.sin(turn);
    return { x: this.x + ahead * side * cos + up * sin, y: this.y + 1 + ahead * side * sin - up * cos };
  }

  /** What the hero is doing with the weapon; the legs run on their own. */
  private get stance(): number {
    if (this.dodgeT > 0) return this.turned('vault') ? POSE.windup : POSE.roll;
    if (this.delayT > 0 || this.charging || this.raiseT > 0) return POSE.windup;
    if (this.arm instanceof Beam && this.arm.burning) return POSE.attack;
    // The hand of the Dancer is empty until the chakram is back
    if (this.arm instanceof Chakram && this.arm.away) return POSE.attack;
    return this.swingT > 0 || (this.attackCooldown > 0 && this.attackReady < 0.3) ? POSE.attack : POSE.stand;
  }

  /** Things worn by the hero and the look of the weapon. The Guardian Skull is gone until it is ready again, and so is the broom while the hero sits on it. */
  private dress(): void {
    const { arm } = this, riding = this.flying && this.dodgeT <= 0, disc = arm instanceof Chakram ? arm : null;
    const held = { weapon: !(arm instanceof ThrownAxe && arm.away), white: !disc || disc.holds(0), black: !disc || disc.holds(1) }, drawn = this.pistolT > 0;
    const now = [this.artifacts.size, this.forms.size, this.shield, riding, this.g.trinkets.hatAway, held.weapon, held.white, held.black, drawn].join();
    if (now === this.dressed) return;
    this.dressed = now;
    dressHero(this.g, this.weapon, new Set([...visible(this.artifacts)].filter((id) => (id !== 'guard' || this.shield) && !(id === 'broom' && riding) && !(id === 'throwingHat' && this.g.trinkets.hatAway))), this.forms, held);
  }

  /** Somebody else has painted the hero in the meantime, so the next frame does it anew. */
  forgetLook(): void { this.dressed = ''; }

  draw(dt: number): void {
    this.dress();
    const speed = Math.hypot(this.vx, this.vy), moving = speed > 18, leaping = this.dodgeT > 0 && this.turned('vault'), rolling = this.dodgeT > 0, size = scaleOf(this.sprite.texture.key) * this.size, stance = this.stance;
    const left = rolling ? this.dodgeX < 0 : Math.cos(this.aim) < 0;
    this.anim += dt * 2.2;
    // The legs keep pace with the ground and go backwards when the hero backs away from the target
    const before = this.stride, back = Math.abs(this.vx) > speed * 0.4 && this.vx < 0 !== left;
    this.stride = moving && !rolling ? this.stride + (dt * speed * (back ? -STEPS : STEPS)) / STRIDE : 0;
    const pose = moving && !rolling ? runFrame(stance, this.stride) : stance;
    this.flashT -= dt;
    flash(this.sprite, this.flashT > 0 ? 0xffffff : null);
    // The next hit will be stronger
    if (this.flashT <= 0 && (this.featherT > 0 || this.vengeanceT > 0)) this.sprite.setTint(this.featherT > 0 ? 0xdcb8ff : 0xff9a8a);
    const blink = this.invulnerable > 0 && this.dodgeT <= 0 && Math.floor(this.invulnerable * 16) % 2 === 0;
    const breath = moving ? 0 : Math.sin(this.anim * 1.4) * 0.018;
    this.sprite.setFrame(`f${pose}`).setFlipX(left).setDepth(this.y).setAlpha(blink ? 0.35 : this.g.pacts.veiled ? 0.5 : 1).setScale(size, size * (1 + breath));
    this.shadow.setPosition(this.x, this.y).setScale(this.size);
    const way = leaping ? 1 - Phaser.Math.Clamp(this.dodgeT / this.leapTime, 0, 1) : 0, height = Math.sin(way * Math.PI);
    if (leaping) {
      // Up behind the spear and down in front of it
      this.sprite.setOrigin(0.5, 1).setPosition(this.x, this.y + 1 - height * FORM.vaultHeight).setRotation((left ? -1 : 1) * (way * 0.9 - 0.35));
      this.shadow.setScale(this.size * (1 - height * 0.35));
    // The roll turns around the middle of the ball, every other pose stands on its feet
    } else if (rolling) this.sprite.setOrigin(0.5, ROLL_ORIGIN).setPosition(this.x, this.y - 7).setAngle((1 - this.dodgeT / PLAYER.dodgeTime) * (left ? -330 : 330));
    // In a fight the hero leans towards the target above or below
    else this.sprite.setOrigin(0.5, 1).setPosition(this.x, this.y + 1).setRotation(stance === POSE.stand ? 0 : Math.sin(this.aim) * (left ? -LEAN : LEAN));
    const flying = !rolling && this.flying;
    this.broom.setVisible(flying);
    if (flying) {
      const lift = 4 + Math.sin(this.anim * 3) * 1.2;
      this.sprite.y -= lift;
      this.broom.setPosition(this.x, this.y - lift + 1).setDepth(this.y + 0.1).setFlipX(left).setScale(scaleOf('broom-flat') * this.size);
    }
    this.threads.setPosition(this.x, this.y - 1).setDepth(this.y + 0.2).setVisible(this.snareT > 0);
    // A bit of dust from under every foot that lands
    if (moving && !rolling && Math.floor((before * 2) / STEPS) !== Math.floor((this.stride * 2) / STEPS)) this.g.fx.burst('dust', this.x, this.y, 1);

    this.drawSight();
    this.drawPistol(dt, left);
  }

  /** Pistol: drawn from the belt for a moment. */
  private drawPistol(dt: number, left: boolean): void {
    if (!this.turned('pistol')) return;
    this.pistolT -= dt;
    const { aim } = this, side = left ? -1 : 1, image = this.pistol ??= this.g.add.image(0, 0, 'pistol').setScale(scaleOf('pistol') * 0.72);
    // On the picture the barrel points a little up
    image.setVisible(this.pistolT > 0 && this.dodgeT <= 0).setFlipY(left).setRotation(aim + 0.35 * side).setDepth(this.y + 0.4)
      .setPosition(this.x + Math.cos(aim) * 9 - Math.sin(aim) * 4 * side, this.cy + Math.sin(aim) * 9 + Math.cos(aim) * 4 * side);
  }

  /**
   * Three dots in front of a drawn bow show the direction, because the drawing only looks left or right.
   * They light up with the draw, blue when it is a quick one, and flash white for as long as letting go keeps the rhythm.
   */
  private drawSight(): void {
    const raised = this.raiseT * this.pace / FORM.axeRaise, show = (this.charging || this.raiseT > 0) && this.dodgeT <= 0, now = this.onBeat, gold = this.inRhythm ? 0x9fdcff : 0xffd36a;
    this.sight.forEach((dot, i) => {
      const d = 17 + i * 5, lit = Math.max(this.charge, raised) >= (i + 1) / this.sight.length;
      dot.setVisible(show).setPosition(this.x + Math.cos(this.aim) * d, this.cy - 2 + Math.sin(this.aim) * d).setDepth(this.y + 0.5)
        .setTint(now ? 0xffffff : lit ? gold : 0xa596a0).setAlpha(lit ? 1 : 0.45).setScale(now ? 1.25 : 0.75);
    });
  }
}
