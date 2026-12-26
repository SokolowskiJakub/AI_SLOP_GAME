import { SCORES, type TrackId } from '../data/scores';
import { audioOut, mute, onUnlock } from './sfx';
import { crossfade, render } from './synth';

/**
 * Background music. Every track comes from assets/music/<track>.mp3 (.ogg, .wav) or, without a file, from its score.
 * Between fights it is quiet and muffled, as if it came through a wall; when the doors close it opens up.
 */
const files = import.meta.glob<string>('../../assets/music/*.{mp3,ogg,wav}', { eager: true, query: '?inline', import: 'default' });

/** Average loudness that every track is brought to. */
const LOUDNESS = 0.075;
const CALM = { volume: 0.55, tone: 1000 }, FIGHT = { volume: 1, tone: 15000 };
/** Seconds in which one track gives way to another. */
const FADE = 1.6;

/** Tracks kept in memory. */
const KEPT = 4;

interface Playing { id: TrackId; source: AudioBufferSourceNode; tone: BiquadFilterNode; gain: GainNode }

const loops = new Map<TrackId, Promise<AudioBuffer>>();
let wanted: TrackId | null = null, fighting = false, playing: Playing | null = null;
let off = false;

async function load(ctx: AudioContext, id: TrackId): Promise<AudioBuffer> {
  const uri = Object.entries(files).find(([path]) => path.split('/').pop()!.replace(/\.\w+$/, '') === id)?.[1];
  if (!uri) return render(SCORES[id]);
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  return crossfade(await ctx.decodeAudioData(bytes.buffer));
}

/** Gets a track ready, so it can start without waiting. */
export function prepareMusic(id: TrackId): void {
  const audio = audioOut();
  if (!audio || loops.has(id)) return;
  loops.set(id, load(audio.ctx, id));
  // A finished floor will not come back in this run, so its track does not have to take up memory.
  for (const old of loops.keys()) if (loops.size > KEPT && old !== playing?.id && old !== wanted) loops.delete(old);
}

function loudness(sound: AudioBuffer): number {
  const d = sound.getChannelData(0);
  let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 7) { sum += d[i] * d[i]; n++; }
  return Math.sqrt(sum / n) || 1;
}

function stop(ctx: AudioContext): void {
  if (!playing) return;
  playing.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
  playing.source.stop(ctx.currentTime + FADE);
  playing = null;
}

function balance(ctx: AudioContext): void {
  if (!playing) return;
  const { volume, tone } = fighting ? FIGHT : CALM, slope = 0.5;
  playing.gain.gain.setTargetAtTime(volume, ctx.currentTime, slope);
  playing.tone.frequency.setTargetAtTime(tone, ctx.currentTime, slope);
}

async function change(): Promise<void> {
  const audio = audioOut();
  if (!audio) return;
  const { ctx, out } = audio, id = off ? null : wanted;
  if (playing?.id === id) return balance(ctx);
  stop(ctx);
  if (!id) return;
  prepareMusic(id);
  const buffer = await loops.get(id)!;
  // Something else may have been chosen while the track was getting ready.
  if ((off ? null : wanted) !== id || playing) return;
  const source = ctx.createBufferSource(), level = ctx.createGain(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  level.gain.value = LOUDNESS / loudness(buffer);
  tone.type = 'lowpass';
  tone.frequency.value = CALM.tone;
  gain.gain.value = 0;
  source.connect(level).connect(tone).connect(gain).connect(out);
  source.start();
  playing = { id, source, tone, gain };
  balance(ctx);
}

/** Chooses the track and tells whether a fight is on. Can be called on every frame. */
export function playMusic(id: TrackId | null, fight = false): void {
  if (id === wanted && fight === fighting) return;
  wanted = id;
  fighting = fight;
  void change();
}

let quiet = 0;
/** Everything, then no music, then silence. Returns the number of the setting. */
export function switchSound(next = (quiet + 1) % 3): number {
  quiet = next;
  off = quiet > 0;
  mute(quiet === 2);
  void change();
  return quiet;
}

onUnlock(() => void change());
