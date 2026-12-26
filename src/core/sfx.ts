/** Efekty dźwiękowe syntezowane w locie, bez plików audio. */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;

/** Przeglądarki pozwalają włączyć dźwięk dopiero po kliknięciu lub klawiszu. */
export function unlockAudio(): void {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute(): boolean {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function envelope(dur: number, vol: number, delay: number): GainNode {
  const g = ctx!.createGain();
  const t = ctx!.currentTime + delay;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  g.connect(master!);
  return g;
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
  if (!ctx || muted) return;
  const o = ctx.createOscillator();
  const t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  o.connect(envelope(dur, vol, delay));
  o.start(t);
  o.stop(t + dur);
}

function noise(filter: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
  if (!ctx || muted) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  const t = ctx.currentTime + delay;
  f.type = filter;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  src.connect(f).connect(envelope(dur, vol, delay));
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur);
}

const vary = (f: number): number => f * (0.92 + Math.random() * 0.16);

export const sfx = {
  swing: () => noise('bandpass', vary(900), 2600, 0.12, 0.35),
  heavy: () => { noise('bandpass', 500, 1900, 0.2, 0.5); tone('sine', 140, 60, 0.16, 0.3); },
  hit: () => { noise('lowpass', vary(2400), 300, 0.09, 0.6); tone('square', vary(190), 70, 0.08, 0.18); },
  crit: () => { noise('lowpass', 3400, 250, 0.16, 0.7); tone('square', 260, 60, 0.14, 0.25); },
  kill: () => { noise('lowpass', 1500, 120, 0.3, 0.6); tone('sawtooth', vary(170), 40, 0.28, 0.2); },
  hurt: () => { tone('sawtooth', 240, 60, 0.3, 0.4); noise('lowpass', 900, 120, 0.22, 0.6); },
  dodge: () => noise('highpass', 700, 2600, 0.16, 0.16),
  bow: () => { tone('triangle', vary(420), 130, 0.09, 0.4); noise('highpass', 1800, 4200, 0.1, 0.2); },
  charged: () => tone('sine', 1150, 1400, 0.09, 0.14),
  thud: () => noise('lowpass', 1000, 200, 0.06, 0.3),
  orb: () => tone('sine', 420, 170, 0.28, 0.24),
  parry: () => { tone('triangle', 1500, 900, 0.12, 0.25); tone('square', 2200, 1600, 0.05, 0.08); },
  warn: () => tone('square', 620, 520, 0.07, 0.09),
  growl: () => tone('sawtooth', 85, 130, 0.38, 0.28),
  slam: () => { noise('lowpass', 600, 60, 0.35, 0.9); tone('sine', 95, 32, 0.35, 0.6); },
  spawn: () => tone('sine', 110, 330, 0.5, 0.16),
  gate: () => { for (let i = 0; i < 4; i++) noise('bandpass', 700, 350, 0.06, 0.4, i * 0.06); tone('sine', 75, 40, 0.28, 0.5, 0.24); },
  pickup: () => { tone('triangle', 520, 540, 0.1, 0.25); tone('triangle', 780, 800, 0.16, 0.25, 0.08); },
  win: () => [262, 330, 392, 523].forEach((f, i) => tone('triangle', f, f, 0.5, 0.22, i * 0.14)),
  dead: () => { tone('sawtooth', 190, 38, 1.2, 0.3); tone('sine', 62, 30, 1.6, 0.5); },
};
