// Renders every track and measures it. Optional argument: folder for WAV files to listen to.
import { writeFileSync } from 'node:fs';
import { finish, openGame } from './open.mjs';

const folder = process.argv[2];
const { browser, page, errors } = await openGame({ width: 960, height: 540 });
await page.keyboard.press('Enter');
const tracks = await page.evaluate(async (wav) => {
  const { SCORES, render } = window.__music, out = [];
  for (const [id, score] of Object.entries(SCORES)) {
    const start = performance.now(), sound = await render(score), took = performance.now() - start;
    const [l, r] = [sound.getChannelData(0), sound.getChannelData(1)], rate = sound.sampleRate;
    let sum = 0, peak = 0, jump = 0;
    const seconds = [];
    for (let i = 0; i < l.length; i++) {
      sum += l[i] * l[i]; peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
      if (i) jump = Math.max(jump, Math.abs(l[i] - l[i - 1]));
      seconds[Math.floor(i / rate)] = (seconds[Math.floor(i / rate)] ?? 0) + (l[i] * l[i]) / rate;
    }
    const rms = Math.sqrt(sum / l.length), item = { id, length: l.length / rate, took, rms, peak: peak / rms, quietest: Math.sqrt(Math.min(...seconds.slice(0, -1))) / rms, loudest: Math.sqrt(Math.max(...seconds)) / rms, seam: Math.abs(l[0] - l[l.length - 1]) / jump };
    if (wav) { const k = 0.8 / peak, pcm = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { pcm[i * 2] = l[i] * k * 32767; pcm[i * 2 + 1] = r[i] * k * 32767; }
      const b = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); item.pcm = btoa(s); item.rate = rate; }
    out.push(item);
  }
  return out;
}, !!folder);

let failed = 0;
for (const t of tracks) {
  // Loudness is evened out in the game, so only the proportions matter: no gaps, no lone peaks, no click where the loop closes.
  const ok = t.length > 25 && t.length < 65 && t.quietest > 0.15 && t.loudest < 2.2 && t.peak < 9 && t.seam <= 1;
  if (!ok) failed++;
  console.log(`${ok ? 'ok ' : 'BAD'} ${t.id}: ${t.length.toFixed(1)} s, rendered in ${Math.round(t.took)} ms, loudness ${t.rms.toFixed(3)}, peak ×${t.peak.toFixed(1)}, quietest second ×${t.quietest.toFixed(2)}, loudest ×${t.loudest.toFixed(2)}, seam ${t.seam.toFixed(2)}`);
  if (folder) {
    const data = Buffer.from(t.pcm, 'base64'), head = Buffer.alloc(44);
    head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
    head.writeUInt32LE(t.rate, 24); head.writeUInt32LE(t.rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
    writeFileSync(`${folder}/${t.id}.wav`, Buffer.concat([head, data]));
  }
}
if (errors.length) console.log('errors:', errors.slice(0, 3));
console.log(`Music: ${tracks.length - failed} / ${tracks.length}`);
await finish(browser, failed || errors.length ? 1 : 0);
