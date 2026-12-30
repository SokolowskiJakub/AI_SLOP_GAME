import { gainOf, GROUPS, saveLevel, type Group } from './volume';

/**
 * Sound effects from assets/sfx/<name>.wav, embedded in the game file.
 * To swap a sound, replace the file and rebuild the game.
 */
interface Sound {
  /** Which volume setting it follows. Sounds shared by the hero and enemies get the group when they are played. */
  group: Exclude<Group, 'all' | 'music'>;
  /** Volume 0-1. All files have the same peak but not the same loudness, so quick low sounds need more and bright ones less. */
  volume: number;
  /** Random pitch change, so frequent sounds do not feel identical. */
  vary?: number;
  /** Substitute sound used until assets/sfx has its own file. */
  fallback?: string;
}

const SOUNDS = {
  swing: { group: 'hero', volume: 0.55, vary: 0.1 },
  heavy: { group: 'hero', volume: 0.6, vary: 0.06 },
  hit: { group: 'hero', volume: 0.7, vary: 0.1 },
  crit: { group: 'hero', volume: 0.85, vary: 0.05 },
  critical: { group: 'hero', volume: 0.75, vary: 0.06 },
  kill: { group: 'foes', volume: 0.65, vary: 0.08 },
  hurt: { group: 'hero', volume: 0.9, vary: 0.04 },
  dodge: { group: 'hero', volume: 0.5, vary: 0.08 },
  bow: { group: 'hero', volume: 0.6, vary: 0.06 },
  charged: { group: 'hero', volume: 0.35 },
  thud: { group: 'hero', volume: 0.4, vary: 0.12 },
  orb: { group: 'foes', volume: 0.5, vary: 0.08 },
  parry: { group: 'hero', volume: 0.6, vary: 0.06 },
  warn: { group: 'foes', volume: 0.35, vary: 0.04 },
  growl: { group: 'foes', volume: 0.6, vary: 0.1 },
  slam: { group: 'foes', volume: 0.7, vary: 0.05 },
  spawn: { group: 'foes', volume: 0.5 },
  gate: { group: 'world', volume: 0.6 },
  pickup: { group: 'world', volume: 0.6 },
  win: { group: 'world', volume: 0.8 },
  dead: { group: 'hero', volume: 0.6 },
  levelup: { group: 'world', volume: 0.7 },
  choose: { group: 'world', volume: 0.6 },
  artifact: { group: 'world', volume: 0.75 },
  soul: { group: 'world', volume: 0.25, vary: 0.15 },
  zap: { group: 'hero', volume: 0.55, vary: 0.1 },
  blast: { group: 'foes', volume: 0.65, vary: 0.08 },
  block: { group: 'hero', volume: 0.7 },
  axe: { group: 'hero', volume: 0.75, vary: 0.06 },
  dagger: { group: 'hero', volume: 0.6, vary: 0.12 },
  spear: { group: 'hero', volume: 0.75, vary: 0.08 },
  staff: { group: 'hero', volume: 0.45, vary: 0.08 },
  crossbow: { group: 'hero', volume: 0.7, vary: 0.05 },
  reload: { group: 'hero', volume: 1 },
  chakram: { group: 'hero', volume: 0.32, vary: 0.08 },
  catch: { group: 'hero', volume: 0.85, vary: 0.08 },
  rune: { group: 'hero', volume: 0.85, vary: 0.08 },
  orbs: { group: 'hero', volume: 0.45, vary: 0.1 },
  equip: { group: 'hero', volume: 0.6 },
  riposte: { group: 'hero', volume: 0.9, vary: 0.06 },
  axethrow: { group: 'hero', volume: 0.6, vary: 0.06 },
  axestick: { group: 'hero', volume: 0.75, vary: 0.08 },
  kick: { group: 'hero', volume: 0.7, vary: 0.1 },
  pistol: { group: 'hero', volume: 0.65, vary: 0.08 },
  poison: { group: 'hero', volume: 0.45, vary: 0.1 },
  vault: { group: 'hero', volume: 0.6, vary: 0.06 },
  landing: { group: 'hero', volume: 0.65, vary: 0.08 },
  recall: { group: 'hero', volume: 0.5, vary: 0.06 },
  cannon: { group: 'hero', volume: 0.65, vary: 0.06 },
  discs: { group: 'hero', volume: 0.32, vary: 0.08 },
  ray: { group: 'hero', volume: 0.15 },
  inkfire: { group: 'hero', volume: 0.55, vary: 0.08 },
  inkpull: { group: 'hero', volume: 0.5, vary: 0.06 },
  star: { group: 'hero', volume: 0.4, vary: 0.1 },
  fireball: { group: 'spells', volume: 0.6, vary: 0.05 },
  explosion: { group: 'world', volume: 0.75, vary: 0.06 },
  frost: { group: 'spells', volume: 0.95 },
  storm: { group: 'spells', volume: 0.6 },
  ward: { group: 'spells', volume: 0.6 },
  blink: { group: 'spells', volume: 0.9, vary: 0.05 },
  spirits: { group: 'spells', volume: 0.55 },
  ready: { group: 'spells', volume: 0.3 },
  firewall: { group: 'spells', volume: 0.6 },
  bigbell: { group: 'spells', volume: 0.75 },
  stoneeye: { group: 'spells', volume: 0.7 },
  eyebolt: { group: 'spells', volume: 0.45, vary: 0.08 },
  soulchain: { group: 'spells', volume: 0.95 },
  undo: { group: 'spells', volume: 0.95 },
  hallucination: { group: 'spells', volume: 0.7 },
  swap: { group: 'spells', volume: 0.85, vary: 0.05 },
  double: { group: 'spells', volume: 0.6 },
  smash: { group: 'world', volume: 0.55, vary: 0.1 },
  spikes: { group: 'world', volume: 0.5, vary: 0.06 },
  chest: { group: 'world', volume: 0.65 },
  locked: { group: 'world', volume: 0.5 },
  key: { group: 'world', volume: 0.55 },
  coin: { group: 'world', volume: 0.55, vary: 0.1 },
  crumble: { group: 'world', volume: 0.9, vary: 0.06 },
  fuse: { group: 'world', volume: 0.25 },
  armor: { group: 'hero', volume: 0.8, vary: 0.05 },
  armorUp: { group: 'world', volume: 1 },
  toll: { group: 'foes', volume: 1, vary: 0.03 },
  roar: { group: 'foes', volume: 0.85, vary: 0.05 },
  bossdown: { group: 'foes', volume: 0.9 },
  leap: { group: 'foes', volume: 0.45, vary: 0.15 },
  hatch: { group: 'foes', volume: 0.55, vary: 0.1 },
  web: { group: 'foes', volume: 0.5, vary: 0.1 },
  splash: { group: 'foes', volume: 0.25, vary: 0.1 },
  chime: { group: 'foes', volume: 0.3, vary: 0.05 },
  beam: { group: 'foes', volume: 0.5, vary: 0.08 },
  gaze: { group: 'foes', volume: 0.6 },
  gazeBeam: { group: 'foes', volume: 0.38 },
  rift: { group: 'foes', volume: 0.5, vary: 0.08 },
  bookflap: { group: 'foes', volume: 0.65, vary: 0.12 },
  pagefan: { group: 'foes', volume: 0.3, vary: 0.08 },
  hush: { group: 'foes', volume: 0.17, vary: 0.04 },
  stonestep: { group: 'foes', volume: 0.4, vary: 0.1 },
  stonecry: { group: 'foes', volume: 0.6, vary: 0.05 },
  lampraise: { group: 'foes', volume: 0.6, vary: 0.05 },
  lampbreak: { group: 'foes', volume: 0.45, vary: 0.05 },
  boneroll: { group: 'foes', volume: 0.9 },
  boneburst: { group: 'foes', volume: 0.9, vary: 0.08 },
  mothwings: { group: 'foes', volume: 0.7, vary: 0.1 },
  current: { group: 'foes', volume: 0.4, vary: 0.05 },
  anchor: { group: 'foes', volume: 0.85, vary: 0.05 },
  bellowsin: { group: 'foes', volume: 0.85, vary: 0.06 },
  bellowsout: { group: 'foes', volume: 0.8, vary: 0.06 },
  castheat: { group: 'foes', volume: 0.4, vary: 0.08 },
  castcool: { group: 'foes', volume: 0.6, vary: 0.08 },
  bellfall: { group: 'foes', volume: 1, vary: 0.06 },
  bellgong: { group: 'foes', volume: 0.75, vary: 0.05 },
  grind: { group: 'foes', volume: 0.5, vary: 0.05 },
  grindjam: { group: 'foes', volume: 0.7, vary: 0.06 },
  smithing: { group: 'foes', volume: 0.85, vary: 0.08 },
  potspit: { group: 'foes', volume: 0.75, vary: 0.08 },
  steam: { group: 'world', volume: 0.5, vary: 0.08 },
  pour: { group: 'foes', volume: 0.7, vary: 0.05 },
  metalflow: { group: 'world', volume: 0.5, vary: 0.05 },
  metalset: { group: 'world', volume: 0.6, vary: 0.06 },
  mouldshut: { group: 'foes', volume: 1, vary: 0.05 },
  mouldbreak: { group: 'foes', volume: 1, vary: 0.05 },
  founderleap: { group: 'foes', volume: 0.9, vary: 0.05 },
  founderslam: { group: 'foes', volume: 0.75, vary: 0.05 },
  founderquake: { group: 'foes', volume: 0.8, vary: 0.06, fallback: 'crumble' },
  quench: { group: 'foes', volume: 0.8 },
  armorcrack: { group: 'foes', volume: 1, vary: 0.05 },
  foundercall: { group: 'foes', volume: 0.85, vary: 0.04 },
  founderdie: { group: 'foes', volume: 1 },
  shopbell: { group: 'world', volume: 0.55 },
  buy: { group: 'world', volume: 0.65 },
  nomoney: { group: 'world', volume: 0.5 },
  unlock: { group: 'world', volume: 0.65 },
  wallbreak: { group: 'world', volume: 0.75 },
  altar: { group: 'world', volume: 0.75 },
  shrine: { group: 'world', volume: 0.6 },
  dice: { group: 'world', volume: 0.7 },
  mimic: { group: 'foes', volume: 0.65 },
  generator: { group: 'world', volume: 0.5 },
  lightsout: { group: 'world', volume: 0.6, vary: 0.08 },
  arenabell: { group: 'world', volume: 0.95 },
  arenawave: { group: 'world', volume: 0.6 },
  arenawin: { group: 'world', volume: 0.65 },
  thorngate: { group: 'world', volume: 0.75 },
  whitegate: { group: 'world', volume: 0.75 },
  cauldron: { group: 'world', volume: 0.3, vary: 0.08 },
  bargain: { group: 'world', volume: 0.65 },
  curse: { group: 'world', volume: 0.75 },
  witchlaugh: { group: 'world', volume: 0.5, vary: 0.05 },
  blessing: { group: 'world', volume: 0.7 },
  frog: { group: 'hero', volume: 0.45, vary: 0.12 },
  bottleheart: { group: 'hero', volume: 0.8 },
  captcha: { group: 'world', volume: 0.5 },
  dig: { group: 'world', volume: 0.8 },
  vatmelt: { group: 'world', volume: 0.8 },
  vatgive: { group: 'world', volume: 1 },
  maiden: { group: 'world', volume: 0.9, vary: 0.04 },
  maidenbreak: { group: 'world', volume: 1 },
  hatspin: { group: 'hero', volume: 0.4, vary: 0.08 },
  ironball: { group: 'hero', volume: 0.45, vary: 0.1 },
  mimicbite: { group: 'hero', volume: 0.6, vary: 0.1 },
  pawn: { group: 'world', volume: 0.75 },
  potlid: { group: 'hero', volume: 0.95, vary: 0.05 },
  regenerate: { group: 'world', volume: 0.7 },
  slip: { group: 'hero', volume: 0.6, vary: 0.08 },
  candleout: { group: 'world', volume: 0.55 },
  lastbeat: { group: 'hero', volume: 0.8 },
  pageturn: { group: 'world', volume: 0.6, vary: 0.06 },
  quill: { group: 'world', volume: 1 },
  seal: { group: 'world', volume: 0.7 },
  record: { group: 'world', volume: 0.7 },
} satisfies Record<string, Sound>;

type SoundName = keyof typeof SOUNDS;

const MASTER = 0.7;
/** The same sound does not overlap itself more often than every this many seconds. */
const MIN_GAP = 0.04;

const files = import.meta.glob<string>('../../assets/sfx/*.wav', { eager: true, query: '?inline', import: 'default' });

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** One gain for every volume setting; "all" is the master. */
const mix = {} as Record<Group, GainNode>;
/** Everything that is heard goes through it; the silence of the Librarian closes it. */
let veil: BiquadFilterNode | null = null;
const OPEN = 20000, HUSHED = 380;
let muted = false;
const buffers: Partial<Record<SoundName, AudioBuffer>> = {};
const lastPlayed: Partial<Record<SoundName, number>> = {};

function decode(audio: AudioContext, name: SoundName): void {
  const { fallback }: Sound = SOUNDS[name];
  const uri = files[`../../assets/sfx/${name}.wav`] ?? files[`../../assets/sfx/${fallback}.wav`];
  if (!uri) return console.error(`Missing sound assets/sfx/${name}.wav`);
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  audio.decodeAudioData(bytes.buffer).then(
    (buffer) => { buffers[name] = buffer; },
    (e) => console.error(`Cannot decode sound ${name}.wav`, e),
  );
}

const waiting: (() => void)[] = [];
/** Runs once, as soon as the browser lets the game play sounds. */
export function onUnlock(run: () => void): void {
  waiting.push(run);
}

/** Where the music goes; null before the first click. */
export const audioOut = () => (ctx ? { ctx, out: mix.music } : null);

/** Changes a volume setting at once and remembers it. */
export function setVolume(group: Group, level: number): void {
  saveLevel(group, level);
  if (mix[group]) mix[group].gain.value = gainOf(group);
}

/** Browsers allow sound only after a click or a key press. */
export function unlockAudio(): void {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    // Limiter: several loud sounds at once will not overdrive the speakers.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    limiter.connect(ctx.destination);
    for (const group of GROUPS) {
      mix[group] = ctx.createGain();
      mix[group].gain.value = gainOf(group);
      if (group !== 'all') mix[group].connect(mix.all);
    }
    veil = ctx.createBiquadFilter();
    veil.frequency.value = OPEN;
    mix.all.connect(veil).connect(master).connect(limiter);
    for (const name of Object.keys(SOUNDS) as SoundName[]) decode(ctx, name);
    for (const run of waiting.splice(0)) run();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

/** Whether the browser still waits for a click or a key before it lets the game make a sound. */
export const isMute = (): boolean => ctx?.state !== 'running';

// A run started with a gamepad is silent until the first of them
for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, (e) => { if (e.isTrusted && ctx?.state === 'suspended') void ctx.resume(); }, true);

/** All sounds seem to come from behind a wall. */
export function muffle(on: boolean): void {
  if (ctx) veil?.frequency.setTargetAtTime(on ? HUSHED : OPEN, ctx.currentTime, 0.07);
}

export function mute(value: boolean): void {
  muted = value;
  if (master) master.gain.value = muted ? 0 : MASTER;
}

/** Returns a function that fades the sound out before its end, for sounds of things that may be cut short. */
function play(name: SoundName, as?: Sound['group']): (() => void) | undefined {
  const buffer = buffers[name];
  if (!ctx || !master || !buffer || muted) return;
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] ?? -1) < MIN_GAP) return;
  lastPlayed[name] = now;
  const { volume, vary = 0, group }: Sound = SOUNDS[name];
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
  gain.gain.value = volume;
  source.connect(gain).connect(mix[as ?? group]);
  source.start();
  return () => {
    if (!ctx) return;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    source.stop(ctx.currentTime + 0.4);
  };
}

export const sfx = Object.fromEntries(
  (Object.keys(SOUNDS) as SoundName[]).map((name) => [name, (as?: Sound['group']) => play(name, as)]),
) as Record<SoundName, (as?: Sound['group']) => ReturnType<typeof play>>;
