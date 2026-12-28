// Opens the built dist/index.html from disk in the installed Chrome.
import { chromium } from 'playwright-core';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Tests give way to whatever else the computer is doing; the browser inherits the priority.
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);

export async function openGame({ width = 1920, height = 1080 } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack ?? String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  // Records the lengths of played sounds, separately of looped music, and the number of decoded files.
  await page.addInitScript(() => {
    window.audioLog = { decoded: 0, played: [], loops: [] };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...a) { return decode.apply(this, a).then((b) => { window.audioLog.decoded++; return b; }); };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.audioLog[this.loop ? 'loops' : 'played'].push(+this.buffer.duration.toFixed(2)); return start.apply(this, a); };
  });
  // GAME=<file> opens another build, to compare two versions
  await page.goto(pathToFileURL(path.resolve(root, process.env.GAME ?? 'dist/index.html')).href);
  await page.waitForFunction(() => window.__game?.scene?.isActive('title'), null, { timeout: 15000 });
  return { browser, page, errors };
}

/** From the title screen through the choice of the hero into a run. */
export async function startRun(page, hero = 'sword') {
  await page.evaluate((id) => localStorage.setItem('slop-and-sorcery.hero', id), hero);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.isActive('heroes'), null, { timeout: 15000 });
  await page.keyboard.press('Enter');
  // Starting takes longer on a busy computer, so wait for the game and not for the clock.
  await page.waitForFunction(() => window.__game.scene.getScene('game').stats?.time > 0.3, null, { timeout: 30000 });
}

/** Closing Chrome can hang, so wait at most 3 seconds. */
export async function finish(browser, code = 0) {
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
  process.exit(code);
}
