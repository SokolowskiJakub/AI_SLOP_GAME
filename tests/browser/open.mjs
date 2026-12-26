// Otwiera zbudowany dist/index.html z dysku w zainstalowanym Chrome.
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export async function openGame({ width = 1920, height = 1080 } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack ?? String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  // Zapisuje długości odtwarzanych dźwięków i liczbę odczytanych plików.
  await page.addInitScript(() => {
    window.audioLog = { decoded: 0, played: [] };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...a) { return decode.apply(this, a).then((b) => { window.audioLog.decoded++; return b; }); };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.audioLog.played.push(+this.buffer.duration.toFixed(2)); return start.apply(this, a); };
  });
  await page.goto(pathToFileURL(path.join(root, 'dist/index.html')).href);
  await page.waitForFunction(() => window.podziemie?.scene?.isActive('title'), null, { timeout: 15000 });
  return { browser, page, errors };
}

/** Zamknięcie Chrome potrafi się zawiesić, więc czekamy najwyżej 3 sekundy. */
export async function finish(browser, code = 0) {
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
  process.exit(code);
}
