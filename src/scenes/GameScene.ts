import Phaser from 'phaser';
import { paintDecal, paintRoom } from '../art/roomPainter';
import { sfx } from '../core/sfx';
import { HEART_CHANCE, HEART_HEAL, HEART_PITY_HP, ENEMIES, MAX_ATTACKERS, SPAWN_WARNING, type EnemyKind } from '../data/balance';
import { ART, ARTIFACT_CHOICES, ARTIFACT_IDS, type ArtifactId } from '../data/artifacts';
import { T } from '../data/texts';
import { NEEDS_BOW, UPGRADES, type UpgradeId } from '../data/upgrades';
import { Enemy } from '../game/Enemy';
import { Fx } from '../game/Fx';
import { Lighting } from '../game/Lighting';
import { Player, type PlayerInput } from '../game/Player';
import { FONT, HUD_H, ZOOM } from '../view';
import { generateDungeon, type Decal, type Dungeon, type PickupKind, type Room } from '../world/dungeon';
import { DIRS, ENTRY, FlowField, FLOOR, Grid, ROOM_H, ROOM_W, TILE, type Dir } from '../world/grid';

/** Środki krat w drzwiach. */
const GATE_AT: Record<Dir, [number, number]> = { n: [240, 19], s: [240, 231], w: [8, 128], e: [472, 128] };

export interface Shot {
  x: number; y: number; vx: number; vy: number;
  fromPlayer: boolean; damage: number; pierce: boolean; knockback: number;
}

interface Projectile extends Shot {
  dead: boolean;
  life: number;
  hits: Set<Enemy>;
  image: Phaser.GameObjects.Image;
}

interface Pickup { kind: PickupKind; x: number; y: number; image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; source: Room['pickups'][number]; label?: Phaser.GameObjects.Container; armed: boolean; age: number }

interface Soul { x: number; y: number; vx: number; vy: number; age: number; xp: number; image: Phaser.GameObjects.Image }

export class GameScene extends Phaser.Scene {
  dungeon!: Dungeon;
  room!: Room;
  grid!: Grid;
  flow!: FlowField;
  player!: Player;
  fx!: Fx;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  stats = { time: 0, kills: 0, rooms: 0, damage: 0 };
  finished: 'dead' | 'won' | null = null;
  /** Ulepszenia czekające na wybór; dopóki są, świat stoi. */
  choice: UpgradeId[] | null = null;

  private lighting!: Lighting;
  private roomTex!: Phaser.Textures.CanvasTexture;
  private overlay!: Phaser.GameObjects.Graphics;
  private fog: Phaser.GameObjects.TileSprite[] = [];
  /** Obiekty należące do bieżącej komnaty, usuwane przy przejściu. */
  private roomObjects: Phaser.GameObjects.GameObject[] = [];
  private gates: Phaser.GameObjects.Image[] = [];
  private torches: { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; phase: number }[] = [];
  private pickups: Pickup[] = [];
  private pending: { kind: EnemyKind; x: number; y: number; t: number; rune: Phaser.GameObjects.Image }[] = [];
  private waves: EnemyKind[][] = [];
  private souls: Soul[] = [];
  private blasts: { x: number; y: number; t: number }[] = [];
  private levelDelay = 0;
  private vision = 0;
  private stairs: Phaser.GameObjects.Image | null = null;
  private stairsDelay = 0;
  private frozen = 0;
  private flowT = 0;
  private clock = 0;
  private transitioning = false;
  private attackPressed = false;
  private armed = false;
  private dropKeys = false;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'SPACE' | 'ONE' | 'TWO', Phaser.Input.Keyboard.Key>;

  constructor() {
    super('game');
  }

  create(data: { seed?: number }): void {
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
    this.choice = null;
    this.levelDelay = 0;
    this.vision = 0;
    this.stairs = null;
    this.stats = { time: 0, kills: 0, rooms: 0, damage: 0 };
    this.finished = null;
    this.frozen = 0;
    this.transitioning = false;
    this.attackPressed = false;
    this.armed = false;

    this.dungeon = generateDungeon(data.seed ?? Math.floor(Math.random() * 1e9));
    this.flow = new FlowField();

    const cam = this.cameras.main;
    cam.setViewport(0, HUD_H, ROOM_W * ZOOM, ROOM_H * ZOOM).setZoom(ZOOM).centerOn(ROOM_W / 2, ROOM_H / 2);
    cam.setBackgroundColor('#07050b');

    this.roomTex = this.textures.exists('room')
      ? (this.textures.get('room') as Phaser.Textures.CanvasTexture)
      : this.textures.createCanvas('room', ROOM_W, ROOM_H)!;
    this.add.image(0, 0, 'room').setOrigin(0).setDepth(0);
    // Dwie warstwy mgły płynące w różne strony; leżą pod ciemnością, więc widać je tylko w świetle.
    this.fog = [0.2, 0.15].map((alpha) =>
      this.add.tileSprite(TILE, 2 * TILE, ROOM_W - 2 * TILE, ROOM_H - 3 * TILE, 'fog').setOrigin(0).setDepth(8990).setTint(0x9fb0c8).setAlpha(alpha));
    this.lighting = new Lighting(this);
    this.overlay = this.add.graphics().setDepth(9010);
    this.fx = new Fx(this);
    this.player = new Player(this);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,ONE,TWO') as typeof this.keys;
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) { this.armed = true; this.attackPressed = true; }
    });
    this.input.on('wheel', () => this.cycleWeapon());
    const onResume = () => this.releaseInput();
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));

    this.enterRoom(this.dungeon.rooms[0], null);
    cam.fadeIn(500, 7, 5, 11);
  }

  // --- Komnaty -------------------------------------------------------------

  private enterRoom(room: Room, from: Dir | null): void {
    this.collectSouls();
    this.blasts = [];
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

    this.room = room;
    if (!room.visited) { room.visited = true; this.stats.rooms++; }
    this.grid = new Grid(room.obstacles);
    this.roomTex.context.clearRect(0, 0, ROOM_W, ROOM_H);
    paintRoom(this.roomTex.context, room);
    this.roomTex.refresh();

    for (const [c, r] of room.obstacles)
      this.own(this.add.image(c * TILE + 8, (r + 1) * TILE, 'pillar').setOrigin(0.5, 1).setDepth((r + 1) * TILE - 1));
    for (const x of room.doors.n === undefined ? [88, 240, 392] : [88, 190, 290, 392]) this.addTorch(x, 22);
    for (const p of room.pickups) this.showPickup(p);

    const entry = from ? ENTRY[from] : { x: 240, y: 134 };
    this.player.placeAt(entry.x, entry.y);
    this.player.shield = this.player.has('guard');
    this.flow.build(this.grid, this.player.x, this.player.y - 3);

    if (room.cleared) this.openDoors(false);
    else {
      this.closeDoors();
      this.waves = room.waves.map((w) => [...w]);
      this.spawnWave();
      if (room.kind === 'final') this.events.emit('banner', T.finalRoom);
    }
    if (room.kind === 'start') this.startHints();
  }

  private own<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.roomObjects.push(o);
    return o;
  }

  private startHints(): void {
    const label = (x: number, y: number, text: string) =>
      this.own(this.add.text(x, y, text, { fontFamily: FONT, fontSize: '9px', color: '#c2b6ab', resolution: 4 }).setOrigin(0.5).setDepth(9020).setAlpha(0.85));
    label(240, 172, T.hints.move);
    if (this.room.pickups.some((p) => p.kind === 'bow')) label(330, 104, T.hints.bow).setName('bow-label');
  }

  private addTorch(x: number, y: number): void {
    const sprite = this.own(this.add.image(x, y, 'torch', 'f0').setDepth(8));
    const glow = this.own(this.add.image(x, y + 6, 'glow').setTint(0xd0702f).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setDepth(9005));
    this.torches.push({ sprite, glow, phase: Math.random() * 10 });
  }

  private closeDoors(): void {
    for (const dir of Object.keys(this.room.doors) as Dir[]) {
      this.grid.setDoor(dir, false);
      const gate = this.own(this.add.image(GATE_AT[dir][0], GATE_AT[dir][1], `gate-${dir}`).setDepth(9));
      gate.setAlpha(0);
      this.tweens.add({ targets: gate, alpha: 1, duration: 140, delay: 80 });
      this.gates.push(gate);
    }
    sfx.gate();
  }

  private openDoors(animated: boolean): void {
    for (const dir of Object.keys(this.room.doors) as Dir[]) this.grid.setDoor(dir, true);
    for (const gate of this.gates) {
      this.tweens.add({ targets: gate, scaleY: 0, alpha: 0, duration: 260, ease: 'Quad.easeIn', onComplete: () => gate.setVisible(false) });
      this.fx.burst('dust', gate.x, gate.y, 12);
    }
    this.gates = [];
    if (animated) sfx.gate();
  }

  private spawnWave(): void {
    const wave = this.waves.shift();
    if (!wave) return;
    const taken: { x: number; y: number }[] = [];
    for (const kind of wave) {
      let best = { x: 240, y: 134 }, bestScore = -1;
      for (let i = 0; i < 60; i++) {
        const c = Phaser.Math.Between(FLOOR.c0 + 1, FLOOR.c1 - 1), r = Phaser.Math.Between(FLOOR.r0 + 1, FLOOR.r1 - 1);
        const x = c * TILE + 8, y = r * TILE + 11;
        if (this.grid.boxHits(x, y - 3, 7, 4)) continue;
        const away = Math.min(110, Math.hypot(x - this.player.x, y - this.player.y));
        const apart = Math.min(50, ...taken.map((t) => Math.hypot(t.x - x, t.y - y)));
        const score = away * 2 + apart + Math.random() * 25;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
      }
      taken.push(best);
      const rune = this.add.image(best.x, best.y - 1, 'rune').setDepth(9002).setTint(0xc23a3a).setAlpha(0).setScale(0.4);
      this.tweens.add({ targets: rune, alpha: 0.9, scale: 1, duration: SPAWN_WARNING * 800 });
      this.pending.push({ kind, ...best, t: SPAWN_WARNING + Math.random() * 0.25, rune });
    }
    sfx.spawn();
  }

  private updateSpawns(dt: number): void {
    for (const p of this.pending) {
      p.t -= dt;
      if (p.t > 0) continue;
      p.rune.destroy();
      this.enemies.push(new Enemy(this, p.kind, p.x, p.y));
      this.fx.burst('ember', p.x, p.y - 6, 12);
    }
    this.pending = this.pending.filter((p) => p.t > 0);
    if (this.room.cleared || this.enemies.length || this.pending.length || this.finished) return;
    if (this.waves.length) this.spawnWave();
    else this.clearRoom();
  }

  private clearRoom(): void {
    this.room.cleared = true;
    for (const p of this.projectiles) if (!p.fromPlayer) { p.dead = true; this.fx.burst('violet', p.x, p.y, 6); }
    this.openDoors(true);
    this.levelDelay = 0.7;
    if (this.room.kind === 'final') {
      const spot = { x: 240, y: 128 };
      this.stairs = this.own(this.add.image(spot.x, spot.y, 'stairs').setDepth(5).setAlpha(0));
      this.tweens.add({ targets: this.stairs, alpha: 1, duration: 700 });
      this.stairsDelay = 0.8;
      this.shake(0.004, 600);
      sfx.slam();
      this.events.emit('banner', T.stairsOpen);
      return;
    }
    if (this.room.treasure) this.offerArtifacts();
    if (this.player.hp <= HEART_PITY_HP || (this.player.hp < this.player.maxHp && Math.random() < HEART_CHANCE + this.player.mods.heartChance)) {
      const p = { kind: 'heart' as const, x: 240, y: 134 };
      this.room.pickups.push(p);
      this.showPickup(p);
      this.fx.burst('spark', p.x, p.y - 5, 10);
    }
  }

  private offerArtifacts(): void {
    const left = Phaser.Utils.Array.Shuffle(ARTIFACT_IDS.filter((id) => !this.player.has(id) && (id !== 'split' || this.player.weapons.includes('bow'))));
    left.slice(0, ARTIFACT_CHOICES).forEach((artifact, i) => {
      const spot = { kind: 'artifact' as const, x: 160 + i * 160, y: 134, artifact };
      this.room.pickups.push(spot);
      this.showPickup(spot);
      this.fx.burst('spark', spot.x, spot.y - 6, 14);
    });
    sfx.artifact();
    this.events.emit('hint', T.artifactChoice);
  }

  private dropPickup(p: Pickup): void {
    p.image.destroy();
    p.shadow.destroy();
    p.label?.destroy();
  }

  private artifactLabel(id: ArtifactId, x: number, y: number): Phaser.GameObjects.Container {
    const [name, about] = T.artifacts[id];
    const style = { fontFamily: FONT, resolution: 4, stroke: '#0b0910', strokeThickness: 2 };
    const desc = this.add.text(0, 0, about, { ...style, fontSize: '8px', color: '#c2b6ab', align: 'center', wordWrap: { width: 130 } }).setOrigin(0.5, 1);
    const title = this.add.text(0, -desc.height - 1, name, { ...style, fontSize: '11px', color: '#e8a93c' }).setOrigin(0.5, 1);
    return this.add.container(x, y - 22, [desc, title]).setDepth(9020);
  }

  private showPickup(source: Room['pickups'][number]): void {
    const shadow = this.add.image(source.x, source.y, 'shadow').setDepth(6).setScale(0.7);
    const image = this.add.image(source.x, source.y - 8, source.artifact ?? source.kind).setDepth(source.y);
    const label = source.artifact && this.artifactLabel(source.artifact, source.x, source.y);
    // Artefakt, który pojawił się pod stopami, czeka chwilę, żeby nie wziąć go przypadkiem.
    const armed = !source.artifact || Math.hypot(source.x - this.player.x, source.y - this.player.y) > 20;
    this.pickups.push({ kind: source.kind, x: source.x, y: source.y, image, shadow, source, label, armed, age: 0 });
  }

  private checkDoors(): void {
    if (!this.room.cleared || this.transitioning) return;
    const { x, y } = this.player;
    const dir: Dir | null = y < 24 ? 'n' : y > 234 ? 's' : x < 9 ? 'w' : x > 471 ? 'e' : null;
    if (!dir) return;
    const to = this.room.doors[dir];
    if (to === undefined) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(130, 7, 5, 11);
    this.time.delayedCall(145, () => {
      this.enterRoom(this.dungeon.rooms[to], DIRS[dir].opposite);
      this.cameras.main.fadeIn(180, 7, 5, 11);
      this.transitioning = false;
    });
  }

  // --- Awanse i artefakty --------------------------------------------------

  onEnemyKilled(e: Enemy): void {
    const xp = ENEMIES[e.kind].xp;
    for (let i = 0; i < xp; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 70;
      const image = this.add.image(e.x, e.cy, 'star').setTint(0x5fe0c4).setDepth(9030);
      this.souls.push({ x: e.x, y: e.cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, xp: 1, image });
    }
    const p = this.player;
    if (p.has('fang') && this.stats.kills % ART.fangKills === 0 && p.hp < p.maxHp) {
      p.heal(1);
      sfx.pickup();
      this.fx.burst('blood', p.x, p.cy, 12);
    }
    if (p.has('urn') && e.afflicted) this.blasts.push({ x: e.x, y: e.cy, t: 0.12 });
  }

  /** Dusze najpierw rozpryskują się na boki, potem przyspieszają do bohatera. */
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

  chainSpark(from: Enemy): void {
    const targets = this.enemies
      .filter((e) => !e.dead && e !== from && Math.hypot(e.x - from.x, e.cy - from.cy) < ART.sparkRange)
      .sort((a, b) => Math.hypot(a.x - from.x, a.cy - from.cy) - Math.hypot(b.x - from.x, b.cy - from.cy))
      .slice(0, ART.sparkTargets);
    if (!targets.length && !from.dead) targets.push(from);
    if (!targets.length) return;
    sfx.zap();
    for (const e of targets) {
      if (e === from) this.fx.zap(e.x, e.cy - 60, e.x, e.cy); else this.fx.zap(from.x, from.cy, e.x, e.cy);
      e.hurt(ART.sparkDamage, Math.atan2(e.cy - from.cy, e.x - from.x), 60, false);
    }
  }

  /** Wybuchy Trupiego dzbana; opóźnienie sprawia, że łańcuch reakcji widać. */
  private updateBlasts(dt: number): void {
    const ready = this.blasts.filter((b) => (b.t -= dt) <= 0);
    this.blasts = this.blasts.filter((b) => b.t > 0);
    for (const b of ready) {
      sfx.blast();
      this.fx.blast(b.x, b.y, ART.urnRadius);
      this.shake(0.004, 120);
      for (const e of this.enemies)
        if (!e.dead && Math.hypot(e.x - b.x, e.cy - b.y) < ART.urnRadius + e.radius) e.hurt(ART.urnDamage, Math.atan2(e.cy - b.y, e.x - b.x), 150, false);
    }
  }

  private offerUpgrades(): void {
    const p = this.player;
    const pool = (Object.keys(UPGRADES) as UpgradeId[]).filter((id) =>
      (p.upgrades.get(id) ?? 0) < UPGRADES[id].max && (p.weapons.includes('bow') || !NEEDS_BOW.includes(id)));
    p.pendingLevels--;
    this.choice = Phaser.Utils.Array.Shuffle(pool).slice(0, 3);
  }

  /** Wybór z ekranu awansu. */
  pick(index: number): void {
    const id = this.choice?.[index];
    if (!id) return;
    this.choice = null;
    this.levelDelay = 0.35;
    this.player.takeUpgrade(id);
    sfx.choose();
    this.releaseInput();
  }

  private releaseInput(): void {
    this.input.keyboard!.resetKeys();
    this.dropKeys = true;
    this.attackPressed = false;
    this.armed = false;
  }

  // --- Usługi dla postaci --------------------------------------------------

  canAttack(): boolean {
    return this.enemies.filter((e) => e.attacking).length < MAX_ATTACKERS;
  }

  /** Krótkie zatrzymanie świata, które daje ciosom ciężar. */
  freeze(t: number): void {
    this.frozen = Math.max(this.frozen, t);
  }

  shake(intensity: number, ms: number): void {
    this.cameras.main.shake(ms, intensity);
  }

  leaveDecal(d: Decal): void {
    this.room.decals.push(d);
    paintDecal(this.roomTex.context, d);
    this.roomTex.refresh();
  }

  shoot(s: Shot): void {
    const image = this.add.image(s.x, s.y, s.fromPlayer ? 'arrow' : 'orb').setDepth(9004);
    if (s.fromPlayer) image.setRotation(Math.atan2(s.vy, s.vx));
    this.projectiles.push({ ...s, dead: false, life: 4, hits: new Set(), image });
  }

  onPlayerDead(): void {
    this.finished = 'dead';
    sfx.dead();
    this.time.delayedCall(1100, () => this.events.emit('finished'));
  }

  private win(): void {
    this.finished = 'won';
    sfx.win();
    this.cameras.main.fadeOut(900, 7, 5, 11);
    this.time.delayedCall(950, () => this.events.emit('finished'));
  }

  private cycleWeapon(): void {
    const w = this.player.weapons;
    this.player.select(w[(w.indexOf(this.player.weapon) + 1) % w.length]);
  }

  // --- Pętla gry -----------------------------------------------------------

  private readInput(): PlayerInput {
    const k = this.keys, ptr = this.input.activePointer;
    if (this.dropKeys) {
      // Klawisz wciśnięty w menu nie może zadziałać w grze.
      this.dropKeys = false;
      [k.ONE, k.TWO, k.SPACE].forEach((key) => Phaser.Input.Keyboard.JustDown(key));
    }
    const at = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    const down = (...keys: Phaser.Input.Keyboard.Key[]) => (keys.some((key) => key.isDown) ? 1 : 0);
    const input = {
      mx: down(k.D, k.RIGHT) - down(k.A, k.LEFT),
      my: down(k.S, k.DOWN) - down(k.W, k.UP),
      aimX: at.x, aimY: at.y,
      attackPressed: this.attackPressed,
      attackHeld: this.armed && ptr.leftButtonDown(),
      dodgePressed: Phaser.Input.Keyboard.JustDown(k.SPACE),
    };
    this.attackPressed = false;
    if (Phaser.Input.Keyboard.JustDown(k.ONE)) this.player.select('sword');
    if (Phaser.Input.Keyboard.JustDown(k.TWO)) this.player.select('bow');
    return input;
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 1 / 30);
    this.clock += dt;
    if (this.choice) { /* świat czeka na wybór ulepszenia */ }
    else if (this.frozen > 0) this.frozen -= dt;
    else if (!this.transitioning) this.simulate(dt);
    this.drawWorld();
  }

  private simulate(dt: number): void {
    if (!this.finished) {
      this.stats.time += dt;
      this.player.update(dt, this.readInput());
    }
    this.flowT -= dt;
    if (this.flowT <= 0) {
      this.flowT = 0.15;
      this.flow.build(this.grid, this.player.x, this.player.y - 3);
    }
    this.updateSpawns(dt);
    for (const e of this.enemies) if (!e.dead) e.update(dt);
    this.separate();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.updateProjectiles(dt);
    this.updateBlasts(dt);
    this.updateSouls(dt);
    this.updatePickups(dt);
    if (!this.finished) {
      this.levelDelay -= dt;
      if (this.room.cleared && this.player.pendingLevels > 0 && this.levelDelay <= 0 && !this.souls.length) return this.offerUpgrades();
      this.checkDoors();
      this.stairsDelay -= dt;
      if (this.stairs && this.stairsDelay <= 0 && Math.hypot(this.player.x - 240, (this.player.y - 130) * 1.4) < 15) this.win();
    }
  }

  /** Wrogowie nie wchodzą na siebie nawzajem. */
  private separate(): void {
    for (let i = 0; i < this.enemies.length; i++)
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i], b = this.enemies[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        const push = (a.radius + b.radius - d) / 2;
        if (push <= 0) continue;
        const ax = (dx / d) * push * 0.35, ay = (dy / d) * push * 0.35;
        const pa = { x: a.x, y: a.y - 3 }, pb = { x: b.x, y: b.y - 3 };
        this.grid.move(pa, -ax, -ay, 4, 3);
        this.grid.move(pb, ax, ay, 4, 3);
        a.x = pa.x; a.y = pa.y + 3;
        b.x = pb.x; b.y = pb.y + 3;
      }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.life -= dt;
      const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 4));
      for (let i = 0; i < steps && !p.dead; i++) {
        p.x += (p.vx * dt) / steps;
        p.y += (p.vy * dt) / steps;
        if (this.grid.solidAt(p.x, p.y + 5) || p.life <= 0) {
          p.dead = true;
          this.fx.burst(p.fromPlayer ? 'dust' : 'violet', p.x, p.y, 6);
          if (p.fromPlayer) sfx.thud();
        } else if (p.fromPlayer) {
          for (const e of this.enemies) {
            if (e.dead || p.hits.has(e) || Math.hypot(e.x - p.x, e.cy - p.y) > e.radius + 3) continue;
            p.hits.add(e);
            this.player.strike(e, p.damage, Math.atan2(p.vy, p.vx), p.knockback, p.pierce);
            if (!p.pierce) { p.dead = true; break; }
          }
        } else if (!this.player.dead && Math.hypot(this.player.x - p.x, this.player.cy - p.y) < 8 && this.player.hurt(p.damage, p.x, p.y)) {
          p.dead = true;
          this.fx.burst('violet', p.x, p.y, 10);
        }
      }
      p.image.setPosition(p.x, p.y);
      if (!p.fromPlayer) {
        p.image.setScale(1 + Math.sin(this.clock * 18) * 0.12);
        if (Math.random() < dt * 14) this.fx.burst('violet', p.x, p.y, 1);
      }
    }
    for (const p of this.projectiles) if (p.dead) p.image.destroy();
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  private updatePickups(dt: number): void {
    if (this.finished) return;
    this.pickups = this.pickups.filter((p) => {
      p.image.y = p.y - 8 + Math.sin(this.clock * 3.5) * 2;
      const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
      p.age += dt;
      if (d > 20 || p.age > 1.5) p.armed = true;
      p.label?.setAlpha(d < 45 ? 1 : 0.75);
      if (d > 13 || !p.armed) return true;
      if (p.kind === 'heart') {
        if (this.player.hp >= this.player.maxHp) return true;
        this.player.heal(HEART_HEAL);
      } else if (p.source.artifact) {
        this.takeArtifact(p.source.artifact);
        return false;
      } else {
        this.player.give('bow');
        this.events.emit('hint', T.hints.bowPicked);
        (this.children.getByName('bow-label') as Phaser.GameObjects.Text | null)?.setVisible(false);
      }
      sfx.pickup();
      this.fx.burst('spark', p.x, p.y - 8, 14);
      this.room.pickups = this.room.pickups.filter((s) => s !== p.source);
      this.dropPickup(p);
      return false;
    }).filter((p) => p.image.active);
  }

  /** Bierze jeden artefakt, a pozostałe z komnaty znikają. */
  private takeArtifact(id: ArtifactId): void {
    this.player.takeArtifact(id);
    sfx.artifact();
    this.fx.ring(this.player.x, this.player.cy);
    this.events.emit('banner', T.artifacts[id][0]);
    this.events.emit('hint', T.artifacts[id][1]);
    for (const p of this.pickups) {
      if (p.kind !== 'artifact') continue;
      this.fx.burst(p.source.artifact === id ? 'spark' : 'dust', p.x, p.y - 8, 14);
      this.dropPickup(p);
    }
    this.room.pickups = this.room.pickups.filter((s) => s.kind !== 'artifact');
  }

  private drawWorld(): void {
    const L = this.lighting, t = this.clock;
    if (this.vision !== this.player.visionRadius) L.setVision(this.vision = this.player.visionRadius);
    L.begin(t);
    L.add(this.player.x, this.player.cy, 'big', 0.96);
    for (const torch of this.torches) {
      const flicker = 0.85 + Math.sin(t * 9 + torch.phase) * 0.06 + Math.sin(t * 23 + torch.phase * 2) * 0.05;
      torch.sprite.setFrame(`f${Math.floor(t * 8 + torch.phase) % 3}`);
      torch.glow.setAlpha(flicker * 0.34);
      L.add(torch.sprite.x, torch.sprite.y + 14, 'torch', flicker);
    }
    for (const p of this.projectiles) if (!p.fromPlayer) L.add(p.x, p.y, 'small', 0.9);
    for (const p of this.pickups) L.add(p.x, p.y - 6, 'small', 0.9);
    for (const p of this.pending) L.add(p.x, p.y, 'small', 0.6);
    // Wróg w mroku zdradza się dopiero wtedy, gdy szykuje cios.
    for (const e of this.enemies) if (e.state === 'windup') L.add(e.x, e.cy, 'small', 0.6);
    // Otwarte przejścia lekko świecą, żeby dało się je znaleźć po ciemku.
    if (this.room.cleared) for (const d of Object.keys(this.room.doors) as Dir[]) L.add(...GATE_AT[d], 'small', 0.8);
    for (const s of this.souls) L.add(s.x, s.y, 'small', 0.35);
    if (this.stairs) L.add(240, 128, 'torch', 0.7 * this.stairs.alpha);
    L.end();

    this.fog[0].setTilePosition(t * 7, Math.sin(t * 0.25) * 12);
    this.fog[1].setTilePosition(100 - t * 11, 60 + t * 3);

    this.overlay.clear();
    if (this.player.shield && !this.player.dead) {
      this.overlay.lineStyle(1, 0x5fe0c4, 0.5 + Math.sin(t * 5) * 0.2).strokeEllipse(this.player.x, this.player.cy, 24, 26);
    }
    for (const e of this.enemies) if (!e.dead) e.drawOverlay(this.overlay);
  }
}
