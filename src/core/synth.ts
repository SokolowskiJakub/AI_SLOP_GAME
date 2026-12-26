import type { Score, Voice } from '../data/scores';

const RATE = 32000;
/** Seconds of music made at once, and how long its last notes may ring. */
const PIECE = 4, TAIL = 7;

/** Reads a part: every note with its place and length in steps. */
export function readNotes(text: string, every: number, steps: number): { at: number; long: number; values: number[] }[] {
  const words = text.replace(/\|/g, ' ').trim().split(/\s+/), out: { at: number; long: number; values: number[] }[] = [];
  for (let i = 0; i * every < steps; i++) {
    const word = words[i % words.length], last = out.at(-1);
    if (word === '_') { if (last) last.long += every; }
    else if (word !== '.') out.push({ at: i * every, long: every, values: word.split('+').map(Number) });
  }
  return out;
}

const readChords = (score: Score) => score.chords.replace(/\|/g, ' ').trim().split(/\s+/).map((w) => ({ root: parseInt(w, 10), major: w.endsWith('M') }));
export const stepTime = (score: Score): number => 60 / score.tempo / 4;
export const lengthInSteps = (score: Score): number => readChords(score).length * score.bar;

/** Midi number of a degree of the scale; a major chord on the fifth degree raises the seventh one. */
export function pitch(score: Score, degree: number, major: boolean): number {
  const octave = Math.floor(degree / 7), step = degree - octave * 7;
  return score.root + octave * 12 + score.scale[step] + (major && step === 6 ? 1 : 0);
}

type Play = (o: { ctx: OfflineAudioContext; out: AudioNode; noise: AudioBuffer }, t: number, long: number, hz: number, volume: number) => void;

/** Gain that rises, stays and fades out. */
function swell(ctx: OfflineAudioContext, out: AudioNode, t: number, long: number, volume: number, rise: number, fall: number): GainNode {
  const g = ctx.createGain(), top = Math.min(rise, long * 0.6);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + top);
  g.gain.setValueAtTime(volume, Math.max(t + top, t + long));
  g.gain.linearRampToValueAtTime(0, Math.max(t + top, t + long) + fall);
  g.connect(out);
  return g;
}

/** Gain that starts at once and dies away. */
function strike(ctx: OfflineAudioContext, out: AudioNode, t: number, volume: number, fade: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, t + fade);
  g.connect(out);
  return g;
}

function tone(ctx: OfflineAudioContext, out: AudioNode, type: OscillatorType, hz: number, t: number, end: number, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = hz;
  o.detune.value = detune;
  o.connect(out);
  o.start(t);
  o.stop(end);
  return o;
}

function filter(ctx: OfflineAudioContext, out: AudioNode, type: BiquadFilterType, hz: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  f.connect(out);
  return f;
}

function vibrato(ctx: OfflineAudioContext, oscillators: OscillatorNode[], t: number, end: number, cents: number): void {
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(cents, t + 0.5);
  tone(ctx, depth, 'sine', 5.2, t, end);
  for (const o of oscillators) depth.connect(o.detune);
}

/** Partials of a church bell: ratio to the note, strength, share of the ringing time. */
const PARTIALS = [[0.5, 0.45, 1], [1, 0.7, 0.8], [1.19, 0.4, 0.6], [1.5, 0.2, 0.45], [2, 0.5, 0.5], [2.52, 0.16, 0.3], [3.01, 0.14, 0.22], [4.1, 0.1, 0.14]];

const bell = (ring: number): Play => ({ ctx, out }, t, _long, hz, volume) => {
  for (const [ratio, part, share] of PARTIALS) tone(ctx, strike(ctx, out, t, volume * part * 0.5, ring * share), 'sine', hz * ratio, t, t + ring * share);
};

const drumNoise = (type: BiquadFilterType, hz: number, q: number, fade: number): Play => ({ ctx, out, noise }, t, _long, _hz, volume) => {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.connect(filter(ctx, strike(ctx, out, t, volume, fade), type, hz, q));
  s.start(t, (t * 7.13) % 1.5, fade);
};

const VOICES: Record<Voice, Play> = {
  pad: ({ ctx, out }, t, long, hz, volume) => {
    const end = t + long + 1.3, f = filter(ctx, swell(ctx, out, t, long, volume * 0.22, 0.9, 1.2), 'lowpass', 720);
    for (const d of [-8, 0, 7]) tone(ctx, f, 'sawtooth', hz, t, end, d);
  },
  choir: ({ ctx, out }, t, long, hz, volume) => {
    const end = t + long + 1.1, g = swell(ctx, out, t, long, volume, 0.5, 1), a = filter(ctx, g, 'bandpass', 640, 3.5), b = filter(ctx, g, 'bandpass', 1100, 5);
    const voices = [-9, 6].flatMap((d) => [tone(ctx, a, 'sawtooth', hz, t, end, d), tone(ctx, b, 'sawtooth', hz, t, end, d + 3)]);
    vibrato(ctx, voices, t, end, 9);
  },
  organ: ({ ctx, out }, t, long, hz, volume) => {
    const g = swell(ctx, out, t, long, volume * 0.35, 0.05, 0.3);
    for (const [ratio, part] of [[0.5, 0.6], [1, 1], [2, 0.6], [3, 0.35], [4, 0.25], [6, 0.12]]) {
      const p = ctx.createGain();
      p.gain.value = part;
      p.connect(g);
      tone(ctx, p, 'sine', hz * ratio, t, t + long + 0.35, ratio * 1.5);
    }
  },
  viol: ({ ctx, out }, t, long, hz, volume) => {
    const end = t + long + 0.35, f = filter(ctx, swell(ctx, out, t, long, volume * 0.5, 0.14, 0.3), 'lowpass', 1900);
    vibrato(ctx, [tone(ctx, f, 'sawtooth', hz, t, end, -4), tone(ctx, f, 'sawtooth', hz, t, end, 5)], t, end, 11);
  },
  stab: ({ ctx, out }, t, _long, hz, volume) => {
    const f = filter(ctx, strike(ctx, out, t, volume * 0.7, 0.24), 'lowpass', 2400, 1.2);
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(420, t + 0.16);
    for (const d of [-6, 6]) tone(ctx, f, 'sawtooth', hz, t, t + 0.25, d);
  },
  harp: ({ ctx, out }, t, _long, hz, volume) => {
    tone(ctx, strike(ctx, out, t, volume, 1.3), 'triangle', hz, t, t + 1.3);
    tone(ctx, strike(ctx, out, t, volume * 0.35, 0.5), 'sine', hz * 2, t, t + 0.5, 4);
  },
  pluck: ({ ctx, out }, t, _long, hz, volume) => {
    tone(ctx, filter(ctx, strike(ctx, out, t, volume * 0.7, 0.32), 'lowpass', 1500, 2), 'square', hz, t, t + 0.34);
  },
  bass: ({ ctx, out }, t, long, hz, volume) => {
    const f = filter(ctx, swell(ctx, out, t, long * 0.85, volume, 0.02, 0.12), 'lowpass', 420);
    tone(ctx, f, 'triangle', hz, t, t + long + 0.2);
    tone(ctx, f, 'sawtooth', hz, t, t + long + 0.2, 5);
  },
  bell: bell(4),
  toll: bell(7),
  drum: ({ ctx, out, noise }, t, long, hz, volume) => {
    const o = tone(ctx, strike(ctx, out, t, volume, 0.5), 'sine', 120, t, t + 0.5);
    o.frequency.setValueAtTime(125, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.14);
    drumNoise('lowpass', 500, 0.7, 0.09)({ ctx, out, noise }, t, long, hz, volume * 0.6);
  },
  bones: drumNoise('bandpass', 2300, 3, 0.09),
  tick: drumNoise('highpass', 6500, 0.7, 0.04),
};
const DRUMS: Voice[] = ['drum', 'bones', 'tick'];
/** How much of a voice goes to the echo of the vault. */
const ECHO: Partial<Record<Voice, number>> = { bass: 0.05, drum: 0.18, stab: 0.2, pad: 0.3, tick: 0.3 };

/** Plays a score into a seamless loop. It is made piece by piece: thousands of notes at once would take several times longer. */
export async function render(score: Score): Promise<AudioBuffer> {
  const length = Math.round(lengthInSteps(score) * stepTime(score) * RATE), loop = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: RATE });
  const pieces = Math.max(1, Math.round(length / RATE / PIECE)), steps = lengthInSteps(score) / pieces;
  for (let i = 0; i < pieces; i++) {
    const from = i * steps * stepTime(score), sound = await renderPiece(score, i * steps, (i + 1) * steps, from);
    // What rings on after the last bar is added to the beginning, so the loop has no seam.
    for (const ch of [0, 1]) {
      const source = sound.getChannelData(ch), target = loop.getChannelData(ch), start = Math.round(from * RATE);
      for (let k = 0; k < source.length; k++) target[(start + k) % length] += source[k];
    }
  }
  return loop;
}

/** The notes that begin between two steps, together with everything that rings after them. */
function renderPiece(score: Score, first: number, last: number, from: number): Promise<AudioBuffer> {
  const step = stepTime(score), ctx = new OfflineAudioContext(2, Math.ceil(((last - first) * step + TAIL) * RATE), RATE);
  const { noise, echo } = (rooms ??= makeRooms());
  const vault = ctx.createConvolver();
  vault.buffer = echo;
  vault.connect(ctx.destination);

  const chords = readChords(score);
  for (const part of score.parts) {
    const pan = ctx.createStereoPanner(), send = ctx.createGain();
    pan.pan.value = part.pan ?? 0;
    pan.connect(ctx.destination);
    send.gain.value = ECHO[part.voice] ?? 0.5;
    pan.connect(send).connect(vault);
    const sustained = part.voice === 'pad' || part.voice === 'choir' || part.voice === 'organ', drum = DRUMS.includes(part.voice);
    for (const { at, long, values } of readNotes(part.notes, part.every, lengthInSteps(score))) {
      if (at < first || at >= last) continue;
      const chord = chords[Math.floor(at / score.bar)];
      for (const value of values) {
        let degree = drum ? 0 : value + (part.follow ? chord.root : 0);
        // Chords stay close to each other instead of jumping up and down.
        if (part.follow && (sustained || part.voice === 'bass')) while (degree - (sustained ? 0 : value) > 4) degree -= 7;
        const hz = 440 * 2 ** ((pitch(score, degree + (part.octave ?? 0) * 7, chord.major) - 69) / 12);
        VOICES[part.voice]({ ctx, out: pan, noise }, at * step - from, long * step, hz, part.volume * (drum ? value / 3 : 1));
      }
    }
  }
  return ctx.startRendering();
}

let rooms: { noise: AudioBuffer; echo: AudioBuffer } | undefined;
/** Noise for the drums and the echo of the vault, shared by all pieces. */
function makeRooms(): { noise: AudioBuffer; echo: AudioBuffer } {
  const noise = new AudioBuffer({ length: RATE * 2, sampleRate: RATE }), hiss = noise.getChannelData(0);
  for (let i = 0; i < hiss.length; i++) hiss[i] = Math.random() * 2 - 1;
  const echo = new AudioBuffer({ length: RATE * 2.4, numberOfChannels: 2, sampleRate: RATE });
  for (const ch of [0, 1]) {
    const d = echo.getChannelData(ch);
    let soft = 0;
    for (let i = 0; i < d.length; i++) d[i] = (soft += (Math.random() * 2 - 1 - soft) * 0.35) * Math.pow(1 - i / d.length, 3);
  }
  return { noise, echo };
}

/** Turns any recording into a loop: its end fades into its beginning. */
export function crossfade(sound: AudioBuffer, seconds = 2.5): AudioBuffer {
  const blend = Math.min(Math.round(seconds * sound.sampleRate), Math.floor(sound.length / 3)), length = sound.length - blend;
  const out = new AudioBuffer({ length, numberOfChannels: sound.numberOfChannels, sampleRate: sound.sampleRate });
  for (let ch = 0; ch < sound.numberOfChannels; ch++) {
    const from = sound.getChannelData(ch), to = out.getChannelData(ch);
    to.set(from.subarray(0, length));
    for (let i = 0; i < blend; i++) to[i] = from[i] * Math.sin((i / blend) * Math.PI / 2) + from[length + i] * Math.cos((i / blend) * Math.PI / 2);
  }
  return out;
}
