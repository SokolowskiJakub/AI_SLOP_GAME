import { gainOf, GROUPS, saveLevel, type Group } from './volume';

/**
 * Sound effects from assets/sfx/<name>.wav, embedded in the game file.
 * To swap a sound, replace the file and rebuild the game.
 */
interface Sound {
  /** Which volume setting it follows. Sounds shared by the hero and enemies get the group when they are played. */
  group: Exclude<Group, 'all' | 'music'>;
  /** Volume 0-1. */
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
  dead: { group: 'hero', volume: 0.9 },
  levelup: { group: 'world', volume: 0.7, fallback: 'win' },
  choose: { group: 'world', volume: 0.6, fallback: 'pickup' },
  artifact: { group: 'world', volume: 0.75, fallback: 'pickup' },
  soul: { group: 'world', volume: 0.25, vary: 0.15, fallback: 'charged' },
  zap: { group: 'hero', volume: 0.55, vary: 0.1, fallback: 'parry' },
  blast: { group: 'foes', volume: 0.65, vary: 0.08, fallback: 'slam' },
  block: { group: 'hero', volume: 0.7, fallback: 'parry' },
  axe: { group: 'hero', volume: 0.7, vary: 0.06, fallback: 'heavy' },
  dagger: { group: 'hero', volume: 0.45, vary: 0.12, fallback: 'swing' },
  spear: { group: 'hero', volume: 0.55, vary: 0.08, fallback: 'swing' },
  staff: { group: 'hero', volume: 0.45, vary: 0.08, fallback: 'orb' },
  crossbow: { group: 'hero', volume: 0.7, vary: 0.05, fallback: 'bow' },
  reload: { group: 'hero', volume: 0.4, fallback: 'charged' },
  chakram: { group: 'hero', volume: 0.5, vary: 0.08, fallback: 'swing' },
  catch: { group: 'hero', volume: 0.35, vary: 0.08, fallback: 'pickup' },
  rune: { group: 'hero', volume: 0.45, vary: 0.08, fallback: 'soul' },
  orbs: { group: 'hero', volume: 0.45, vary: 0.1, fallback: 'orb' },
  equip: { group: 'hero', volume: 0.6, fallback: 'pickup' },
  fireball: { group: 'spells', volume: 0.6, vary: 0.05, fallback: 'heavy' },
  explosion: { group: 'world', volume: 0.75, vary: 0.06, fallback: 'blast' },
  frost: { group: 'spells', volume: 0.7, fallback: 'spawn' },
  storm: { group: 'spells', volume: 0.75, fallback: 'zap' },
  ward: { group: 'spells', volume: 0.6, fallback: 'charged' },
  blink: { group: 'spells', volume: 0.6, vary: 0.05, fallback: 'dodge' },
  spirits: { group: 'spells', volume: 0.55, fallback: 'orb' },
  ready: { group: 'spells', volume: 0.25, fallback: 'soul' },
  smash: { group: 'world', volume: 0.55, vary: 0.1, fallback: 'thud' },
  spikes: { group: 'world', volume: 0.5, vary: 0.06, fallback: 'parry' },
  chest: { group: 'world', volume: 0.65, fallback: 'gate' },
  locked: { group: 'world', volume: 0.5, fallback: 'block' },
  key: { group: 'world', volume: 0.55, fallback: 'pickup' },
  coin: { group: 'world', volume: 0.5, vary: 0.1, fallback: 'key' },
  crumble: { group: 'world', volume: 0.7, vary: 0.06, fallback: 'smash' },
  fuse: { group: 'world', volume: 0.5, fallback: 'warn' },
  armor: { group: 'hero', volume: 0.6, vary: 0.05, fallback: 'block' },
  armorUp: { group: 'world', volume: 0.55, fallback: 'block' },
  toll: { group: 'foes', volume: 0.85, vary: 0.03, fallback: 'slam' },
  roar: { group: 'foes', volume: 0.85, vary: 0.05, fallback: 'growl' },
  bossdown: { group: 'foes', volume: 0.9, fallback: 'slam' },
  leap: { group: 'foes', volume: 0.35, vary: 0.15, fallback: 'swing' },
  hatch: { group: 'foes', volume: 0.55, vary: 0.1, fallback: 'smash' },
  web: { group: 'foes', volume: 0.45, vary: 0.1, fallback: 'dodge' },
  splash: { group: 'foes', volume: 0.45, vary: 0.1, fallback: 'dodge' },
  chime: { group: 'foes', volume: 0.6, vary: 0.05, fallback: 'parry' },
  beam: { group: 'foes', volume: 0.5, vary: 0.08, fallback: 'zap' },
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
    mix.all.connect(master).connect(limiter);
    for (const name of Object.keys(SOUNDS) as SoundName[]) decode(ctx, name);
    for (const run of waiting.splice(0)) run();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function mute(value: boolean): void {
  muted = value;
  if (master) master.gain.value = muted ? 0 : MASTER;
}

function play(name: SoundName, as?: Sound['group']): void {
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
}

export const sfx = Object.fromEntries(
  (Object.keys(SOUNDS) as SoundName[]).map((name) => [name, (as?: Sound['group']) => play(name, as)]),
) as Record<SoundName, (as?: Sound['group']) => void>;
