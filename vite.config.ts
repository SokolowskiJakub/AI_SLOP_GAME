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

// Everything goes into one dist/index.html that works after a double click (file://).
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  plugins: [inlineIcon, notices, viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
});
