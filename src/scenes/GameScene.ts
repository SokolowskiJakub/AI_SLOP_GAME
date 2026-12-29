import Phaser from 'phaser';
import { DENSITY, GATE_FRAMES, scaleOf } from '../art/images';
import { torchSpots } from '../art/decay';
import { CONTROLS_LIGHT, paintControls } from '../art/floorHints';
import { doorKey, doorSpot, paintDecal, paintPits, paintRoom } from '../art/roomPainter';
import { actionOf, codeOf, codesOf } from '../core/bindings';
import { onSteering, steering } from '../core/controls';
import { forgetTaps, isHeld, wasTapped } from '../core/keys';
import { ATTACK, padSticks } from '../core/pad';
import { Rng } from '../core/rng';
import { forgetRun, writeRun, type SavedRun } from '../core/save';
import { luckOf, randomSeed } from '../core/seed';
import { muffle, sfx } from '../core/sfx';
import { VERSION } from '../core/version';
import { playMusic, prepareMusic } from '../core/music';
import { ENEMIES, LONGEST, MAX_ATTACKERS, SHAKES, SHAKE_REST, SPAWN_WARNING, type EnemyKind } from '../data/balance';
import type { Culprit } from '../data/culprits';
import { CLERIC, GUEST, LAST_HEART, type GiftId, type GuestId } from '../data/bargains';
import { CURSE, CURSE_IDS, sealOf } from '../data/curses';
import { ART, canUse, CHOICES, FOR_SALE, ORDINARY, POOLS, sell, type ArtifactId } from '../data/artifacts';
import { FLOORS } from '../data/floors';
import { BLOWN_DRAWS, BOSS_DRAWS, CHEST_DRAWS, CLEAR_SECOND, GAINS, IRON_ARTIFACT, IRON_DRAWS, LOOSE_ART, MIMIC_DRAWS, POOL, RICH_POOL, spoils, type Loose } from '../data/loot';
import { BOMB, KEG, MOODS } from '../data/props';
import type { TrackId } from '../data/scores';
import { ARENA } from '../data/arena';
import { SHOP_ARTIFACTS, type Ware } from '../data/shop';
import { BREACH_REACH, JAR_FOE, type SecretId } from '../data/secrets';
import { SPELL_CHOICES, SPELL_IDS, SPELL_SLOTS, SPELLS, type SpellId } from '../data/spells';
import { artifactText, T } from '../i18n';
import { canTurn, FORM, FORM_IDS, MOST_FORMS, OWN_FORMS, type FormId } from '../data/transformations';
import { isForm, isUpgrade, isUseful, UPGRADES, type Card, type UpgradeId } from '../data/upgrades';
import type { WeaponId } from '../data/weapons';
import { Aiming, type Point } from '../game/aiming';
import { Bargainer } from '../game/Bargainer';
import { Boss } from '../game/Boss';
import { Enemy } from '../game/Enemy';
import { OWN_WAYS } from '../game/foes';
import { Companion } from '../game/Companion';
import { Conjured } from '../game/Conjured';
import type { Foe } from '../game/Foe';
import type { Run } from '../core/chronicle';
import { LastMoments, type Torch } from '../game/LastMoments';
import { Fx } from '../game/Fx';
import { Hazards } from '../game/Hazards';
import { Lighting } from '../game/Lighting';
import { Ambience } from '../game/Ambience';
import { Critters } from '../game/Critters';
import { Pacts } from '../game/Pacts';
import { Trinkets } from '../game/Trinkets';
import type { Quiver } from '../game/ownArms';
import { Player, type PlayerInput } from '../game/Player';
import { Props } from '../game/Props';
import { Arena } from '../game/Arena';
import { Secret } from '../game/Secret';
import { Shop } from '../game/Shop';
import { keyed } from '../ui/keyText';
import { FONT, HUD_H, ZOOM } from '../view';
import { Deck } from '../world/deck';
import { doorLook, generateDungeon, isGuest, isItem, onStand, placeStands, stockArmory, type Cost, type Decal, type Dungeon, type ItemId, type PickupSpot, type PropSpot, type Reward, type Room } from '../world/dungeon';
import { addGuest, stockGuest } from '../world/bargains';
import { stockShop } from '../world/shop';
import { DIRS, ENTRY, FlowField, FLOOR, Grid, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';

/** In a room without a fight the run is written down every so many seconds. */
const SAVE_EVERY = 1;
/** Centres of the door bars. */
const GATE_AT: Record<Dir, [number, number]> = { n: [240, 19], s: [240, 231], w: [8, 128], e: [472, 128] };
/** Bottom edges of the rubble that closes a hole during a fight. */
const HEAP_AT: Record<Dir, [number, number]> = { n: [240, 35], s: [240, 240], w: [13, 143], e: [467, 143] };

/** Bars in a door, or a heap of rubble in a hole blown in the wall. */
interface Gate { dir: Dir; bars: Phaser.GameObjects.Image; hole: boolean; padlock?: Phaser.GameObjects.Image }

export interface Shot {
  x: number; y: number; vx: number; vy: number;
  fromPlayer: boolean; damage: number; pierce: boolean; knockback: number;
  /** Who shot it, if not the hero. */
  by?: Culprit;
  /** Texture; by default the player's arrow or a cultist's orb. */
  look?: 'bolt' | 'slash' | 'web-ball' | 'page' | 'eye-bolt' | 'shot-bolt' | 'shot-surge' | 'shot-fireball' | 'shot-spirit' | 'pistol-ball' | 'cannon-ball';
  /** Staggers and breaks a guard; by default only piercing shots do. */
  heavy?: boolean;
  /** How fast it turns towards its target, in radians per second. */
  homing?: number;
  /** Whom it turns to; without it, whoever is the closest. */
  target?: Foe;
  /** Passes through walls and pillars. */
  ghost?: boolean;
  /** Flight time in seconds. */
  life?: number;
  ignites?: boolean;
  explode?: { damage: number; radius: number; knockback: number };
  /** How close it must fly to hit; by default a few pixels. */
  radius?: number;
  /** Ricochet: how many more times it bounces off walls and enemies. */
  bounces?: number;
  /** Blast Tips: hits as usual and also hurts everyone around, the hero included. */
  bursts?: boolean;
  /** Titan Gauntlet on the crossbow: takes everyone it hits along. */
  drag?: typeof ART.gauntletDrag;
  /** Small Cannon: a bomb that explodes where it hits; the size of the explosion compared with that of a bomb. */
  shell?: number;
  /** Quiver: the arrow stays where it ends its flight and waits to be called. */
  sticks?: boolean;
  /** The ball of the Pistol. */
  poisons?: boolean;
}

const WEB_FRAMES = 3;
/** How hard the explosion of the Small Cannon throws. */
const CANNON_PUSH = 240;

/** Arrows and crossbow bolts, unlike glowing magic shots. */
const isSolid = (s: Shot): boolean => s.fromPlayer && (!s.look || s.look === 'bolt');
/** Shots drawn from the side, so they turn with the direction of the flight. */
const isPointed = (s: Shot): boolean => isSolid(s) || s.look === 'web-ball' || s.look === 'pistol-ball' || s.look === 'slash' || s.look === 'eye-bolt';

interface Projectile extends Shot {
  dead: boolean;
  life: number;
  hits: Set<Foe>;
  /** Whom it drags, and how much further. */
  dragged: Map<Foe, number>;
  image: Phaser.GameObjects.Image;
}

interface Pickup { spot: PickupSpot; image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; label?: Phaser.GameObjects.Container; tag?: Phaser.GameObjects.Container }

/** How far things on the floor may be turned, in degrees; long ones can lie almost any way. */
const TILT: Partial<Record<Loose | Reward, number>> = { key: 80, twoKeys: 80, silver: 40, gold: 40, goldBar: 30, bomb: 22, twoBombs: 16 };
/** Height at which they float above their shadow. */
const HOVER = { item: 10, loose: 7 };
const floatOf = (s: PickupSpot): number => (isItem(s) ? HOVER.item : HOVER.loose) + (s.lift ?? 0);

/** An item can be taken from this distance. */
const REACH = 24;
/** From how far the description of a thing can be read. */
const READING = 50;
const CHEST_REACH = 30;
/** Without a mouse there is no cursor to stop at, so the Shadow Step goes as far as it can. */
const LEAP = 200;
const AIMING = ['aimLeft', 'aimRight', 'aimUp', 'aimDown'] as const, SPELL_ACTIONS = ['spell1', 'spell2', 'spell3'] as const;
/** With the mouse in hand these walk as well, unless the player gave them something else to do. */
const WALKING = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
/** A locked door can be opened from this distance to the place where the hero would come in. */
const LOCK_REACH = 24;

const describe = (kind: Reward, id: ItemId, weapon: WeaponId): [string, string] =>
  kind === 'artifact' ? artifactText(id as ArtifactId, weapon) : T.spells[id as SpellId];

/** What the cards are for: a new level, the power of a fallen boss or a visit to the forgotten forge. */
export type ChoiceKind = 'level' | 'boss' | 'forge' | 'pawn';

/** A new gate that grows in the wall of an arena; t: seconds since it began, below zero before that. */
interface Growth { kind: GuestId; t: number; dir?: Dir; image?: Phaser.GameObjects.Image }

interface Soul { x: number; y: number; vx: number; vy: number; age: number; xp: number; image: Phaser.GameObjects.Image }

export class GameScene extends Phaser.Scene {
  dungeon!: Dungeon;
  room!: Room;
  grid!: Grid;
  flow!: FlowField;
  player!: Player;
  pacts!: Pacts;
  conjured!: Conjured;
  trinkets!: Trinkets;
  fx!: Fx;
  props!: Props;
  enemies: Foe[] = [];
  boss: Boss | null = null;
  hazards!: Hazards;
  /** Floor number counted from zero. */
  floor = 0;
  projectiles: Projectile[] = [];
  stats = { time: 0, kills: 0, rooms: 0, damage: 0 };
  /** Who has taken how many half hearts in this run. */
  toll = new Map<Culprit, number>();
  /** From the last blow to the chronicle. */
  dying: LastMoments | null = null;
  private killer: Culprit | null = null;
  finished: 'dead' | 'won' | null = null;
  /** Upgrades waiting to be chosen; the world stands still while they are here. */
  choice: Card[] | null = null;
  choiceKind: ChoiceKind = 'level';
  /** Second Chance: the cards may still be drawn anew. Second Signature: this many cards of a level are still to be taken. */
  canRedraw = false;
  picks = 1;

  /** Decides everything about a run that chance decides, apart from what happens in a fight. */
  seed = 0;
  /** The player asked for this seed. */
  private chosen = false;
  private streams = new Map<string, Rng>();
  /** Artifacts, spells and cards of bosses, each of them once in a run. */
  private readonly deck = new Deck<ItemId | Card>();
  /** Room plans from earlier floors, so they do not repeat. */
  private seenPlans: string[] = [];
  /** The power of the defeated boss waits to be chosen. */
  private boonReady = false;
  private lighting!: Lighting;
  private ambience!: Ambience;
  critters!: Critters;
  private roomTex!: Phaser.Textures.CanvasTexture;
  private overlay!: Phaser.GameObjects.Graphics;
  private fog: Phaser.GameObjects.TileSprite[] = [];
  /** Warm light of the hero's lamp. */
  private lampGlow!: Phaser.GameObjects.Image;
  /** Objects that belong to the current room, removed when leaving it. */
  private roomObjects: Phaser.GameObjects.GameObject[] = [];
  /** Bars in the doors of this room; raised ones still show their spikes. */
  private gates: Gate[] = [];
  /** Seconds for which the dust from a cracked wall can still be seen in the dark. */
  private dust = 0;
  /** The keeper of the shop, while the hero is there. */
  private shop: Shop | null = null;
  /** What can be done in the hidden room, while the hero is there. */
  private secret: Secret | null = null;
  /** The Witch or the Cleric, while the hero is in their room. */
  private host: Bargainer | null = null;
  arena: Arena | null = null;
  /** How many floors in a row had no arena. */
  private withoutArena = 0;
  /** What the hero has done so far: below zero blood was given, above zero mercy was shown. It decides who comes after a boss. */
  leaning = 0;
  private growth: Growth | null = null;
  /** The boss of this floor has not taken a single heart. */
  private flawless = false;
  /** The freed prisoner, until the end of the floor. */
  companion: Companion | null = null;
  torches: Torch[] = [];
  pickups: Pickup[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private pending: { kind: EnemyKind; x: number; y: number; t: number; rune: Phaser.GameObjects.Image; egg?: boolean; risen?: boolean }[] = [];
  private waves: EnemyKind[][] = [];
  private souls: Soul[] = [];
  private blasts: { x: number; y: number; t: number }[] = [];
  private bombs: { x: number; y: number; t: number; full: number; image: Phaser.GameObjects.Image; /** Out of a slingshot and still in the air. */ flight?: { x: number; y: number; t: number; time: number } }[] = [];
  /** Spells lasting in the room: seconds left for frost and storm. */
  frostLeft = 0;
  private storm = { left: 0, next: 0, damage: 0 };
  private levelDelay = 0;
  private vision = 0;
  /** The first bomb and the first piece of armor of a run come with an explanation. */
  private bombSeen = false;
  private armorSeen = false;
  private taught = new Set<string>();
  private stairs: Phaser.GameObjects.Image | null = null;
  private stairsDelay = 0;
  private frozen = 0;
  private flowT = 0;
  clock = 0;
  /** The last shake of the screen and the end of the rest after it. */
  private calm = { px: 0, until: 0 };
  private transitioning = false;
  private attackPressed = false;
  private armed = false;
  private aiming = new Aiming();
  private aimMark!: Phaser.GameObjects.Image;
  /** The side by which the hero came into this room, and seconds until the run is written down again. */
  private cameFrom: Dir | null = null;
  private saveT = 0;
  /** A saved run that turned out to be broken; the scene is about to close. */
  private broken = false;

  constructor() {
    super('game');
  }

  /** hero: the weapon chosen on the selection screen; chosen: the seed comes from the player; saved: a run that goes on. */
  create(data: { seed?: number; hero?: WeaponId; chosen?: boolean; saved?: SavedRun }): void {
    this.input.setDefaultCursor('crosshair');
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.pending = [];
    this.roomObjects = [];
    this.gates = [];
    this.torches = [];
    this.waves = [];
    this.souls = [];
    this.blasts = [];
    this.bombs = [];
    this.choice = null;
    this.picks = 1;
    this.boss = null;
    this.shop = null;
    this.secret = null;
    this.host = null;
    this.leaning = 0;
    this.growth = null;
    this.companion = null;
    this.boonReady = false;
    this.floor = 0;
    this.seenPlans = [];
    this.levelDelay = 0;
    this.vision = 0;
    this.bombSeen = false;
    this.armorSeen = false;
    this.stairs = null;
    this.stats = { time: 0, kills: 0, rooms: 0, damage: 0 };
    this.toll = new Map();
    this.dying = null;
    this.killer = null;
    this.finished = null;
    this.frozen = 0;
    this.transitioning = false;
    this.attackPressed = false;
    this.armed = false;
    this.aiming = new Aiming();

    this.seed = data.seed ?? randomSeed();
    this.chosen = data.chosen ?? false;
    this.streams = new Map();
    this.deck.shuffle();
    this.withoutArena = 0;
    this.flow = new FlowField();

    const cam = this.cameras.main;
    cam.setViewport(0, HUD_H, ROOM_W * ZOOM, ROOM_H * ZOOM).setZoom(ZOOM).centerOn(ROOM_W / 2, ROOM_H / 2);
    cam.setBackgroundColor('#07050b');

    this.roomTex = this.textures.exists('room')
      ? (this.textures.get('room') as Phaser.Textures.CanvasTexture)
      : this.textures.createCanvas('room', ROOM_W * DENSITY, ROOM_H * DENSITY)!;
    this.roomTex.context.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    this.add.image(0, 0, 'room').setOrigin(0).setDepth(0).setScale(1 / DENSITY);
    // Two fog layers drift in different directions; they lie under the darkness, so they show only in the light.
    this.fog = [0.2, 0.15].map((alpha) =>
      this.add.tileSprite(TILE, 2 * TILE, ROOM_W - 2 * TILE, ROOM_H - 3 * TILE, 'fog').setOrigin(0).setDepth(8990).setTint(0x9fb0c8).setAlpha(alpha));
    this.lampGlow = this.add.image(0, 0, 'glow').setTint(0xe08a45).setBlendMode(Phaser.BlendModes.ADD).setDepth(8995);
    this.lighting = new Lighting(this);
    this.ambience = new Ambience(this);
    this.critters = new Critters(this);
    this.overlay = this.add.graphics().setDepth(9010);
    this.fx = new Fx(this);
    this.props = new Props(this);
    this.hazards = new Hazards(this);
    this.pacts = new Pacts(this);
    this.conjured = new Conjured(this);
    this.trinkets = new Trinkets(this);
    this.player = new Player(this, data.saved?.hero.weapon ?? data.hero ?? 'sword');
    this.prompt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '9px', color: '#5fe0c4', stroke: '#0b0910', strokeThickness: 2, resolution: 4, align: 'center' }).setOrigin(0.5, 0).setDepth(9021);

    this.aimMark = this.add.image(0, 0, 'aim').setDepth(9020).setVisible(false);

    // The keys are read in core/keys.ts. The browser must not do anything with them: some scroll the page, Tab leaves the game. Phaser skips events
    // that were stopped, so this comes after its own listener.
    const stop = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.altKey && !e.metaKey && (WALKING.includes(e.code) || actionOf(e.code))) e.preventDefault(); };
    window.addEventListener('keydown', stop);
    forgetTaps();
    this.input.mouse?.disableContextMenu();
    const onResume = () => this.releaseInput();
    this.events.on('resume', onResume);
    // A closed tab does not end the run
    const onLeave = () => this.keepRun();
    window.addEventListener('pagehide', onLeave);
    // The drawings on the floor of the first room show what the player holds
    const forget = onSteering(() => { if (this.room && this.atEntrance) this.paint(); });
    this.events.once('shutdown', () => { forget(); muffle(false); this.events.off('resume', onResume); window.removeEventListener('pagehide', onLeave); window.removeEventListener('keydown', stop); });

    this.broken = false;
    if (data.saved) {
      try { this.resume(data.saved); } catch (e) { return this.giveUp(e); }
    } else this.startFloor();
    cam.fadeIn(500, 7, 5, 11);
  }

  // --- The saved run -------------------------------------------------------

  /** Nobody fights and nothing is in the middle of happening, so the run can be written down as it is. */
  get atPeace(): boolean { return this.room.cleared && !this.transitioning && !this.finished && (this.secret?.busy ?? 0) <= 0; }

  /** Writes the run down, unless there is a fight: then the last page stays, the one from the door of this room. */
  keepRun(): void {
    if (this.atPeace) this.write(this.room, this.cameFrom);
  }

  /** The player goes back to the menu. What has been paid for in a hidden room is given out first. */
  leaveRun(): void {
    this.secret?.settle();
    this.keepRun();
  }

  /** The hero as they are now, at the door of the given room. */
  private write(room: Room, from: Dir | null): void {
    const { seed, chosen, floor, dungeon, streams, deck, seenPlans, withoutArena, stats, toll, leaning, flawless, boonReady, growth, companion, souls, bombSeen, armorSeen, choice, player, pacts, trinkets } = this;
    this.saveT = SAVE_EVERY;
    writeRun({
      seed, chosen, floor, dungeon, room: room.id, from, withoutArena, stats, leaning, flawless,
      streams: [...streams].map(([name, luck]) => [name, luck.state]), dealt: deck.dealt, plans: seenPlans, toll: [...toll],
      boon: boonReady, guest: growth && !growth.dir ? growth.kind : null, companion: !!companion, souls: souls.reduce((sum, s) => sum + s.xp, 0),
      told: { bomb: bombSeen, armor: armorSeen },
      table: choice && { kind: this.choiceKind, cards: choice, redraw: this.canRedraw, picks: this.picks },
      hero: player.save(), pacts: pacts.save(), trinkets: trinkets.save(),
    });
  }

  /** Goes on with a run that was left. The hero comes into the room once more, by the same door. */
  private resume(run: SavedRun): void {
    const { seed, chosen, floor, dungeon, withoutArena, stats, leaning, flawless, told, table } = run;
    Object.assign(this, { seed, chosen, floor, dungeon, withoutArena, stats, leaning, flawless });
    this.streams = new Map(run.streams.map(([name, state]) => [name, new Rng(state)]));
    this.deck.shuffle(run.dealt);
    this.seenPlans = run.plans;
    this.toll = new Map(run.toll);
    this.boonReady = run.boon;
    this.bombSeen = told.bomb;
    this.armorSeen = told.armor;
    this.player.load(run.hero);
    this.pacts.load(run.pacts);
    if (run.trinkets) this.trinkets.load(run.trinkets);
    if (run.guest) this.growth = { kind: run.guest, t: -GUEST.delay };
    if (run.companion) this.companion = new Companion(this, 240, 134);
    this.lighting.setFog(FLOORS[floor].look.fog);
    if (run.souls) this.player.gainXp(run.souls);
    if (table) {
      this.choiceKind = table.kind;
      this.choice = table.cards;
      this.canRedraw = table.redraw;
      this.picks = table.picks;
    }
    this.levelDelay = 0.7;
    this.enterRoom(dungeon.rooms[run.room], run.from);
    this.announceFloor();
  }

  /** The saved run cannot be put together again: back to the menu, which says so. */
  private giveUp(reason: unknown): void {
    console.info('The saved run could not be opened:', reason);
    this.broken = true;
    this.scene.stop('hud');
    this.scene.start('title', { lost: true });
  }

  private announceFloor(): void {
    this.time.delayedCall(350, () => this.events.emit('banner', T.floorName(this.floor)));
    // The boss track must be ready the moment its gate closes.
    this.time.delayedCall(4000, () => prepareMusic(FLOORS[this.floor].boss));
  }

  /**
   * Luck that comes from the seed. Every name has a stream of its own in every room, so what is inside a chest
   * does not depend on the barrels broken before it. of: the seed of a room, or of the run for what belongs to no room.
   */
  luck(name: string, of = this.room.seed): Rng {
    const key = `${of} ${name}`, stream = this.streams.get(key) ?? luckOf(of, name);
    this.streams.set(key, stream);
    return stream;
  }

  // --- Floors --------------------------------------------------------------

  private startFloor(): void {
    this.growth = null;
    this.lighting.setFog(FLOORS[this.floor].look.fog);
    this.flawless = false;
    const arena = this.luck('arena', this.seed).chance(ARENA.chance + ARENA.more * this.withoutArena);
    this.withoutArena = arena ? 0 : this.withoutArena + 1;
    this.dungeon = generateDungeon(this.seed + this.floor * 7919, this.floor, this.seenPlans, arena);
    this.seenPlans.push(...this.dungeon.rooms.map((r) => r.plan).filter(Boolean));
    this.dungeon.rooms.forEach((r) => this.stock(r));
    this.enterRoom(this.dungeon.rooms[0], null);
    const p = this.player;
    if (p.has('note')) this.readNote();
    if (this.companion) {
      this.companion.destroy();
      this.companion = null;
      this.events.emit('hint', T.secret.farewell);
    }
    if (p.mods.floorArmor) p.addArmor(p.mods.floorArmor);
    if (this.floor && p.has('bread')) p.heal(p.maxHp);
    const interest = this.floor && p.has('piggy') ? Math.min(ART.piggyMost, Math.floor(p.coins / ART.piggyEvery)) : 0;
    if (interest) { p.coins += interest; sfx.coin(); this.fx.gain(p.x, p.y - 28, interest, 'piggy', '#ffcf5a'); }
    this.trinkets.bury(this.dungeon);
    this.write(this.room, null);
    this.announceFloor();
  }

  /** Stairs in the arena: a lower floor or the end of the run. */
  private takeStairs(): void {
    if (this.floor === FLOORS.length - 1) return this.win();
    this.transitioning = true;
    sfx.gate();
    this.cameras.main.fadeOut(450, 7, 5, 11);
    this.time.delayedCall(480, () => {
      this.floor++;
      this.startFloor();
      this.cameras.main.fadeIn(500, 7, 5, 11);
      this.transitioning = false;
    });
  }

  private showStairs(animated: boolean): void {
    this.stairs = this.own(this.add.image(240, 128, 'stairs').setScale(scaleOf('stairs')).setDepth(5));
    if (animated) this.tweens.add({ targets: this.stairs.setAlpha(0), alpha: 1, duration: 700 });
    this.stairsDelay = animated ? 0.8 : 0;
  }

  private get onStairs(): boolean {
    return !!this.stairs && this.stairsDelay <= 0 && !this.boonReady && Math.hypot(this.player.x - 240, (this.player.y - 130) * 1.2) < 26;
  }

  /** The boss calls regular enemies for help. */
  callHelpers(again: boolean): void {
    if (this.player.has('exorcism')) {
      this.events.emit('hint', T.hints.exorcism);
      return this.fx.nova(this.player.x, this.player.cy, 120, 0xffe9a3);
    }
    const { from, budgets } = FLOORS[this.floor].helpers, helpers: EnemyKind[] = [], luck = this.luck('helpers');
    for (let left = budgets[again ? 1 : 0]; ;) {
      const fit = from.filter((kind) => ENEMIES[kind].cost <= left);
      if (!fit.length) break;
      helpers.push(luck.pick(fit));
      left -= ENEMIES[helpers[helpers.length - 1]].cost;
    }
    this.summon(helpers);
  }

  /** Without the boss its servants crumble to dust. */
  onBossDead(): void {
    this.pacts.wakeCharmed();
    this.boss = null;
    this.hazards.clear();
    this.pending.forEach((p) => p.rune.destroy());
    this.pending = [];
    for (const e of this.enemies) e.crumble();
  }

  // --- Rooms ---------------------------------------------------------------

  private enterRoom(room: Room, from: Dir | null): void {
    this.secret?.destroy();
    this.secret = null;
    this.collectSouls();
    this.blasts = [];
    this.bombs.forEach((b) => b.image.destroy());
    this.bombs = [];
    this.frostLeft = 0;
    this.storm.left = 0;
    this.roomObjects.forEach((o) => o.destroy());
    this.enemies.forEach((e) => e.destroy());
    this.projectiles.forEach((p) => p.image.destroy());
    this.pickups.forEach((p) => { this.dropPickup(p); });
    this.pending.forEach((p) => p.rune.destroy());
    this.roomObjects = [];
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.pending = [];
    this.gates = [];
    this.torches = [];
    this.stairs = null;
    this.boss = null;
    this.shop?.destroy();
    this.shop = null;
    this.host?.destroy();
    this.host = null;
    this.arena = null;
    // A gate that has begun to grow is there when the hero comes back; one that has not will wait for them
    if (this.growth?.dir) this.growth = null;
    this.hazards.clear();
    // Before the room uses any luck, so that it is the same when the run goes on
    this.write(room, from);

    this.room = room;
    this.cameFrom = from;
    if (!room.visited) {
      room.visited = true;
      this.stats.rooms++;
      if (room.kind === 'armory') this.openArmory(room);
      if (room.kind === 'shop') this.openShop(room);
      if (room.kind === 'arena') this.openArena(room);
      if (room.kind === 'secret') this.openSecret(room);
      if (isGuest(room.kind)) this.openGuest(room, room.kind);
      if (room.theme === 'grimoire') {
        placeStands(room, 'lectern', SPELL_CHOICES + this.more);
        this.events.emit('hint', T.grimoireHint);
      }
    }
    this.grid = new Grid([]);
    for (const [c, r] of room.pits) this.grid.dig(c, r);
    this.paint();

    this.props.build(room.props);
    const keeper = this.props.imageOf('keeper');
    if (keeper) this.shop = new Shop(this, keeper.spot, keeper.image);
    if (room.kind === 'secret') this.secret = new Secret(this, room);
    if (room.kind === 'arena') this.arena = new Arena(this, room);
    if (isGuest(room.kind)) this.host = new Bargainer(this, room, room.kind, this.props.imageOf(room.kind)!.image);
    for (const { x, y } of room.sleepers) this.enemies.push(new Enemy(this, 'ghoul', x, y, true));
    // In a dark room the torches are out, in a misty one every other torch burns.
    const mood = MOODS[room.mood];
    torchSpots(room).forEach((x, i) => this.addTorch(x, 22, mood.torches === 1 || (mood.torches > 0 && i % 2 === 0)));
    for (const p of room.pickups) this.showPickup(p);

    const entry = from ? ENTRY[from] : { x: 240, y: 134 };
    this.player.placeAt(entry.x, entry.y);
    this.companion?.join(entry.x, entry.y);
    this.pacts.enter(entry.x, entry.y);
    this.conjured.clear();
    this.player.shield = this.player.has('guard');
    this.player.rampage = 0;
    this.findWays();
    this.trinkets.enter(entry.x, entry.y);

    this.hangGates();
    if (room.cleared) {
      this.openDoors(false);
      if (room.kind === 'final') this.showStairs(false);
    } else {
      this.closeDoors();
      this.gatherWaves();
      if (room.kind === 'final') this.wakeBoss(entry);
      else this.spawnWave();
    }
    this.critters.fill();
  }

  /** The map of ways to whoever the enemies are after. Over a pit, on the Broom, nobody can reach the hero. */
  private findWays(): void {
    const { prey } = this.pacts, { x, y } = prey === this.player ? this.player.footing : prey;
    this.flow.build(this.grid, x, y - 3);
  }

  private paint(): void {
    const { context } = this.roomTex;
    context.clearRect(0, 0, ROOM_W, ROOM_H);
    paintRoom(context, this.room, this.floor);
    if (this.atEntrance) paintControls(context, this.player.weapon, this.player.spells.find(Boolean) ?? 'fireball');
    this.roomTex.refresh();
  }

  /** The room where a run begins; the keys are explained on its floor and nowhere else. */
  private get atEntrance(): boolean {
    return this.floor === 0 && this.room.kind === 'start';
  }

  /** Artifacts wait on their pedestals from the first moment; a hero who owns them all finds supplies. */
  private openArmory(room: Room): void {
    const ids = this.stock(room) as ArtifactId[];
    if (ids.length) stockArmory(room, ids);
    else room.pickups.push({ kind: 'heart', x: 228, y: 134 }, { kind: 'fullArmor', x: 252, y: 134 });
    this.events.emit('hint', T.armoryHint);
  }

  private openShop(room: Room): void {
    stockShop(new Rng(room.seed), room, this.stock(room) as ArtifactId[]);
    this.events.emit('hint', T.shop.hint);
  }

  private dealArtifacts(luck: Rng, pool: readonly ArtifactId[], count: number): ArtifactId[] {
    return this.deck.deal(luck, pool, count, (id) => canUse(id, this.player));
  }

  /**
   * What waits in a room, dealt as soon as the floor is made. Asked again at the door, because by then the hero may have
   * the Bone Dice, which add one more thing to a choice, or something may be of no use any more.
   */
  private stock(room: Room): ItemId[] {
    const luck = this.luck('goods', room.seed), p = this.player;
    const fill = <T extends ItemId>(pool: readonly T[], count: number, fits: (id: T) => boolean): void => {
      const kept = (room.goods as T[]).filter(fits);
      room.goods = [...kept, ...this.deck.deal(luck, pool, count - kept.length, fits)];
    };
    const artifacts = (pool: readonly ArtifactId[], count: number) => fill(pool, count, (id) => canUse(id, p));
    const spells = (count: number) => fill(SPELL_IDS, count, (id) => !p.spells.includes(id));
    if (room.kind === 'armory') artifacts(POOLS.armory, CHOICES.armory + this.more);
    else if (room.kind === 'shop') artifacts(FOR_SALE, SHOP_ARTIFACTS + (p.has('loyalty') ? ART.loyaltyMore : 0));
    else if (room.kind === 'arena') artifacts(POOLS.armory, 1);
    else if (room.reward === 'spell') spells(SPELL_CHOICES + this.more);
    else if (room.plan === 'book') spells(1);
    else if (room.plan === 'remains' || room.plan === 'lair') artifacts(ORDINARY, 1);
    else if (room.plan === 'maproom') {
      artifacts(['map'], 1);
      artifacts(['note'], 1);
      artifacts(ORDINARY, 1);
    }
    return room.goods;
  }

  /** The prize can be seen from the first moment, but the bars open only for whoever wins. */
  private openArena(room: Room): void {
    const [id] = this.stock(room) as ArtifactId[], cage = room.props.find((q) => q.kind === 'prizecage')!;
    if (id) room.pickups.push({ kind: 'artifact', id, offer: false, caged: true, ...onStand(cage) });
    this.events.emit('hint', T.arena.hint);
  }

  private gatherWaves(): void {
    this.waves = this.room.waves.map((w) => [...w]);
    this.foreseen = undefined;
    this.pondered = null;
    if (this.player.cursed('guest')) this.waves[0]?.push(this.luck('guest').pick(FLOORS[this.floor].late));
  }

  /** The bell of the arena has been struck. */
  callWaves(): void {
    this.gatherWaves();
    this.shutIn();
    this.spawnWave();
  }

  /** Between two waves of the arena something may drop, as after a small fight. */
  breather(): void {
    const luck = this.luck('breather');
    if (luck.chance(ARENA.loot)) this.dropLoot(240, 152, luck, (kind) => this.wanted(kind));
  }

  /** Vampirism does not let the hero find hearts. */
  private wanted(kind: Loose): boolean {
    const p = this.player;
    return !p.turned('vampirism') || p.forgiven || !GAINS[kind].heal;
  }

  /** The rats have run away with everything that was for sale. */
  emptyShelves(): void {
    for (const p of [...this.pickups]) if (p.spot.price) this.removePickup(p, 'dust');
  }

  /** The boss waits at the centre of the arena, or a bit further away when the hero enters from the top or bottom. */
  private wakeBoss(entry: { x: number; y: number }): void {
    const id = FLOORS[this.floor].boss;
    this.boss = new Boss(this, id, 240, entry.x === 240 ? (entry.y < 134 ? 178 : 92) : 134);
    this.enemies.push(this.boss);
    this.events.emit('banner', T.bosses[id][0]);
    this.events.emit('hint', T.bosses[id][1]);
  }

  own<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.roomObjects.push(o);
    return o;
  }

  private addTorch(x: number, y: number, lit: boolean): void {
    const sprite = this.own(this.add.image(x, y + 9, lit ? 'torch' : 'torch-out', lit ? 'f0' : undefined).setOrigin(0.5, 1).setScale(scaleOf('torch')).setDepth(8));
    if (!lit) return;
    const glow = this.own(this.add.image(x, y + 6, 'glow').setTint(0xd0702f).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setDepth(9005));
    this.torches.push({ sprite, glow, phase: Math.random() * 10 });
  }

  private hangGates(): void {
    const { room } = this, open = (dir: Dir) => isGuest(doorLook(room, dir)), dirs = Object.keys(room.doors) as Dir[];
    this.gates = dirs.filter((dir) => !open(dir)).map((dir) => this.hangGate(dir));
    for (const dir of dirs) if (open(dir)) this.grid.setDoor(dir, true);
  }

  private hangGate(dir: Dir): Gate {
    if (this.room.hole === dir) {
      const [x, y] = HEAP_AT[dir];
      return { dir, hole: true, bars: this.own(this.add.image(x, y, 'heap').setOrigin(0.5, 1).setScale(scaleOf('heap')).setDepth(dir === 's' ? 9 : y).setVisible(false)) };
    }
    const key = doorKey('gate', dir, doorLook(this.room, dir)), { x, y } = doorSpot(dir, key, GATE_FRAMES);
    const bars = this.own(this.add.image(x, y, key, 'f0').setOrigin(0).setScale(1 / DENSITY).setDepth(9));
    if (!this.lockedDoor(dir)) return { dir, bars, hole: false };
    const lock = dir === 'n' || dir === 's' ? 'lock' : 'lock-side';
    return { dir, hole: false, bars: bars.setFrame(`f${GATE_FRAMES - 1}`), padlock: this.own(this.add.image(...GATE_AT[dir], lock).setScale(scaleOf(lock)).setDepth(10)) };
  }

  /** Whether the room behind this door is still locked. */
  private lockedDoor(dir: Dir): boolean {
    const to = this.room.doors[dir];
    return to !== undefined && this.dungeon.rooms[to].locked;
  }

  /** A locked door at hand. */
  private nearestLock(): Dir | undefined {
    if (!this.room.cleared || this.transitioning) return undefined;
    return this.gates.find(({ dir }) => this.lockedDoor(dir) && Math.hypot(this.player.x - ENTRY[dir].x, this.player.y - ENTRY[dir].y) < LOCK_REACH)?.dir;
  }

  /** A key opens a locked door for good. */
  private unlock(dir: Dir): void {
    const p = this.player, free = p.has('keyring'), gate = this.gates.find((g) => g.dir === dir)!, [x, y] = GATE_AT[dir];
    if (!p.keys && !free) {
      sfx.locked();
      this.events.emit('hint', T.door.needKey);
      this.tweens.add({ targets: gate.padlock, x: x + 1.5, duration: 45, yoyo: true, repeat: 3 });
      return;
    }
    if (!free) p.keys--;
    this.dungeon.rooms[this.room.doors[dir]!].locked = false;
    sfx.unlock();
    this.fx.burst('spark', x, y, 16);
    const { padlock } = gate;
    if (padlock) {
      padlock.setTexture(dir === 'n' || dir === 's' ? 'lock-broken' : 'lock-broken-side');
      this.tweens.add({ targets: padlock, y: y + 12, alpha: 0, delay: 180, duration: 380, ease: 'Quad.easeIn', onComplete: () => padlock.destroy() });
    }
    this.grid.setDoor(dir, true);
    this.slideGates(false, [gate]);
  }

  /** Slides the bars in all doors; closing they fall fast, opening they go up slowly. A hole in the wall gets filled with rubble. */
  private slideGates(closing: boolean, gates = this.gates.filter(({ dir }) => !this.lockedDoor(dir))): void {
    for (const { bars, dir, hole } of gates) {
      if (hole) {
        bars.setVisible(closing);
        this.fx.burst('stone', ...GATE_AT[dir], 20);
        continue;
      }
      const at = { q: closing ? 0 : 1 };
      this.tweens.add({
        targets: at, q: closing ? 1 : 0, delay: closing ? 90 : 0, duration: closing ? 170 : 420, ease: closing ? 'Quad.easeIn' : 'Sine.easeInOut',
        onUpdate: () => bars.active && bars.setFrame(`f${Math.round(at.q * (GATE_FRAMES - 1))}`),
        onComplete: () => { if (closing && bars.active) this.fx.burst('dust', ...GATE_AT[dir], 8); },
      });
    }
    if (gates.some((gate) => gate.hole)) sfx.crumble();
    if (gates.some((gate) => !gate.hole)) sfx.gate();
  }

  private closeDoors(): void {
    for (const { dir } of this.gates) this.grid.setDoor(dir, false);
    this.slideGates(true);
  }

  private openDoors(animated: boolean): void {
    for (const { dir } of this.gates) if (!this.lockedDoor(dir)) this.grid.setDoor(dir, true);
    if (animated) this.slideGates(false);
  }

  /** A fight that starts in a peaceful room: the way out closes until everybody is dead. */
  startFight(enemies: Foe[]): void {
    this.enemies.push(...enemies);
    if (!this.room.cleared) return;
    this.waves = [];
    this.shutIn();
  }

  /** Closes the ways out of a peaceful room. */
  private shutIn(): void {
    this.room.cleared = false;
    this.closeDoors();
    // Nobody may stand in the passage when it closes
    const p = this.player;
    if (this.grid.boxHits(p.x, p.y - 3, 4, 3)) for (const { dir } of this.gates) if (Math.hypot(ENTRY[dir].x - p.x, ENTRY[dir].y - p.y) < 40) Object.assign(p, ENTRY[dir]);
  }

  private spawnWave(): void {
    const wave = this.waves.shift(), next = this.waves[0];
    if (!wave) return;
    this.trinkets.waveCalled();
    this.summon(wave, this.foreseen);
    this.foreseen = next && this.player.has('crystalBall') ? this.places(next) : undefined;
    if (this.foreseen) this.trinkets.foresee(this.foreseen);
  }

  /** Crystal Ball: places of the next wave, chosen ahead. */
  private foreseen?: { x: number; y: number }[];

  /** Free spots away from the hero and from each other. */
  private places(wave: EnemyKind[]): { x: number; y: number }[] {
    const taken: { x: number; y: number }[] = [], luck = this.luck('places');
    for (let n = 0; n < wave.length; n++) {
      let best = { x: 240, y: 134 }, bestScore = -1;
      for (let i = 0; i < 60; i++) {
        const c = luck.int(FLOOR.c0 + 1, FLOOR.c1 - 1), r = luck.int(FLOOR.r0 + 1, FLOOR.r1 - 1), charm = luck.range(0, 25);
        const x = c * TILE + 8, y = r * TILE + 11;
        if (this.grid.boxHits(x, y - 3, 7, 4) || !this.reachable(x, y)) continue;
        const away = Math.min(110, Math.hypot(x - this.player.x, y - this.player.y));
        const apart = Math.min(50, ...taken.map((t) => Math.hypot(t.x - x, t.y - y)));
        const score = away * 2 + apart + charm;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
      }
      taken.push(best);
    }
    return taken;
  }

  /** Summoning circles; enemies step out of them after a moment. */
  private summon(wave: EnemyKind[], spots = this.places(wave)): void {
    const luck = this.luck('delays');
    wave.forEach((kind, i) => {
      const { x, y } = spots[i], rune = this.add.image(x, y - 1, 'rune').setDepth(9002).setTint(0xc23a3a).setAlpha(0).setScale(0.4);
      this.tweens.add({ targets: rune, alpha: 0.9, scale: 1, duration: SPAWN_WARNING * 800 });
      this.pending.push({ kind, x, y, t: SPAWN_WARNING + luck.range(0, 0.25), rune });
    });
    sfx.spawn();
  }

  /** Eggs on the floor that an enemy crawls out of after a moment. */
  hatch(kind: EnemyKind, x: number, y: number, delay: number): void {
    const egg = this.add.image(x, y + 3, 'eggs').setOrigin(0.5, 1).setScale(scaleOf('eggs') * 0.45).setDepth(y);
    this.tweens.add({ targets: egg, scaleX: scaleOf('eggs') * 0.75, scaleY: scaleOf('eggs') * 0.6, duration: 130, yoyo: true, repeat: -1 });
    this.pending.push({ kind, x, y, t: delay, rune: egg, egg: true });
  }

  /** Restless Dead: somebody the hero has just killed gets up once more. */
  riseAgain(kind: EnemyKind, x: number, y: number): void {
    const rune = this.add.image(x, y - 1, 'rune').setDepth(9002).setTint(0x7fd08a).setAlpha(0).setScale(0.4);
    this.tweens.add({ targets: rune, alpha: 0.8, scale: 0.8, duration: CURSE.restlessTime * 800 });
    this.pending.push({ kind, x, y, t: CURSE.restlessTime, rune, risen: true });
  }

  /** An enemy of any kind; it is not in the room yet. */
  newEnemy(kind: EnemyKind, x: number, y: number): Enemy { return new (OWN_WAYS[kind] ?? Enemy)(this, kind, x, y); }

  /** Whether only one enemy is left in this fight. */
  get lastOne(): boolean { return this.enemies.length === 1 && !this.pending.length && !this.waves.length; }

  private updateSpawns(dt: number): void {
    for (const p of this.pending) {
      p.t -= dt;
      if (p.t > 0) continue;
      p.rune.destroy();
      const enemy = this.newEnemy(p.kind, p.x, p.y);
      if (p.risen) { enemy.risen = true; enemy.hp = enemy.barHp = enemy.maxHp * CURSE.restlessHp; }
      if (this.frostLeft > 0) enemy.freeze(this.frostLeft);
      this.enemies.push(enemy);
      if (!p.egg && !p.risen) this.trinkets.arrived(enemy);
      if (p.egg) sfx.hatch();
      this.fx.burst(p.egg ? 'ichor' : 'ember', p.x, p.y - 6, 12);
    }
    this.pending = this.pending.filter((p) => p.t > 0);
    if (this.room.cleared || this.enemies.length || this.pending.length || this.finished || this.pacts.wakeCharmed()) return;
    if (!this.waves.length) this.clearRoom();
    else if (!this.arena || this.arena.rested(dt)) this.spawnWave();
  }

  private clearRoom(): void {
    if (this.room.kind === 'final') this.flawless = !this.pacts.wounds;
    this.room.cleared = true;
    this.player.roomCleared();
    this.pacts.fightEnds();
    this.conjured.fightEnds();
    this.trinkets.fightEnds();
    for (const p of this.projectiles) if (!p.fromPlayer) { p.dead = true; this.fx.burst('violet', p.x, p.y, 6); }
    this.openDoors(true);
    this.levelDelay = 0.7;
    const p = this.player, { reward } = this.room, fits = (kind: Loose) => this.wanted(kind);
    if (this.room.kind === 'final') {
      this.expectGuest();
      this.showStairs(true);
      this.levelDelay = 1.6;
      this.boonReady = this.floor < FLOORS.length - 1;
      for (let i = 0; i < BOSS_DRAWS; i++) this.dropLoot(200 + i * 80, 134, this.luck('spoils'), fits);
      this.events.emit('banner', T.stairsOpen);
      return;
    }
    if (this.room.kind === 'secret') { this.secret?.won(); return; }
    if (this.arena) return this.finishArena();
    // One thing per room: an offer or a draw. A second one is a rare treat.
    if (reward) this.offer(reward);
    const luck = this.luck('spoils'), { chance, better } = spoils(p.mods.luck + (this.room.waves.length === LONGEST.waves ? LONGEST.luck : 0)), lucky = !reward && luck.chance(chance);
    if (lucky) this.dropLoot(240, 134, luck, fits, luck.chance(better) ? RICH_POOL : POOL);
    if ((lucky || reward) && luck.chance(CLEAR_SECOND)) this.dropLoot(264, 138, luck, fits);
  }

  /** The prize is free. When there was no artifact left to put into the cage, good things from the common pool. */
  private finishArena(): void {
    this.arena!.won();
    const prize = this.pickups.find((p) => p.spot.caged);
    if (!prize) return this.spill(IRON_DRAWS, 240, 150, this.luck('spoils'), IRON_DRAWS);
    delete prize.spot.caged;
  }

  /** One random thing from the common pool, or from the given part of it. */
  dropLoot(x: number, y: number, luck: Rng, fits?: (kind: Loose) => boolean, pool = POOL): void {
    this.dropLoose(luck.weighted(pool, fits), x, y);
  }

  /** What falls out of a chest: this many random things in front of it, the first few of them from the better part of the pool. */
  private spill(draws: number, x: number, y: number, luck: Rng, rich = 0): void {
    for (let i = 0; i < draws; i++) this.dropLoot(x + (i - (draws - 1) / 2) * 19, y + 20 + (i % 2) * 7, luck, undefined, i < rich ? RICH_POOL : POOL);
  }

  /** The same, but only good things. */
  dropRich(draws: number, x: number, y: number, luck: Rng): void { this.spill(draws, x, y, luck, draws); }

  /** A heart, armor, key, bomb or coin on the floor; picked up by walking over it. */
  dropLoose(kind: Loose, x0: number, y0: number): void {
    const { x, y } = this.freeSpot(x0, y0);
    const spot = { kind, x, y };
    this.room.pickups.push(spot);
    this.showPickup(spot);
    this.fx.burst('spark', x, y - 5, 10);
  }

  /** Whether the hero can get to this place; tiles sealed behind rocks do not count. */
  reachable(x: number, y: number): boolean {
    return this.flow.at(Math.floor(x / TILE), Math.floor((y - 3) / TILE)) >= 0;
  }

  /** Whether the hero can appear at this place; jumping behind rocks could trap them. */
  canStand(x: number, y: number): boolean {
    return !this.grid.boxHits(x, y - 3, 4, 3) && this.reachable(x, y);
  }

  /** Where the hero can stand, as close to the given place as possible. */
  footingNear(x: number, y: number): { x: number; y: number } { return this.canStand(x, y) ? { x, y } : this.freeSpot(x, y); }

  /** The nearest spot the hero can reach, so nothing drops inside a pillar or behind rocks. */
  private freeSpot(x: number, y: number): { x: number; y: number } {
    this.findWays();
    for (let d = 0; d < 160; d += 6)
      for (let a = 0; a < 6.28; a += 0.785) {
        const at = { x: x + Math.cos(a + 1.57) * d, y: y + Math.sin(a + 1.57) * d };
        if (!this.grid.boxHits(at.x, at.y - 3, 5, 4) && this.reachable(at.x, at.y)) return at;
      }
    return { ...this.player.footing };
  }

  /** Opens a chest: a wooden one always, an iron one with a key. One of the odd ones has teeth. */
  private openChest(spot: PropSpot): void {
    const p = this.player;
    if (spot.holds === 'mimic') {
      const mimic = new Enemy(this, 'mimic', (spot.c + 0.5) * TILE, (spot.r + 1) * TILE + 2);
      this.props.take(spot);
      mimic.rise();
      sfx.mimic();
      this.shake('thud');
      this.fx.burst('wood', mimic.x, mimic.cy, 16);
      this.startFight([mimic]);
      this.events.emit('hint', T.secret.bites);
      return;
    }
    const luck = this.luck(`${spot.kind} ${spot.c} ${spot.r}`);
    if (spot.kind === 'strongbox') {
      const free = p.has('keyring');
      if (!p.keys && !free) { sfx.locked(); this.events.emit('hint', T.chest.needKey); return; }
      if (!free) p.keys--;
      return this.emptyChest(spot);
    }
    const { x, y } = this.props.open(spot);
    sfx.chest();
    this.spill(CHEST_DRAWS, x, y, luck);
  }

  /** Everything from an iron chest: an artifact or a few things. */
  private emptyChest(spot: PropSpot): void {
    const luck = this.luck(`${spot.kind} ${spot.c} ${spot.r}`), { x, y } = this.props.open(spot);
    sfx.chest();
    if (this.hidesArtifact(luck)) return this.offer('artifact', spot);
    this.spill(IRON_DRAWS, x, y, luck, 1);
    this.events.emit('hint', T.chest.iron);
  }

  private hidesArtifact(luck: Rng): boolean { return luck.chance(IRON_ARTIFACT * (this.player.has('keyring') ? ART.keyringLuck : 1)); }

  /** A bomb next to an iron chest: half of the things survive and an artifact never does. The Sapper's Belt loses nothing. */
  private blowChest(x: number, y: number): void {
    const spot = this.room.cleared && this.props.chestNear(x, y, BOMB.radius + 6, true);
    if (!spot) return;
    if (this.player.has('belt')) return this.emptyChest(spot);
    const luck = this.luck(`${spot.kind} ${spot.c} ${spot.r}`), lost = this.hidesArtifact(luck) ? this.dealArtifacts(luck, POOLS.chest, 1)[0] : undefined, at = this.props.blow(spot, lost);
    this.spill(BLOWN_DRAWS, at.x, at.y, luck);
    this.events.emit('hint', lost ? T.chest.burned(T.artifacts[lost][0]) : T.chest.blown);
  }

  /** Bone Dice add one more thing to every choice, apart from the iron chest, which offers a single one. */
  private get more(): number { return this.player.has('dice') ? 1 : 0; }

  /** Puts spells on the lecterns of the Grimoire, or an artifact on top of the iron chest that hid it. */
  private offer(kind: Reward, chest?: PropSpot): void {
    const ids = kind === 'artifact' ? this.dealArtifacts(this.luck('chest artifacts'), POOLS.chest, CHOICES.chest) : this.stock(this.room);
    const stands = chest ? [chest] : this.room.props.filter((q) => q.kind === 'lectern'), { x, y } = chest ? onStand(chest) : { x: 240, y: 134 };
    if (!ids.length) { this.dropLoose('heart', x - 12, y); this.dropLoose('armor', x + 12, y); return; }
    ids.forEach((id, i) => {
      const spot = { kind, id, offer: true, ...(stands[i] ? onStand(stands[i]) : this.freeSpot(x + (i - (ids.length - 1) / 2) * 160, y)) };
      this.room.pickups.push(spot);
      this.showPickup(spot);
      this.fx.burst('spark', spot.x, spot.y - (stands[i] ? 26 : 6), 14);
      if (!chest) return;
      const { image } = this.pickups.at(-1)!;
      this.tweens.add({ targets: image, scale: { from: image.scale * 0.25, to: image.scale }, duration: 340, ease: 'Back.Out' });
    });
    sfx.artifact();
    if (ids.length > 1) this.events.emit('hint', T.chooseOne);
  }

  /** One random artifact on the floor. When there are none left, supplies. */
  giveArtifact(x: number, y: number): void {
    const [id] = this.dealArtifacts(this.luck('gift'), ORDINARY, 1);
    if (!id) { this.dropLoose('heart', x - 12, y); this.dropLoose('armor', x + 12, y); return; }
    const spot: PickupSpot = { kind: 'artifact', id, offer: false, ...this.freeSpot(x, y) };
    this.room.pickups.push(spot);
    this.showPickup(spot);
    this.fx.burst('spark', spot.x, spot.y - 6, 14);
    sfx.artifact();
  }

  private dropPickup(p: Pickup): void {
    p.image.destroy();
    p.shadow.destroy();
    p.label?.destroy();
    p.tag?.destroy();
  }

  /** Name and description over an item, shown when the hero comes close; cost: what the Witch wants for it. */
  private itemLabel(kind: Reward, id: ItemId, x: number, y: number, cost?: Cost): Phaser.GameObjects.Container {
    const [name, about] = describe(kind, id, this.player.weapon);
    const style = { fontFamily: FONT, resolution: 4, stroke: '#0b0910', strokeThickness: 2 };
    const color = { artifact: '#5fe0c4', spell: '#c79bf0' }[kind];
    const wordWrap = { width: 196 };
    const desc = this.add.text(0, 0, about, { ...style, fontSize: '8px', color: '#c2b6ab', align: 'center', wordWrap }).setOrigin(0.5, 1);
    const text = cost && (cost.curse ? `${T.curses[cost.curse][0]}: ${T.curses[cost.curse][1]}` : T.witch.forever(cost.hearts));
    const price = text ? this.add.text(0, 0, text, { ...style, fontSize: '8px', color: '#f0776a', align: 'center', wordWrap }).setOrigin(0.5, 1) : null;
    if (price) desc.setY(-price.height - 1);
    const title = this.add.text(0, desc.y - desc.height - 1, name, { ...style, fontSize: '11px', color }).setOrigin(0.5, 1);
    const back = this.add.rectangle(0, 2, Math.max(desc.width, title.width, price?.width ?? 0) + 10, title.height - title.y + 4, 0x0b0910, 0.72).setOrigin(0.5, 1);
    return this.add.container(Phaser.Math.Clamp(x, 14 + back.width / 2, ROOM_W - 14 - back.width / 2), y - 25, [back, desc, title, ...(price ? [price] : [])]).setDepth(9020).setVisible(false);
  }

  /** Chained hearts or the seal of a curse, hung on the front of a stand. */
  private costTag(spot: PickupSpot, { hearts, curse }: Cost): Phaser.GameObjects.Container {
    const pictures = curse ? [sealOf(curse)] : new Array<string>(hearts!).fill('heartBound');
    return this.add.container(spot.x, spot.y - 7, pictures.map((key, i) => { const image = this.add.image((i - (pictures.length - 1) / 2) * 13, 0, key); return image.setScale(15 / Math.max(image.width, image.height)); })).setDepth(spot.y - 1);
  }

  /** The price of a thing for sale, on the front of its cushion. */
  private priceTag(spot: PickupSpot, price: number): Phaser.GameObjects.Container {
    const text = this.add.text(-1, 0, String(price), { fontFamily: FONT, fontSize: '10px', color: '#ffcf5a', stroke: '#0b0910', strokeThickness: 2, resolution: 4 }).setOrigin(1, 0.5);
    const coin = this.add.image(0, 0, 'coin').setOrigin(0, 0.5).setScale(scaleOf('coin') * 0.7), wide = text.width + coin.displayWidth;
    text.setX(text.width - wide / 2 - 0.5);
    coin.setX(text.x + 0.5);
    return this.add.container(spot.x, spot.y - 8, [this.add.rectangle(0, 0, wide + 6, 11, 0x0b0910, 0.72), text, coin]).setDepth(spot.y - 1);
  }

  private showPickup(spot: PickupSpot): void {
    const lift = spot.lift ?? 0;
    const image = this.add.image(spot.x, spot.y - floatOf(spot), isItem(spot) ? spot.id : LOOSE_ART[spot.kind] ?? spot.kind).setDepth(spot.y);
    image.setScale(scaleOf(image.texture.key));
    // The turn depends only on the spot, so a thing lies the same way when the hero comes back.
    const turn = Math.abs(Math.sin(spot.x * 12.9898 + spot.y * 78.233) * 43758.5453) % 1;
    image.setFlipX((turn * 10) % 1 < 0.5).setAngle((turn * 2 - 1) * (TILT[spot.kind] ?? 12));
    const shadow = this.add.image(spot.x, spot.y + 1, 'item-shadow').setDepth(6).setScale(Math.max(0.6, image.displayWidth / 16)).setVisible(!lift);
    const label = isItem(spot) ? this.itemLabel(spot.kind, spot.id, spot.x, spot.y - (lift && lift - 6), spot.cost) : undefined;
    this.pickups.push({ spot, image, shadow, label, tag: spot.price ? this.priceTag(spot, this.priceOf(spot.price)) : spot.cost ? this.costTag(spot, spot.cost) : undefined });
  }

  private checkDoors(): void {
    if (!this.room.cleared || this.transitioning) return;
    const { x, y } = this.player;
    const dir: Dir | null = y < 24 ? 'n' : y > 234 ? 's' : x < 9 ? 'w' : x > 471 ? 'e' : null;
    if (!dir) return;
    const to = this.room.doors[dir];
    if (to === undefined || this.lockedDoor(dir)) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(130, 7, 5, 11);
    this.time.delayedCall(145, () => {
      this.enterRoom(this.dungeon.rooms[to], DIRS[dir].opposite);
      this.cameras.main.fadeIn(180, 7, 5, 11);
      this.transitioning = false;
    });
  }

  // --- The Witch and the Cleric --------------------------------------------

  /** The chance of a gate after the boss of this floor. A boss that takes no heart raises it, so during the fight it shows what is still to be won. */
  get guestChance(): number {
    if (!this.floor || this.floor === FLOORS.length - 1) return 0;
    const flawless = this.room.kind === 'final' && !this.room.cleared ? !this.pacts.wounds : this.flawless;
    return GUEST.chance + (flawless ? GUEST.unhurt : 0);
  }

  /** After a boss that is neither the first nor the last one, luck decides whether somebody comes, and the way of playing helps to decide who. */
  private expectGuest(): void {
    const luck = this.luck('guest'), comes = luck.chance(this.guestChance), witch = luck.chance(GUEST.witch - Math.sign(this.leaning) * GUEST.lean);
    if (comes) this.growth = { kind: witch ? 'witch' : 'cleric', t: -GUEST.delay };
  }

  /** The gate waits until the hero has chosen the power of the boss, and then grows out of the wall. */
  private grow(dt: number): void {
    const g = this.growth, { room } = this;
    if (!g || room.kind !== 'final' || this.boonReady || this.player.pendingLevels > 0 || this.souls.length) return;
    const before = g.t;
    g.t += dt;
    if (g.t < 0) return;
    if (before < 0) {
      const dir = addGuest(this.dungeon.rooms, room, g.kind);
      if (!dir) { this.growth = null; return; }
      const key = doorKey('arch', dir, g.kind), { x, y } = doorSpot(dir, key);
      Object.assign(g, { dir, image: this.own(this.add.image(x, y, key).setOrigin(0).setScale(1 / DENSITY).setDepth(8)) });
      if (g.kind === 'witch') sfx.thorngate(); else sfx.whitegate();
      this.shake('thud');
    }
    const q = Math.min(1, g.t / GUEST.growth), { width, height } = g.image!, [x, y] = GATE_AT[g.dir!];
    g.image!.setCrop(0, height * (1 - q), width, height * q).setAlpha(0.4 + q * 0.6);
    if (Math.random() < 0.5) this.fx.burst(g.kind === 'witch' ? 'ichor' : 'spark', x + Math.random() * 36 - 18, y + 14 - q * 26 + Math.random() * 8, 1);
    if (Math.random() < 0.3) this.fx.burst('stone', x + Math.random() * 32 - 16, y + 12, 1);
    if (q < 1) return;
    this.growth = null;
    g.image!.destroy();
    this.paint();
    this.grid.setDoor(g.dir!, true);
    this.fx.burst(g.kind === 'witch' ? 'blood' : 'spark', x, y, 40);
    this.fx.burst('dust', x, y, 20);
    this.events.emit('hint', T.gates[g.kind]);
  }

  private openGuest(room: Room, kind: GuestId): void {
    const free = CURSE_IDS.filter((id) => !this.player.cursed(id));
    stockGuest(this.luck('bargain'), room, kind, this.dealArtifacts(this.luck(`${kind} artifacts`), POOLS[kind], CHOICES[kind]), free);
    this.events.emit('hint', T[kind].hint);
  }

  /** The hero stands in front of something that the Witch or the Cleric has laid out. */
  get browsing(): boolean { return !!this.host && !!this.nearestItem(); }

  /** Pays the Witch with hearts or with a curse. She never takes the last heart. */
  private strike(p: Pickup, { hearts, curse }: Cost): void {
    const me = this.player;
    if (!isItem(p.spot)) return;
    if (hearts && me.maxHp - hearts * 2 < LAST_HEART) { this.host?.refuse(); return; }
    this.host?.sold(p.spot.id as GiftId, !!curse);
    this.fx.burst(curse ? 'violet' : 'blood', me.x, me.cy, 30);
    this.shake('thud');
    if (hearts) me.loseHearts(hearts * 2);
    if (curse) me.takeCurse(curse);
    this.take(p, 0);
    if (curse) this.events.emit('hint', T.witch.regret(...T.curses[curse]));
  }

  // --- Hidden rooms --------------------------------------------------------

  /** Gunpowder close to the cracked wall opens the way to the hidden room. */
  private breach(x: number, y: number): void {
    const { room } = this, { crack } = room;
    if (!crack || Math.hypot(GATE_AT[crack.dir][0] - x, GATE_AT[crack.dir][1] - y) > BREACH_REACH) return;
    const { dir, to } = crack, at = GATE_AT[dir];
    delete room.crack;
    room.hole = dir;
    room.doors[dir] = to;
    this.paint();
    const gate = this.hangGate(dir);
    this.gates.push(gate);
    gate.bars.setVisible(!room.cleared);
    this.grid.setDoor(dir, room.cleared);
    sfx.wallbreak();
    this.shake('blast');
    this.fx.burst('stone', ...at, 60);
    this.fx.burst('dust', ...at, 40);
    this.events.emit('hint', T.secret.breach);
  }

  /** Dust falls from the cracked wall, so whoever looks around will notice it. */
  private crumble(dt: number): void {
    const dir = this.room.crack?.dir;
    this.dust -= dt;
    if (!dir || Math.random() > dt * 0.8) return;
    this.dust = 0.7;
    const along = (Math.random() - 0.5) * 22;
    if (dir === 'n') this.fx.burst('dust', 240 + along, 24, 7);
    else this.fx.burst('dust', dir === 'w' ? 18 : 462, 128 + along, 6);
  }

  /** Adds to a hidden room what depends on the hero. */
  private openSecret(room: Room): void {
    const id = room.plan as SecretId, [found] = this.stock(room);
    const lay = (kind: Reward, at: { x: number; y: number; lift?: number }) =>
      room.pickups.push(...(found ? [{ kind, id: found, offer: false, ...at } as const] : [{ kind: 'heart', x: at.x - 10, y: at.y } as const, { kind: 'armor', x: at.x + 10, y: at.y } as const]));
    const standing = (kind: PropSpot['kind']) => onStand(room.props.find((q) => q.kind === kind)!);
    if (id === 'remains') lay('artifact', { x: 288, y: 76 });
    if (id === 'lair') lay('artifact', { x: 240, y: 136 });
    if (id === 'maproom') lay('artifact', standing('maptable'));
    if (id === 'book') lay('spell', standing('lectern'));
    this.events.emit('hint', T.secret.hints[id]);
  }

  /** Everybody who sleeps in this room gets up. */
  wakeSleepers(): void {
    const sleepers = this.enemies.filter((e) => e.asleep);
    if (!sleepers.length) return;
    this.room.sleepers = [];
    for (const e of sleepers) if (e instanceof Enemy) e.rise();
    sfx.growl();
    this.shake('thud');
    this.startFight([]);
  }

  /** Something alive jumps out of a broken jar. */
  release(x: number, y: number): void {
    sfx.hatch();
    this.startFight([new Enemy(this, JAR_FOE, x, y)]);
  }

  /** What is left of the mimic: its empty shell and everything it has swallowed. */
  leaveMimic(x: number, y: number, frame: number, left: boolean): void {
    this.own(this.add.image(x, y + 1, 'mimic', `f${frame}`).setOrigin(0.5, 1).setScale(scaleOf('mimic')).setFlipX(left).setDepth(y - 1));
    this.spill(MIMIC_DRAWS, x, y - 14, this.luck('mimic'));
  }

  /** Something left on the floor; stay: after how many seconds it fades away. */
  litter(key: string, x: number, y: number, stay = 0): void {
    const image = this.own(this.add.image(x, y, key).setOrigin(0.5, 1).setScale(scaleOf(key)).setDepth(5));
    if (stay) this.tweens.add({ targets: image, alpha: 0, delay: stay * 1000, duration: 800, onComplete: () => image.destroy() });
  }

  freePrisoner(spot: PropSpot): void {
    this.props.take(spot);
    this.companion = new Companion(this, (spot.c + 0.5) * TILE, (spot.r + 1) * TILE + 2);
  }

  /** A transformation to choose. Now and then it is the one that no other weapon can go through. */
  private dealForm(luck: Rng): FormId[] {
    const p = this.player, own = OWN_FORMS[p.weapon], rare = luck.chance(FORM.ownChance) ? this.deck.deal(luck, [own], 1, (id) => canTurn(id, p)) : [];
    return rare.length ? rare : this.deck.deal(luck, FORM_IDS.filter((id) => !Object.values(OWN_FORMS).includes(id)), 1, (id) => canTurn(id, p));
  }

  /** The forgotten forge: a transformation or a plain improvement of the weapon. */
  offerForge(): void {
    const p = this.player, luck = this.luck('forge'), forms = p.forms.size < MOST_FORMS ? this.dealForm(luck) : [];
    const plain = luck.shuffle(Object.keys(UPGRADES) as UpgradeId[]).filter((id) => UPGRADES[id].school && (p.upgrades.get(id) ?? 0) < UPGRADES[id].max && isUseful(id, p));
    const cards: Card[] = [...forms, ...plain.slice(0, 1)];
    if (!cards.length) return this.giveArtifact(240, 134);
    this.choiceKind = 'forge';
    this.canRedraw = false;
    this.picks = 1;
    this.choice = cards;
    this.keepRun();
  }

  /** The Bloody Note: one special room of this floor that the hero has not seen yet appears on the map. */
  readNote(): void {
    const { rooms } = this.dungeon, seen = new Set(rooms.filter((r) => r.visited).flatMap((r) => [r.id, ...Object.values(r.doors)]));
    const hidden = rooms.filter((r) => !seen.has(r.id) && (r.reward || r.kind === 'armory' || r.kind === 'shop' || r.kind === 'arena' || r.kind === 'secret'));
    if (hidden.length && !rooms.some((r) => r.noted)) this.luck('note', this.dungeon.seed).pick(hidden).noted = true;
  }

  // --- Level-ups and artifacts ---------------------------------------------

  onEnemyKilled(e: Foe): void {
    this.spawnSouls(e.x, e.cy, e.body.xp);
    const p = this.player;
    p.rampage++;
    this.pacts.killed(e);
    this.trinkets.killed(e);
    if (p.has('crown')) p.pride = Math.min(ART.crownMax, p.pride + ART.crownStep);
    if (p.has('fang') && this.stats.kills % ART.fangKills === 0 && p.hp < p.maxHp) {
      p.heal(1);
      sfx.pickup();
      this.fx.burst('blood', p.x, p.cy, 12);
    }
    if (p.has('urn') && e.afflicted) this.blasts.push({ x: e.x, y: e.cy, t: 0.12 });
  }

  spawnSouls(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 70;
      const image = this.add.image(x, y, 'star').setTint(0x5fe0c4).setDepth(9030);
      this.souls.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, xp: 1, image });
    }
  }

  /** Souls first burst sideways, then speed up towards the hero. */
  private updateSouls(dt: number): void {
    const p = this.player;
    this.souls = this.souls.filter((s) => {
      s.age += dt;
      const dx = p.x - s.x, dy = p.cy - s.y, d = Math.hypot(dx, dy) || 1;
      if (s.age > 0.3) {
        const speed = Math.min(420, 60 + (s.age - 0.3) * 480);
        s.vx = (dx / d) * speed;
        s.vy = (dy / d) * speed;
        if (d < 9) {
          s.image.destroy();
          if (!this.finished) { sfx.soul(); p.gainXp(s.xp); }
          return false;
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.image.setPosition(s.x, s.y).setAngle(s.age * 300);
      return true;
    });
  }

  private collectSouls(): void {
    for (const s of this.souls) { s.image.destroy(); this.player.gainXp(s.xp); }
    this.souls = [];
  }

  /** Living enemies within a radius, nearest first. */
  enemiesNear(x: number, y: number, radius: number): Foe[] {
    const d = (e: Foe) => Math.hypot(e.x - x, e.cy - y);
    return this.enemies.filter((e) => !e.dead && d(e) < radius + e.radius).sort((a, b) => d(a) - d(b));
  }

  /** Spell explosion: hurts and ignites. */
  private explode(x: number, y: number, blast: NonNullable<Shot['explode']>): void {
    sfx.explosion('spells');
    this.fx.blast(x, y, blast.radius);
    this.shake('thud');
    this.props.blast(x, y, blast.radius);
    for (const e of this.enemiesNear(x, y, blast.radius)) {
      e.ignite();
      this.player.strike(e, blast.damage, Math.atan2(e.cy - y, e.x - x), blast.knockback, true);
    }
  }

  /** A powder keg or a bomb: hurts everyone, the hero included, sets off nearby kegs and crushes rocks. */
  mineBlast(x: number, y: number, blast: typeof KEG | typeof BOMB): void {
    sfx.explosion();
    this.fx.blast(x, y, blast.radius);
    this.fx.burst('ember', x, y, 30);
    this.shake('blast');
    this.leaveDecal({ x, y, kind: 'scorch', seed: Math.floor(Math.random() * 1e6) });
    const belt = blast === BOMB && this.player.has('belt');
    for (const e of this.enemiesNear(x, y, blast.radius)) e.hurt(blast.damage * (belt ? ART.beltBlast : 1), Math.atan2(e.cy - y, e.x - x), 260, true);
    if (!belt && Math.hypot(this.player.x - x, this.player.cy - y) < blast.radius) this.player.hurt(blast.playerDamage, x, y, blast === BOMB ? 'bomb' : 'keg');
    this.props.blast(x, y, blast.radius, true);
    this.shop?.scare();
    if (blast === BOMB) this.blowChest(x, y);
    this.breach(x, y);
  }

  /** The R key: a bomb at the hero's feet, or in flight with the Slingshot. */
  placeBomb(): void {
    const p = this.player;
    if (this.finished || this.transitioning) return;
    if (!p.bombs) { this.events.emit('hint', T.hints.noBombs); return; }
    p.bombs--;
    sfx.fuse();
    const image = this.add.image(p.x, p.y + 1, 'bomb').setOrigin(0.5, 1).setDepth(p.y - 0.1);
    if (!p.has('slingshot')) { this.bombs.push({ x: p.x, y: p.y, t: BOMB.fuse, full: BOMB.fuse, image }); return; }
    const to = this.landing(p.mark), time = Math.max(0.15, Math.hypot(to.x - p.x, to.y - p.y) / ART.slingSpeed), full = time + ART.slingFuse;
    this.bombs.push({ x: p.x, y: p.y, t: full, full, image, flight: { ...to, t: 0, time } });
    sfx.catch('hero');
  }

  /** Where a bomb shot at this point comes down: over rocks and pits, but not into them. */
  private landing(at: Point): Point {
    const p = this.player, a = Math.atan2(at.y - p.y, at.x - p.x);
    for (let d = Math.min(ART.slingRange, Math.hypot(at.x - p.x, at.y - p.y)); d > 0; d -= 4) {
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (!this.grid.boxHits(x, y - 3, 4, 3)) return { x, y };
    }
    return { x: p.x, y: p.y };
  }

  /** Whoever holds R wants a new run and not a bomb: the one from the same press goes back to the belt. */
  takeBackBomb(): void {
    const last = this.bombs[this.bombs.length - 1];
    if (!last || last.full - last.t > 0.6) return;
    this.bombs.pop();
    last.image.destroy();
    this.player.bombs++;
  }

  private updateBombs(dt: number): void {
    for (const b of [...this.bombs]) {
      b.t -= dt;
      // The closer to the explosion, the faster it pulses.
      const beat = Math.sin((b.full - b.t) * (10 + 22 * (1 - b.t / b.full)));
      if (b.flight) this.fly(b, b.flight, dt);
      b.image.setScale(scaleOf('bomb') * (1 + beat * 0.1)).setTint(beat > 0.4 ? 0xff9a6a : 0xffffff);
      if (Math.random() < 0.25) this.fx.burst('ember', b.x + 4, b.y - 13, 1);
      if (b.t > 0) continue;
      b.image.destroy();
      this.bombs = this.bombs.filter((q) => q !== b);
      this.mineBlast(b.x, b.y - 4, BOMB);
    }
  }

  private fly(b: { x: number; y: number; image: Phaser.GameObjects.Image; flight?: Point }, f: { x: number; y: number; t: number; time: number }, dt: number): void {
    const left = f.time - f.t, q = Math.min(1, dt / left);
    f.t += dt;
    b.x += (f.x - b.x) * q;
    b.y += (f.y - b.y) * q;
    b.image.setPosition(b.x, b.y + 1 - Math.sin(Math.min(1, f.t / f.time) * Math.PI) * 26).setAngle(f.t * 700).setDepth(b.y);
    if (f.t < f.time) return;
    b.flight = undefined;
    b.image.setPosition(b.x, b.y + 1).setAngle(0);
    this.fx.burst('dust', b.x, b.y, 6);
  }

  /** longer: on top of the frost that is still there. */
  freezeRoom(time: number, longer = false): void {
    this.frostLeft = longer ? Math.max(0, this.frostLeft) + time : time;
    for (const e of this.enemies) e.freeze(this.frostLeft);
  }

  /** The Bell: it swings over the hero for a moment, and its sound fills the room. */
  tollBell(x: number, y: number): void {
    const bell = this.add.image(x, y - 46, 'great-bell').setOrigin(0.5, 0).setScale(scaleOf('great-bell')).setDepth(9046).setAngle(-26);
    this.tweens.add({ targets: bell, angle: 26, duration: 260, ease: 'Sine.easeInOut', yoyo: true, repeat: 1 });
    this.tweens.add({ targets: bell, alpha: 0, delay: 820, duration: 260, onComplete: () => bell.destroy() });
    for (const [wait, radius] of [[0, 330], [150, 260], [320, 190]]) this.time.delayedCall(wait, () => this.fx.nova(x, y, radius, 0xffcf5a));
  }

  /** Every shot of the enemies falls to dust. */
  silenceShots(): void {
    for (const p of this.projectiles) {
      if (p.fromPlayer || p.dead) continue;
      p.dead = true;
      this.fx.burst(p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 8);
    }
  }

  /** damage: nothing to make the storm that is already there last longer. */
  startStorm(damage: number, time: number = SPELLS.storm.time): void {
    if (damage) this.storm = { left: time, next: 0, damage }; else this.storm.left = Math.max(0, this.storm.left) + time;
    this.shake('thud');
  }

  /** Frost and storm last until their end, also for the next wave of enemies. */
  private updateWeather(dt: number): void {
    this.frostLeft -= dt;
    const storm = this.storm;
    if (storm.left <= 0) return;
    storm.left -= dt;
    storm.next -= dt;
    const alive = this.enemies.filter((e) => !e.dead);
    if (storm.next > 0 || !alive.length) return;
    storm.next = SPELLS.storm.every;
    const e = Phaser.Utils.Array.GetRandom(alive);
    sfx.storm();
    this.fx.zap(e.x + 14, e.cy - 90, e.x, e.cy);
    this.fx.burst('spark', e.x, e.cy, 12);
    this.player.strike(e, storm.damage, Math.PI / 2, 30, true);
  }

  /** Bell Spark; without neighbours it strikes the same enemy. */
  chainSpark(from: Foe): void {
    if (this.chain(from, ART.sparkDamage, ART.sparkRange, ART.sparkTargets, 60) || from.dead) return;
    sfx.zap();
    this.fx.zap(from.x, from.cy - 60, from.x, from.cy);
    from.hurt(ART.sparkDamage, 0, 60, false);
  }

  /** Lightning that jumps from an enemy to its nearest neighbours; false when there are none. */
  chain(from: Foe, damage: number, range: number, count: number, knockback: number): boolean {
    const targets = this.enemiesNear(from.x, from.cy, range).filter((e) => e !== from && e.vulnerable).slice(0, count);
    if (targets.length) sfx.zap();
    for (const e of targets) {
      this.fx.zap(from.x, from.cy, e.x, e.cy);
      e.hurt(damage, Math.atan2(e.cy - from.cy, e.x - from.x), knockback, false);
    }
    return targets.length > 0;
  }

  /** Corpse Urn explosions; the delay makes the chain reaction visible. */
  private updateBlasts(dt: number): void {
    const ready = this.blasts.filter((b) => (b.t -= dt) <= 0);
    this.blasts = this.blasts.filter((b) => b.t > 0);
    for (const b of ready) {
      sfx.blast('hero');
      this.fx.blast(b.x, b.y, ART.urnRadius);
      this.props.blast(b.x, b.y, ART.urnRadius);
      this.shake('thud');
      for (const e of this.enemies)
        if (!e.dead && Math.hypot(e.x - b.x, e.cy - b.y) < ART.urnRadius + e.radius) e.hurt(ART.urnDamage, Math.atan2(e.cy - b.y, e.x - b.x), 150, false);
    }
  }

  /** Cards to choose from: regular upgrades after a level-up or boss boons. */
  private offerUpgrades(kind: 'level' | 'boss'): void {
    if (kind === 'boss') this.boonReady = false; else this.player.pendingLevels--;
    this.canRedraw = this.player.has('secondchance');
    this.picks = kind === 'level' && this.player.has('signature') ? 2 : 1;
    this.drawCards(kind);
  }

  /** Second Chance: other cards instead of these. */
  redraw(): void {
    if (!this.choice || !this.canRedraw || this.choiceKind === 'forge' || this.choiceKind === 'pawn') return;
    this.canRedraw = false;
    sfx.pageturn();
    this.drawCards(this.choiceKind, this.choice);
  }

  /** Upgrades of a level-up have several steps, so they may come again; without: those that should wait while there are others. What a boss offers comes once in a run. */
  private drawCards(kind: 'level' | 'boss', without: Card[] = []): void {
    const p = this.player, luck = kind === 'boss' ? this.luck('boon') : this.luck('level', this.seed);
    const ids = (Object.keys(UPGRADES) as UpgradeId[]).filter((id) => !!UPGRADES[id].boss === (kind === 'boss')), open = (id: UpgradeId) => (p.upgrades.get(id) ?? 0) < UPGRADES[id].max && isUseful(id, p);
    let cards: Card[];
    if (kind === 'level') cards = luck.shuffle(ids).filter(open).sort((a, b) => Number(without.includes(a)) - Number(without.includes(b))).slice(0, 3);
    else {
      // A weapon transformation and a strong artifact among the boons; whoever wants neither takes a boon
      const won: Card[] = [...this.dealArtifacts(luck, POOLS.boss, CHOICES.boss), ...this.dealForm(luck)];
      cards = luck.shuffle([...won, ...this.deck.deal(luck, ids, 3 + this.more - won.length, open)]);
    }
    if (!cards.length) return;
    this.choiceKind = kind;
    this.choice = cards;
    this.keepRun();
  }

  /** A choice from the upgrade screen. */
  pick(index: number): void {
    const id = this.choice?.[index];
    if (!id) return;
    const others = this.choice!.filter((_, i) => i !== index);
    this.choice = null;
    this.levelDelay = 0.35;
    if (this.choiceKind === 'pawn') return this.pawn(id as ArtifactId);
    if (isUpgrade(id)) this.player.takeUpgrade(id);
    else if (isForm(id)) this.player.transform(id);
    else this.player.takeArtifact(id);
    if (isForm(id)) sfx.artifact(); else sfx.choose();
    // The same upgrade may have reached its limit, but the others on the table are still good
    if (--this.picks > 0 && others.length) { this.choice = others; this.canRedraw = false; }
    this.keepRun();
    this.releaseInput();
  }

  /** Pawn Ticket: the keeper of the shop looks at what the hero has. */
  private offerPawn(): void {
    this.choiceKind = 'pawn';
    this.canRedraw = false;
    this.picks = 1;
    this.choice = this.trinkets.pawnable;
    sfx.pageturn();
  }

  private pawn(id: ArtifactId): void {
    const p = this.player;
    sell(id, p);
    p.coins += ART.pawnPrice;
    this.shop?.pawned();
    this.fx.gain(p.x, p.y - 28, ART.pawnPrice, 'coin', '#ffcf5a');
    this.tagAgain();
    this.keepRun();
    this.releaseInput();
  }

  /** Nothing from the table; only at the counter of the shop. */
  decline(): void {
    if (this.choiceKind !== 'pawn' || !this.choice) return;
    this.choice = null;
    sfx.choose();
    this.releaseInput();
  }

  private releaseInput(): void {
    forgetTaps();
    this.attackPressed = false;
    this.armed = false;
  }

  // --- Services for characters ---------------------------------------------

  canAttack(): boolean {
    return this.enemies.filter((e) => e.attacking).length < MAX_ATTACKERS;
  }

  /** A hint shown only once in a run. */
  teach(text: string): void {
    if (this.taught.has(text)) return;
    this.taught.add(text);
    this.events.emit('hint', text);
  }

  /** A brief freeze of the world that gives hits their weight. */
  freeze(t: number): void {
    this.frozen = Math.max(this.frozen, t);
  }

  /** For whatever hurts all the time: its hits do not stop the world. */
  steadily(act: () => void): void {
    const { frozen } = this;
    act();
    this.frozen = frozen;
  }

  /** Shakes the screen and fades out. Shakes never add up: until the last one has had its rest, only a stronger one is let through. */
  shake(kind: keyof typeof SHAKES): void {
    const { px, time } = SHAKES[kind], { calm, clock, cameras: { main } } = this;
    if (clock < calm.until && px <= calm.px) return;
    this.calm = { px, until: clock + time + SHAKE_REST };
    // The engine wants a share of the screen, and then it multiplies it by the zoom twice.
    const fade = (left: number) => main.shakeEffect.intensity.set((px * left) / (main.width * main.zoom), (px * left) / (main.height * main.zoom));
    main.shake(time * 1000, 0, true, (_: unknown, done: number) => fade((1 - done) ** 2));
  }

  leaveDecal(d: Decal): void {
    this.room.decals.push(d);
    paintDecal(this.roomTex.context, d);
    // Blood does not stay on the surface of a pit
    paintPits(this.roomTex.context, this.room);
    this.roomTex.refresh();
  }

  shoot(s: Shot): void {
    const key = s.look ?? (s.fromPlayer ? 'arrow' : 'orb'), image = this.add.image(s.x, s.y, key).setScale(scaleOf(key)).setDepth(9004);
    if (isPointed(s)) image.setRotation(Math.atan2(s.vy, s.vx));
    // A wave is as wide as what it hits
    if (s.look === 'slash') image.setFrame('f0').setScale(s.radius! / 22).setTint(0xbfe8ff).setAlpha(0.9);
    this.projectiles.push({ ...s, dead: false, life: s.life ?? 4, hits: new Set(), dragged: new Map(), image });
  }

  onPlayerDead(by: Culprit): void {
    this.finished = 'dead';
    forgetRun();
    this.killer = by;
    sfx.dead();
    const { x, y } = this.player, far = (e: Foe) => Math.hypot(e.x - x, e.y - y);
    this.dying = new LastMoments(this, this.enemies.filter((e) => e.kind === by && !e.dead).sort((a, b) => far(a) - far(b))[0] ?? null, this.torches);
    this.events.emit('dying');
  }

  /** The run as the chronicle writes it down. */
  report(): Run {
    const { player: p, stats, floor, room } = this, won = this.finished === 'won', fights = this.dungeon.rooms.filter((r) => r.kind === 'fight');
    return {
      hero: p.weapon, won, floor, killer: this.killer,
      share: won || room.kind === 'final' ? 1 : Math.min(0.95, fights.filter((r) => r.cleared).length / fights.length),
      time: stats.time, rooms: stats.rooms, kills: stats.kills, level: p.level, coins: p.coins, lost: stats.damage,
      forms: [...p.forms], spells: p.spells.filter((id) => id !== null), relics: [...p.artifacts],
      toll: [...this.toll].sort((a, b) => b[1] - a[1]), ink: Math.random(), best: [],
      seed: this.seed, chosen: this.chosen, version: VERSION,
    };
  }

  private win(): void {
    this.finished = 'won';
    forgetRun();
    sfx.win();
    this.cameras.main.fadeOut(900, 7, 5, 11);
    this.time.delayedCall(950, () => this.events.emit('finished'));
  }

  // --- Game loop -----------------------------------------------------------

  private readInput(dt: number): PlayerInput {
    const by = steering(), taps = (by === 'pad' ? [ATTACK] : by === 'mouse' ? [codeOf('attack')] : AIMING.map((action) => codeOf(action))).filter((code) => wasTapped(code));
    if (taps.length) this.armed = this.attackPressed = true;
    // A key may go down and up again within one stop of time after a hit
    const on = (code: string) => Number(isHeld(code) || taps.includes(code)), axis = (less: string, more: string) => on(more) - on(less);
    const keys = { x: axis(codeOf('left'), codeOf('right')), y: axis(codeOf('up'), codeOf('down')) };
    const spare = (code: string) => (actionOf(code) ? '' : code), arrows = { x: axis(spare('ArrowLeft'), spare('ArrowRight')), y: axis(spare('ArrowUp'), spare('ArrowDown')) };
    const walk = by === 'pad' ? padSticks().walk ?? { x: 0, y: 0 } : by === 'arrows' ? keys : { x: Math.sign(keys.x + arrows.x), y: Math.sign(keys.y + arrows.y) };
    let held: boolean, aim: Point, leap: Point | undefined;
    if (by === 'mouse') {
      const ptr = this.input.activePointer;
      aim = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      held = isHeld(codeOf('attack'));
      this.aimMark.setVisible(false);
    } else {
      const some = (p: Point | null) => (p && (p.x || p.y) ? p : null), me = { x: this.player.x, y: this.player.cy };
      const want = by === 'pad' ? padSticks().aim : some({ x: axis(codeOf('aimLeft'), codeOf('aimRight')), y: axis(codeOf('aimUp'), codeOf('aimDown')) });
      this.aiming.turn(dt, want, some(walk), by === 'pad');
      held = by === 'pad' ? isHeld(ATTACK) : !!want;
      const marks = this.enemies.filter((e) => !e.dead && e.vulnerable && e.noticed).map((e) => ({ x: e.x, y: e.cy, radius: e.radius }));
      aim = this.aiming.at(me, marks, (e) => this.grid.lineClear(me.x, me.y, e.x, e.y, 2, true));
      // A jump is there to get away, so nobody's place draws it in
      leap = some(walk) ? { x: me.x + walk.x * LEAP, y: me.y + walk.y * LEAP } : this.aiming.ahead(me, LEAP);
      this.aimMark.setVisible((want !== null || held) && !this.finished).setPosition(aim.x, aim.y);
    }
    const input: PlayerInput = {
      mx: walk.x, my: walk.y, aimX: aim.x, aimY: aim.y, leap,
      attackPressed: this.attackPressed, attackHeld: this.armed && held,
      dodgePressed: wasTapped(codeOf('dodge')), spellPressed: this.readSpellKey(),
    };
    this.attackPressed = false;
    if (wasTapped(codeOf('use'))) {
      const p = this.nearestItem();
      if (p && this.canChange(p)) this.pondered = { p, t: 0 }; else this.interact();
    }
    this.ponder(dt);
    if (wasTapped(codeOf('bomb'))) this.placeBomb();
    return input;
  }

  /** Regenerate Button: a thing for which the key is held down. */
  private pondered: { p: Pickup; t: number } | null = null;

  /** Whether the button works on this thing: not on what the hero has just put down, nor on what the Witch and the Cleric have. */
  private canChange({ spot }: Pickup): boolean {
    return this.trinkets.canRegenerate && isItem(spot) && !this.host && !spot.caged && spot.charge === undefined;
  }

  /** A short press takes the thing, a long one turns it into another. */
  private ponder(dt: number): void {
    const now = this.pondered;
    if (!now) return;
    const held = isHeld(codeOf('use')), here = this.nearestItem() === now.p;
    now.t += dt;
    if (held && here && now.t < ART.regenerateHold) return;
    this.pondered = null;
    if (!here) return;
    if (held) this.regenerate(now.p); else this.interact();
  }

  private regenerate(p: Pickup): void {
    const { spot } = p, { room } = this, luck = this.luck('regenerate', this.dungeon.seed);
    if (!isItem(spot)) return;
    const pool = room.kind === 'shop' ? FOR_SALE : room.kind === 'armory' || room.kind === 'arena' ? POOLS.armory : spot.offer ? POOLS.chest : ORDINARY;
    const [id] = spot.kind === 'spell' ? this.deck.deal(luck, SPELL_IDS, 1, (s) => !this.player.spells.includes(s)) : this.dealArtifacts(luck, pool, 1);
    if (!id) { sfx.locked(); this.events.emit('hint', T.hints.sameAgain); return; }
    this.trinkets.regenerated();
    spot.id = id;
    this.showAgain(p);
    this.fx.burst('violet', spot.x, spot.y - floatOf(spot), 26);
    this.fx.nova(spot.x, spot.y - floatOf(spot), 24, 0xe0344a);
    sfx.regenerate();
  }

  /** Draws a thing anew: it, its price or its description has changed. */
  private showAgain(p: Pickup): void {
    this.dropPickup(p);
    this.pickups = this.pickups.filter((q) => q !== p);
    this.showPickup(p.spot);
  }

  /** Prices in the shop have changed. */
  private tagAgain(): void { for (const p of [...this.pickups]) if (p.spot.price) this.showAgain(p); }

  /** The keys of the spells cast them, but next to a spell on the floor, when the hero has no room for it, they choose which one to swap. */
  private readSpellKey(): number | null {
    const tapped = SPELL_ACTIONS.map((action) => wasTapped(...codesOf(action))), slot = tapped.indexOf(true);
    if (slot < 0 || slot >= this.player.spells.length) return null;
    const p = this.nearestItem();
    if (p?.spot.kind === 'spell' && !this.player.spells.includes(null)) {
      this.take(p, slot);
      return null;
    }
    return slot;
  }

  /** Music that fits the moment; nothing after the end of a run. */
  get track(): TrackId | null {
    if (this.finished) return null;
    return this.boss ? FLOORS[this.floor].boss : (['floor1', 'floor2', 'floor3'] as const)[this.floor];
  }

  update(_time: number, deltaMs: number): void {
    if (this.broken) return;
    const dt = Math.min(deltaMs / 1000, 1 / 30);
    this.clock += dt;
    if (this.dying) return this.fade(dt);
    if (this.choice) { /* the world waits for an upgrade choice */ }
    else if (this.frozen > 0) this.frozen -= dt;
    else if (!this.transitioning) this.simulate(dt);
    playMusic(this.track, !this.room.cleared);
    this.drawWorld();
  }

  /** The last moments of the hero; afterwards nothing moves any more. */
  private fade(dt: number): void {
    const last = this.dying!;
    if (last.over) return;
    last.update(dt);
    this.simulate(dt * last.pace);
    playMusic(null, false);
    this.drawWorld();
    last.killer?.showEyes(last.eyes);
    if (last.over) this.events.emit('finished');
  }

  /** The player does not want to watch. */
  skipDeath(): void {
    if (!this.dying || this.dying.over) return;
    this.dying.t = Infinity;
    this.events.emit('finished');
  }

  private simulate(dt: number): void {
    if (!this.finished) {
      this.stats.time += dt;
      this.player.update(dt, this.readInput(dt));
    }
    this.flowT -= dt;
    if (this.flowT <= 0) {
      this.flowT = 0.15;
      this.findWays();
    }
    this.updateSpawns(dt);
    const slow = this.player.slowT > 0;
    for (const e of this.enemies) if (!e.dead) e.update(dt * this.pacts.pace(e) * e.haste * (!slow ? 1 : e === this.boss ? ART.hourglassBoss : ART.hourglassSlow));
    this.pacts.update(dt);
    this.conjured.update(dt);
    this.trinkets.update(dt);
    this.companion?.update(dt);
    this.separate();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.updateProjectiles(dt);
    this.updateBlasts(dt);
    this.updateBombs(dt);
    this.hazards.update(dt);
    this.props.update(dt);
    this.ambience.update(dt);
    this.critters.update(dt);
    this.updateWeather(dt);
    this.updateSouls(dt);
    this.updatePickups(dt);
    this.shop?.update(dt);
    this.secret?.update(dt);
    this.host?.update(dt);
    this.arena?.update(dt);
    this.crumble(dt);
    if (!this.finished) {
      this.levelDelay -= dt;
      if (this.room.cleared && this.levelDelay <= 0 && !this.souls.length) {
        if (this.boonReady) return this.offerUpgrades('boss');
        if (this.player.pendingLevels > 0) return this.offerUpgrades('level');
      }
      this.grow(dt);
      this.checkDoors();
      this.stairsDelay -= dt;
      this.saveT -= dt;
      if (this.saveT <= 0) this.keepRun();
    }
  }

  /**
   * Keeps enemies from walking into each other. The one that came first has the right of way:
   * when both gave way equally, they could hold each other in a narrow gap forever.
   */
  private separate(): void {
    for (let i = 0; i < this.enemies.length; i++)
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i], b = this.enemies[j];
        if (!a.solid || !b.solid) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        const push = (a.radius + b.radius - d) * 0.35;
        if (push <= 0) continue;
        // Nobody can push a boss.
        if (b !== this.boss) b.step((dx / d) * push, (dy / d) * push);
        else a.step((-dx / d) * push, (-dy / d) * push);
      }
  }

  private updateProjectiles(time: number): void {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      const dt = p.fromPlayer ? time : time * (this.player.slowT > 0 ? ART.hourglassSlow : 1) * (this.player.has('serenity') ? CLERIC.serenity : 1);
      p.life -= dt;
      if (p.homing) this.steer(p, p.homing * dt);
      const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 4));
      for (let i = 0; i < steps && !p.dead; i++) {
        p.x += (p.vx * dt) / steps;
        p.y += (p.vy * dt) / steps;
        if ((!p.ghost && this.grid.stopsShot(p.x, p.y + 5)) || p.life <= 0) {
          const back = p.life > 0 && p.bounces ? this.mirrored(p, dt / steps) : null;
          if (!p.ghost && this.props.smashAt(p.x, p.y + 5, 2, p.fromPlayer && this.player.has('pickaxe')) && p.pierce) continue;
          if (p.bursts) this.burst(p);
          if (back) { this.bounce(p, back); p.hits.clear(); continue; }
          p.dead = true;
          this.fx.burst(p.fromPlayer ? 'dust' : p.look === 'web-ball' ? 'bone' : p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 6);
          if (isSolid(p) && !p.sticks) sfx.thud();
        } else if (p.fromPlayer) {
          this.dragAlong(p, (p.vx * dt) / steps, (p.vy * dt) / steps);
          this.hitEnemies(p);
        }
        else if (Math.hypot(this.player.x - p.x, this.player.cy - p.y) < 10 && this.player.mirrors()) this.reflect(p);
        else if (!this.player.dead && Math.hypot(this.player.x - p.x, this.player.cy - p.y) < 8 - this.player.slack / 2 && this.player.hurt(p.damage, p.x, p.y, p.by!)) {
          p.dead = true;
          // A web holds the hero instead of pushing them away, and opens under their feet
          if (p.look === 'web-ball') { this.player.tangle(ENEMIES.weaver.web.stuck); p.x = this.player.x; p.y = this.player.y - 8; }
          this.fx.burst(p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 10);
        }
      }
      if (p.dead && p.explode) this.explode(p.x, p.y, p.explode);
      if (p.dead && p.shell) this.shellBlast(p);
      if (p.dead && p.sticks) (this.player.arm as Quiver).stick(p);
      p.image.setPosition(p.x, p.y);
      if (isPointed(p)) p.image.setRotation(Math.atan2(p.vy, p.vx));
      if (p.look === 'web-ball') {
        p.image.setFrame(`f${Math.floor(Math.max(0, p.life) * 14) % WEB_FRAMES}`);
        if (p.dead) this.hazards.web(p.x, p.y + 6);
      } else if (p.look === 'page') p.image.setRotation(this.clock * 9 + p.vx).setScale(scaleOf('page') * (0.75 + 0.25 * Math.abs(Math.sin(this.clock * 7 + p.vy))), scaleOf('page'));
      else if (p.look === 'slash') p.image.setFrame(`f${Math.floor(this.clock * 16) % 2}`).setAlpha(Math.min(0.9, p.life * 4));
      else if (p.look === 'cannon-ball') {
        p.image.setAngle(p.image.angle + (p.vx < 0 ? -500 : 500) * dt);
        if (Math.random() < dt * 40) this.fx.burst('ember', p.x, p.y, 1);
      } else if (p.look === 'pistol-ball') {
        if (Math.random() < dt * 40) this.fx.burst('ichor', p.x, p.y, 1);
      } else if (!isSolid(p)) {
        p.image.setScale(scaleOf(p.image.texture.key) * (1 + Math.sin(this.clock * 18) * 0.12));
        if (Math.random() < dt * 20) this.fx.burst(p.look === 'shot-fireball' ? 'ember' : p.look ? 'soul' : 'violet', p.x, p.y, 1);
      }
    }
    for (const p of this.projectiles) if (p.dead) p.image.destroy();
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  /** The direction of a shot after it hits a wall; it steps back out of the wall first. */
  private mirrored(p: Projectile, dt: number): { vx: number; vy: number } {
    p.x -= p.vx * dt;
    p.y -= p.vy * dt;
    const side = this.grid.stopsShot(p.x + p.vx * dt, p.y + 5), end = this.grid.stopsShot(p.x, p.y + p.vy * dt + 5), corner = side === end;
    return { vx: side || corner ? -p.vx : p.vx, vy: end || corner ? -p.vy : p.vy };
  }

  private bounce(p: Projectile, to: { vx: number; vy: number }): void {
    p.vx = to.vx;
    p.vy = to.vy;
    p.bounces!--;
    p.life += FORM.bounceLife;
    sfx.thud();
    this.fx.burst('spark', p.x, p.y, 8);
  }

  /** Ricochet: from an enemy the shot flies to the next one in sight, or anywhere back. */
  private bounceOff(p: Projectile, e: Foe): void {
    const next = this.enemiesNear(p.x, p.y, FORM.bounceRange).find((q) => !p.hits.has(q) && q.vulnerable && this.grid.lineClear(p.x, p.y + 5, q.x, q.cy + 5, 2, true));
    const a = next ? Math.atan2(next.cy - p.y, next.x - p.x) : Math.atan2(-p.vy, -p.vx) + Math.random() * 1.6 - 0.8, speed = Math.hypot(p.vx, p.vy);
    this.bounce(p, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
    p.hits.clear();
    p.hits.add(e);
  }

  /** Blast Tips: a small explosion that does not tell friends from enemies. */
  burst(p: Pick<Shot, 'x' | 'y' | 'damage'>, struck?: Foe): void {
    const { tipRadius: radius, tipDamage, tipHurt } = FORM, me = this.player;
    sfx.blast('hero');
    this.fx.blast(p.x, p.y, radius);
    this.props.blast(p.x, p.y, radius);
    for (const e of this.enemiesNear(p.x, p.y, radius)) if (e !== struck && e.vulnerable) me.strike(e, p.damage * tipDamage, Math.atan2(e.cy - p.y, e.x - p.x), 90, false, true);
    if (!me.forgiven && Math.hypot(me.x - p.x, me.cy - p.y) < radius - 2) me.hurt(tipHurt, p.x, p.y, 'tips');
  }

  /** Small Cannon: a bomb that does not wait. It is too small for walls and iron chests. */
  private shellBlast({ x, y, damage, shell }: Projectile): void {
    const me = this.player, belt = me.has('belt'), radius = BOMB.radius * shell!;
    sfx.explosion('hero');
    this.fx.blast(x, y, radius);
    this.fx.burst('ember', x, y, 14);
    this.shake('thud');
    if (shell! >= 1) this.leaveDecal({ x, y, kind: 'scorch', seed: Math.floor(Math.random() * 1e6) });
    for (const e of this.enemiesNear(x, y, radius)) if (e.vulnerable) me.strike(e, damage * (belt ? ART.beltBlast : 1), Math.atan2(e.cy - y, e.x - x), CANNON_PUSH, true);
    if (!belt && !me.forgiven && Math.hypot(me.x - x, me.cy - y) < radius - me.slack) me.hurt(BOMB.playerDamage, x, y, 'bomb');
    this.props.blast(x, y, radius);
    this.shop?.scare();
  }

  /** Mirror Shield: the shot turns around and works for the hero. */
  private reflect(p: Projectile): void {
    this.turnShot(p, { vx: -p.vx * 1.4, vy: -p.vy * 1.4, damage: ART.mirrorDamage, homing: 0 });
    sfx.parry();
  }

  /** Riposte: a shot that was cut flies back to whoever fired it, or to the nearest enemy. */
  private riposte(p: Projectile): void {
    const far = (e: Foe) => Math.hypot(e.x - p.x, e.cy - p.y) + (e.kind === p.by ? 0 : 1000), foe = this.enemies.filter((e) => e.vulnerable).sort((a, b) => far(a) - far(b))[0];
    const a = foe ? Math.atan2(foe.cy - p.y, foe.x - p.x) : this.player.aim, { riposteSpeed: speed, riposteDamage, riposteTurn } = FORM;
    this.turnShot(p, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, damage: riposteDamage * this.player.might, homing: riposteTurn, target: foe });
    sfx.riposte();
  }

  private turnShot(p: Projectile, to: Pick<Shot, 'vx' | 'vy' | 'damage' | 'homing' | 'target'>): void {
    Object.assign(p, to, { fromPlayer: true, knockback: 90, life: 2, look: p.look ?? 'shot-bolt' });
    p.image.setTint(0xbfe8ff);
    this.fx.burst('spark', p.x, p.y, 12);
    this.freeze(0.04);
  }

  private hitEnemies(p: Projectile): void {
    for (const e of this.enemies) {
      if (!e.vulnerable || p.hits.has(e) || Math.hypot(e.x - p.x, e.cy - p.y) > e.radius + (p.radius ?? (p.look ? 5 : 3))) continue;
      p.hits.add(e);
      if (p.poisons) {
        e.poison();
        sfx.poison();
        this.fx.flare('poison-mark', e.x, e.y - e.body.top - 4, 0.6, { from: 0.6 });
      }
      if (!p.explode && !p.shell) this.player.strike(e, p.damage, Math.atan2(p.vy, p.vx), p.knockback, p.heavy ?? p.pierce, p.ignites ?? p.heavy ?? p.pierce);
      if (p.bursts) this.burst(p, e);
      // Bosses are too heavy, and one bolt of a fan is enough
      if (p.drag && p.pierce && !e.dead && e !== this.boss && !this.projectiles.some((q) => q.dragged.has(e))) p.dragged.set(e, p.drag.range * e.body.weight);
      if (p.pierce) continue;
      if (p.bounces && !p.shell) this.bounceOff(p, e); else p.dead = true;
      return;
    }
  }

  /** Whoever a heavy bolt has hit flies with it, until the way ends or a wall stops them. A pit stops them too, but does not hurt. */
  private dragAlong(p: Projectile, dx: number, dy: number): void {
    const length = Math.hypot(dx, dy);
    for (const [e, left] of p.dragged) {
      const { x, y } = e;
      if (!e.dead) e.step(dx, dy);
      const stuck = !e.dead && Math.hypot(e.x - x, e.y - y) < length / 2;
      if (stuck && this.grid.boxHits(e.x + dx, e.y - 3 + dy, e.body.half, 3, true)) e.hitWall(p.damage * p.drag!.crash, Math.atan2(dy, dx), p.drag!.stun);
      if (stuck || e.dead || left <= length) p.dragged.delete(e); else p.dragged.set(e, left - length);
    }
  }

  /** Destroys enemy shots inside a swing or near a blade. riposte: sends them back instead. */
  parry(inside: (x: number, y: number) => boolean, riposte = false): void {
    for (const p of this.projectiles) {
      if (p.fromPlayer || p.dead || !inside(p.x, p.y)) continue;
      if (riposte) { this.riposte(p); continue; }
      p.dead = true;
      sfx.parry();
      this.fx.burst(p.look === 'page' ? 'paper' : 'violet', p.x, p.y, 8);
      this.fx.burst('spark', p.x, p.y, 5);
      this.freeze(0.03);
    }
  }

  parryAt(x: number, y: number, radius: number): void {
    this.parry((px, py) => Math.hypot(px - x, py - y) < radius);
  }

  /** Turns a shot towards the nearest enemy by at most the given angle. */
  private steer(p: Projectile, maxTurn: number): void {
    const target = p.target && !p.target.dead ? p.target : this.enemiesNear(p.x, p.y, p.ghost ? 400 : 110).find((e) => !p.hits.has(e));
    if (!target) return;
    const speed = Math.hypot(p.vx, p.vy), now = Math.atan2(p.vy, p.vx);
    const turn = Phaser.Math.Angle.Wrap(Math.atan2(target.cy - p.y, target.x - p.x) - now);
    const a = now + Phaser.Math.Clamp(turn, -maxTurn, maxTurn);
    p.vx = Math.cos(a) * speed;
    p.vy = Math.sin(a) * speed;
  }

  // --- Items on the floor --------------------------------------------------

  private distanceTo(p: Pickup): number {
    return Math.hypot(p.spot.x - this.player.x, p.spot.y - this.player.y);
  }

  /** Something to take with a key at hand: an artifact, a spell or anything for sale. */
  private nearestItem(): Pickup | undefined {
    return this.pickups.filter((p) => (isItem(p.spot) || p.spot.price) && !p.spot.caged && this.distanceTo(p) < REACH)
      .sort((a, b) => this.distanceTo(a) - this.distanceTo(b))[0];
  }

  /** A closed chest at hand; there is no time to open it during a fight. */
  private nearestChest(): PropSpot | null {
    return this.room.cleared ? this.props.chestNear(this.player.x, this.player.y - 3, CHEST_REACH) : null;
  }

  /** Lodestone: things fly to the hero, but not out of a sealed stash. */
  private pull(p: Pickup, dt: number): void {
    const { spot } = p, d = this.distanceTo(p);
    if (d < 1 || !this.reachable(spot.x, spot.y)) return;
    const step = Math.min(d, ART.magnetSpeed * dt);
    spot.x += ((this.player.x - spot.x) / d) * step;
    spot.y += ((this.player.y - spot.y) / d) * step;
    p.image.setX(spot.x).setDepth(spot.y);
    p.shadow.setPosition(spot.x, spot.y + 1);
  }

  /** Whether a thing would change anything; the Bottle keeps a heart for later, and Blood Chalice turns whole hearts that would be left behind into armor. */
  private useful(kind: Loose): boolean {
    const me = this.player, { heal, armor, charge } = GAINS[kind], bare = me.armor < me.maxHp;
    if (heal) return me.hp < me.maxHp || this.trinkets.thirsty || (me.has('chalice') && bare && heal >= ART.chaliceCup);
    return armor ? bare : charge ? me.spells.some((id, i) => id && !me.spellFull(i)) : true;
  }

  /** Crucible: hearts and armor of no use to the hero are still metal, more or less. */
  private melts(kind: Loose): boolean { return this.player.has('crucible') && !!(GAINS[kind].heal || GAINS[kind].armor); }

  private melt(halves: number): void {
    const me = this.player, coins = Math.min(ART.crucibleMost, halves);
    me.coins += coins;
    sfx.coin();
    this.fx.burst('ember', me.x, me.cy, 12);
    this.fx.gain(me.x, me.y - 28, coins, 'coin', '#ffcf5a');
  }

  /** Hearts found at full health: first for the Bottle, then for the Chalice, and the rest for the Crucible. */
  private spare(halves: number): void {
    const me = this.player, left = halves - this.trinkets.fill(halves), cups = me.has('chalice') && me.armor < me.maxHp ? Math.floor(left / ART.chaliceCup) : 0;
    if (cups) { me.addArmor(cups); sfx.armorUp(); } else if (left && me.has('crucible')) this.melt(left);
  }

  /** Gives the hero what a thing on the floor or from the shop holds. */
  private gain(kind: Loose): void {
    const me = this.player, { heal, armor, keys, bombs, coins, charge } = GAINS[kind];
    if (heal && me.hp >= me.maxHp) this.spare(heal);
    else if (heal) { me.warm(heal + (me.has('chefhat') ? Math.ceil(heal / 2) : 0)); sfx.pickup(); }
    else if (armor && me.armor >= me.maxHp) this.melt(armor);
    else if (armor) { me.addArmor(armor); sfx.armorUp(); if (!this.armorSeen) this.events.emit('hint', T.hints.armor); this.armorSeen = true; }
    else if (charge) { me.fillSpells(); this.fx.burst('soul', me.x, me.cy, 24); }
    else if (bombs) { me.bombs += bombs; sfx.pickup(); if (!this.bombSeen) this.events.emit('hint', T.hints.bomb); this.bombSeen = true; }
    else if (keys) { me.keys += keys; sfx.key(); this.events.emit('hint', T.chest.gotKey); }
    else if (coins) { me.coins += coins; sfx.coin(); this.fx.gain(me.x, me.y - 28, coins, LOOSE_ART[kind] ?? kind, kind === 'silver' ? '#dbe4ee' : '#ffcf5a'); }
  }

  /** What a thing in the shop costs this hero: Bad Reputation raises prices, Alms and the Loyalty Card lower them. */
  priceOf(price: number): number {
    const me = this.player;
    return Math.ceil(price * (me.cursed('fame') ? CURSE.famePrice : 1) * (me.has('alms') ? CLERIC.almsPrice : 1) * (this.trinkets.bargain ? ART.loyaltyPrice : 1));
  }

  /** Pays for a thing on a cushion and takes it. */
  private buy(p: Pickup, price: number): void {
    const me = this.player, { spot } = p, needless = !isItem(spot) && !this.useful(spot.kind);
    if (needless || me.coins < price) { this.shop?.refuse(needless); return; }
    me.coins -= price;
    this.fx.gain(me.x, me.y - 28, -price, 'coin', '#e8a93c');
    this.shop?.sold(isItem(spot) ? undefined : spot.kind as Ware);
    this.trinkets.bought();
    if (isItem(spot)) this.take(p, me.spells.indexOf(null));
    else {
      this.gain(spot.kind);
      this.removePickup(p, 'spark');
    }
    this.tagAgain();
  }

  private updatePickups(dt: number): void {
    if (this.finished) { this.prompt.setVisible(false); return; }
    const me = this.player;
    // Only the thing next to the hero is described, so the texts never cover the room or each other
    const read = this.pickups.filter((p) => p.label && this.distanceTo(p) < READING).sort((a, b) => this.distanceTo(a) - this.distanceTo(b))[0];
    for (const p of [...this.pickups]) {
      const bob = Math.sin(this.clock * 3.5 + p.spot.x);
      p.image.y = p.spot.y - floatOf(p.spot) + bob * (p.label ? 2 : 1.2);
      p.shadow.setAlpha(0.85 + bob * 0.15);
      p.label?.setVisible(p === read);
      if (isItem(p.spot) || p.spot.price) continue;
      const useful = this.useful(p.spot.kind);
      if (!useful && !this.melts(p.spot.kind)) continue;
      if (useful && me.has('magnet')) this.pull(p, dt);
      if (this.distanceTo(p) > 13) continue;
      this.gain(p.spot.kind);
      this.removePickup(p, 'spark');
    }
    const near = this.nearestItem(), chest = near ? null : this.nearestChest(), lock = near || chest ? undefined : this.nearestLock(), thing = near || chest || lock ? null : this.secret?.prompt ?? this.arena?.prompt ?? this.shop?.prompt ?? this.trinkets.prompt;
    this.prompt.setVisible(!!near || !!chest || !!lock || !!thing || this.onStairs);
    const wayIn = me.has('keyring') ? T.chest.open : me.keys ? T.chest.unlock : T.chest.locked;
    const say = (x: number, y: number, text: string) => this.prompt.setPosition(x, y).setText(keyed(text));
    if (near) {
      const { kind, x, y, price, cost } = near.spot;
      say(x, y + 6, (this.canChange(near) ? `${T.regenerate}\n` : '') + (price ? T.shop.buy(isItem(near.spot) ? '' : T.shop.wares[near.spot.kind as Ware], this.priceOf(price)) : cost ? (cost.curse ? T.witch.sign : T.witch.pay(cost.hearts)) : kind === 'spell' && !me.spells.includes(null) ? (me.spells.length > SPELL_SLOTS ? T.swapThree : T.swapSpell) : T.take));
    } else if (chest) say((chest.c + 0.5) * TILE, (chest.r + 1) * TILE + 4, chest.kind !== 'strongbox' ? T.chest.open : wayIn === T.chest.locked && me.bombs ? T.chest.orBomb : wayIn);
    else if (lock) say(Phaser.Math.Clamp(GATE_AT[lock][0], 70, ROOM_W - 70), lock === 's' ? 204 : GATE_AT[lock][1] + 26, wayIn);
    else if (thing) say(thing.x, thing.y, thing.text);
    else if (this.onStairs) say(240, 146, this.floor < FLOORS.length - 1 ? T.descend : T.leave);
  }

  /** The key that uses things: takes or buys the nearest item, opens a chest or a locked door, or uses the thing in a hidden room. */
  interact(): void {
    const p = this.nearestItem();
    if (!p) {
      const chest = this.nearestChest(), lock = this.nearestLock();
      if (chest) this.openChest(chest);
      else if (lock) this.unlock(lock);
      else if (this.secret?.prompt) this.secret.use();
      else if (this.arena?.prompt) this.arena.ring();
      else if (this.shop?.prompt) this.offerPawn();
      else if (this.trinkets.prompt) this.trinkets.dig();
      else if (this.onStairs && !this.finished && !this.transitioning) this.takeStairs();
      return;
    }
    if (p.spot.price) return this.buy(p, this.priceOf(p.spot.price));
    if (p.spot.cost) return this.strike(p, p.spot.cost);
    const free = this.player.spells.indexOf(null);
    if (p.spot.kind === 'spell' && free < 0) return;
    this.take(p, free);
  }

  private take(p: Pickup, spellSlot: number): void {
    if (!isItem(p.spot)) return;
    const { kind, id, x, y, offer } = p.spot;
    if (this.host?.kind === 'cleric') this.host.sold(id as GiftId, false);
    let dropped: ItemId | null = null, charge: number | undefined;
    if (kind === 'artifact') this.player.takeArtifact(id as ArtifactId);
    else {
      charge = this.player.spellCharge[spellSlot];
      dropped = this.player.learn(id as SpellId, spellSlot, p.spot.charge);
    }

    if (kind === 'artifact') sfx.artifact(); else sfx.equip();
    this.fx.ring(this.player.x, this.player.cy);
    this.events.emit('banner', describe(kind, id, this.player.weapon)[0]);
    this.events.emit('hint', describe(kind, id, this.player.weapon)[1].replace('\n', ' '));
    this.removePickup(p, 'spark');
    if (offer) for (const o of [...this.pickups]) if (isItem(o.spot) && o.spot.kind === kind && o.spot.offer) this.removePickup(o, 'dust');
    this.wakeSleepers();
    if (dropped) {
      const spot = { kind, id: dropped, offer: false, x, y, charge };
      this.room.pickups.push(spot);
      this.showPickup(spot);
    }
  }

  private removePickup(p: Pickup, burst: 'spark' | 'dust'): void {
    this.fx.burst(burst, p.spot.x, p.spot.y - 8, 14);
    this.dropPickup(p);
    this.pickups = this.pickups.filter((q) => q !== p);
    this.room.pickups = this.room.pickups.filter((q) => q !== p.spot);
  }

  /** How thick the fog is for this hero. The candle of the Cleric keeps it away. */
  private get mist(): number {
    const p = this.player;
    return p.has('whitecandle') ? 0 : MOODS[this.room.mood].fog * (p.cursed('moth') ? CURSE.mothFog : 1);
  }

  private drawWorld(): void {
    const L = this.lighting, t = this.clock;
    if (this.vision !== this.player.visionRadius) L.setVision(this.vision = this.player.visionRadius);
    // In the last moments of the hero all lights fade, each in its time
    const left = this.dying?.light ?? 1, dark = MOODS[this.room.mood].gloom;
    L.dim = 1;
    L.mist = this.dying?.lamp ?? 1;
    L.begin(t, this.mist, 1 - (1 - dark) * left);
    this.fog.forEach((f, i) => f.setAlpha(Math.min(0.62, [0.1, 0.07][i] * this.mist)));
    // The hero's lamp trembles slightly.
    const flare = (0.95 + Math.sin(t * 13) * 0.03) * (this.dying?.lamp ?? 1);
    L.lamp(this.player.x + Math.sin(t * 7.3) * 0.7, this.player.cy + Math.sin(t * 9.1) * 0.7, this.player.y - 3, flare, this.props.blockers);
    this.lampGlow.setPosition(this.player.x, this.player.cy).setTint(this.player.has('whitecandle') ? 0xe6dcc0 : 0xe08a45).setAlpha(0.13 * flare).setScale(this.vision / 52);
    L.dim = left;
    this.props.light(L, t, (MOODS[this.room.mood].glow ?? 1) * left);
    L.dim = 1;
    for (const torch of this.torches) {
      const flicker = 0.85 + Math.sin(t * 9 + torch.phase) * 0.06 + Math.sin(t * 23 + torch.phase * 2) * 0.05;
      torch.sprite.setFrame(`f${Math.floor(t * 8 + torch.phase) % 3}`);
      torch.glow.setAlpha(flicker * 0.34);
      L.add(torch.sprite.x, torch.sprite.y + 5, 'torch', flicker);
    }
    L.dim = left;
    for (const p of this.projectiles) if (!isSolid(p)) L.add(p.x, p.y, p.look === 'shot-fireball' ? 'torch' : 'small', 0.9);
    for (const p of this.pickups) { const lift = p.spot.lift ?? 0; L.add(p.spot.x, p.spot.y - 6 - lift, lift ? 'torch' : 'small', 0.9); }
    for (const b of this.bombs) L.add(b.x, b.y - 6, 'small', 0.8 + Math.random() * 0.2);
    for (const p of this.pending) L.add(p.x, p.y, 'small', 0.6);
    if (this.atEntrance) for (const [x, y] of CONTROLS_LIGHT) L.add(x, y, 'torch', 0.6);
    for (const e of this.enemies) if (!e.dead) e.light(L);
    // Open passages glow faintly, so they can be found in the dark.
    if (this.room.cleared) for (const d of Object.keys(this.room.doors) as Dir[]) L.add(...GATE_AT[d], doorLook(this.room, d) === 'plain' ? 'small' : 'torch', 0.8);
    if (this.growth?.dir) L.add(...GATE_AT[this.growth.dir], 'torch', Math.min(1, this.growth.t));
    if (this.room.crack && this.dust > 0) L.add(...GATE_AT[this.room.crack.dir], 'torch', this.dust * 0.8);
    if (this.boss) L.add(this.boss.x, this.boss.cy, 'torch', 0.95);
    this.hazards.light(L);
    this.pacts.light(L, t);
    this.conjured.light(L, t);
    this.trinkets.light(L);
    this.player.arm?.light((x, y, size, strength) => L.add(x, y, size, strength));
    for (const s of this.souls) L.add(s.x, s.y, 'small', 0.35);
    if (this.stairs) L.add(240, 128, 'torch', 0.7 * this.stairs.alpha);
    L.end();

    this.fog[0].setTilePosition(t * 7, Math.sin(t * 0.25) * 12);
    this.fog[1].setTilePosition(100 - t * 11, 60 + t * 3);

    this.overlay.clear();
    if (this.player.wardT > 0 && !this.player.dead) {
      const fade = Math.min(1, this.player.wardT);
      this.overlay.fillStyle(0x5fe0c4, 0.16 * fade).fillCircle(this.player.x, this.player.cy, 16);
      this.overlay.lineStyle(2, 0x8ff0dc, 0.8 * fade).strokeCircle(this.player.x, this.player.cy, 16 + Math.sin(t * 9));
    } else if (this.player.shield && !this.player.dead) {
      this.overlay.lineStyle(1, 0x5fe0c4, 0.5 + Math.sin(t * 5) * 0.2).strokeEllipse(this.player.x, this.player.cy, 24, 26);
    }
    if (this.pondered) {
      const { spot } = this.pondered.p, y = spot.y - floatOf(spot), end = -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.pondered.t / ART.regenerateHold);
      this.overlay.lineStyle(4, 0x07050b, 0.9).strokeCircle(spot.x, y, 13).lineStyle(2, 0xf0776a, 1).beginPath().arc(spot.x, y, 13, -Math.PI / 2, end).strokePath();
    }
    this.hazards.draw(this.overlay, t);
    this.pacts.draw(this.overlay, t);
    for (const e of this.enemies) if (!e.dead) e.drawOverlay(this.overlay);
  }
}
