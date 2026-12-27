import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Vite would copy the icon next to the page, and the page has to stay a single file. */
const inlineIcon: Plugin = {
  name: 'inline-icon',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('%ICON%', `data:image/png;base64,${readFileSync('assets/gfx/menu/icon.png', 'base64')}`) },
};

/** Licenses of the game and of the work of others inside it. They ask to travel with every copy. */
const NOTICES = ['LICENSE', 'node_modules/phaser/LICENSE.md', 'node_modules/@fontsource/jersey-20/LICENSE', 'node_modules/@fontsource/jacquard-24/LICENSE'];
const notices: Plugin = {
  name: 'notices',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace('</body>', () => `<script type="text/plain" id="licenses">\n${NOTICES.map((file) => readFileSync(file, 'utf8').trim()).join('\n\n----------\n\n')}\n</script>\n</body>`) },
};

/** Moves the game to the end of the page: when it is opened from the internet, the loading screen shows long before all of it has arrived. */
const gameLast: Plugin = {
  name: 'game-last',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return;
    const html = String(page.source), from = html.indexOf('<script type="module"'), to = html.indexOf('</script>', from) + '</script>'.length, end = html.lastIndexOf('</body>');
    if (from < 0 || end < to) throw new Error('The script of the game was not found in the page');
    page.source = `${html.slice(0, from)}${html.slice(to, end)}${html.slice(from, to)}\n${html.slice(end)}`;
  },
};

// Everything goes into one dist/index.html that works after a double click (file://).
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  plugins: [inlineIcon, notices, viteSingleFile(), gameLast],
  build: { chunkSizeWarningLimit: 4000 },
});
