/**
 * Sound effects from assets/sfx/<name>.wav, embedded in the game file.
 * To swap a sound, replace the file and rebuild the game.
 */
interface Sound {
  /** Volume 0-1. */
  volume: number;
  /** Random pitch change, so frequent sounds do not feel identical. */
  vary?: number;
  /** Substitute sound used until assets/sfx has its own file. */
  fallback?: string;
}

const SOUNDS = {
  swing: { volume: 0.55, vary: 0.1 },
  heavy: { volume: 0.6, vary: 0.06 },
  hit: { volume: 0.7, vary: 0.1 },
  crit: { volume: 0.85, vary: 0.05 },
  kill: { volume: 0.65, vary: 0.08 },
  hurt: { volume: 0.9, vary: 0.04 },
  dodge: { volume: 0.5, vary: 0.08 },
  bow: { volume: 0.6, vary: 0.06 },
  charged: { volume: 0.35 },
  thud: { volume: 0.4, vary: 0.12 },
  orb: { volume: 0.5, vary: 0.08 },
  parry: { volume: 0.6, vary: 0.06 },
  warn: { volume: 0.35, vary: 0.04 },
  growl: { volume: 0.6, vary: 0.1 },
  slam: { volume: 0.7, vary: 0.05 },
  spawn: { volume: 0.5 },
  gate: { volume: 0.6 },
  pickup: { volume: 0.6 },
  win: { volume: 0.8 },
  dead: { volume: 0.9 },
  levelup: { volume: 0.7, fallback: 'win' },
  choose: { volume: 0.6, fallback: 'pickup' },
  artifact: { volume: 0.75, fallback: 'pickup' },
  soul: { volume: 0.25, vary: 0.15, fallback: 'charged' },
  zap: { volume: 0.55, vary: 0.1, fallback: 'parry' },
  blast: { volume: 0.65, vary: 0.08, fallback: 'slam' },
  block: { volume: 0.7, fallback: 'parry' },
  axe: { volume: 0.7, vary: 0.06, fallback: 'heavy' },
  dagger: { volume: 0.45, vary: 0.12, fallback: 'swing' },
  spear: { volume: 0.55, vary: 0.08, fallback: 'swing' },
  staff: { volume: 0.45, vary: 0.08, fallback: 'orb' },
  crossbow: { volume: 0.7, vary: 0.05, fallback: 'bow' },
  reload: { volume: 0.4, fallback: 'charged' },
  chakram: { volume: 0.5, vary: 0.08, fallback: 'swing' },
  catch: { volume: 0.35, vary: 0.08, fallback: 'pickup' },
  rune: { volume: 0.45, vary: 0.08, fallback: 'soul' },
  orbs: { volume: 0.45, vary: 0.1, fallback: 'orb' },
  equip: { volume: 0.6, fallback: 'pickup' },
  fireball: { volume: 0.6, vary: 0.05, fallback: 'heavy' },
  explosion: { volume: 0.75, vary: 0.06, fallback: 'blast' },
  frost: { volume: 0.7, fallback: 'spawn' },
  storm: { volume: 0.75, fallback: 'zap' },
  ward: { volume: 0.6, fallback: 'charged' },
  blink: { volume: 0.6, vary: 0.05, fallback: 'dodge' },
  spirits: { volume: 0.55, fallback: 'orb' },
  ready: { volume: 0.25, fallback: 'soul' },
  smash: { volume: 0.55, vary: 0.1, fallback: 'thud' },
  spikes: { volume: 0.5, vary: 0.06, fallback: 'parry' },
  chest: { volume: 0.65, fallback: 'gate' },
  locked: { volume: 0.5, fallback: 'block' },
  key: { volume: 0.55, fallback: 'pickup' },
  coin: { volume: 0.5, vary: 0.1, fallback: 'key' },
  crumble: { volume: 0.7, vary: 0.06, fallback: 'smash' },
  fuse: { volume: 0.5, fallback: 'warn' },
  armor: { volume: 0.6, vary: 0.05, fallback: 'block' },
  armorUp: { volume: 0.55, fallback: 'block' },
  toll: { volume: 0.85, vary: 0.03, fallback: 'slam' },
  roar: { volume: 0.85, vary: 0.05, fallback: 'growl' },
  bossdown: { volume: 0.9, fallback: 'slam' },
} satisfies Record<string, Sound>;

type SoundName = keyof typeof SOUNDS;

const MASTER = 0.7;
/** The same sound does not overlap itself more often than every this many seconds. */
const MIN_GAP = 0.04;

const files = import.meta.glob<string>('../../assets/sfx/*.wav', { eager: true, query: '?inline', import: 'default' });

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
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
export const audioOut = () => (ctx && master ? { ctx, out: master } : null);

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
    master.connect(limiter).connect(ctx.destination);
    for (const name of Object.keys(SOUNDS) as SoundName[]) decode(ctx, name);
    for (const run of waiting.splice(0)) run();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function mute(value: boolean): void {
  muted = value;
  if (master) master.gain.value = muted ? 0 : MASTER;
}

function play(name: SoundName): void {
  const buffer = buffers[name];
  if (!ctx || !master || !buffer || muted) return;
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] ?? -1) < MIN_GAP) return;
  lastPlayed[name] = now;
  const { volume, vary = 0 }: Sound = SOUNDS[name];
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start();
}

export const sfx = Object.fromEntries(
  (Object.keys(SOUNDS) as SoundName[]).map((name) => [name, () => play(name)]),
) as Record<SoundName, () => void>;
