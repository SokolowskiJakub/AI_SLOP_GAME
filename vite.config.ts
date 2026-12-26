import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Vite would copy the icon next to the page, and the page has to stay a single file. */
const inlineIcon: Plugin = {
  name: 'inline-icon',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('%ICON%', `data:image/png;base64,${readFileSync('assets/gfx/menu/icon.png', 'base64')}`) },
};

// Everything goes into one dist/index.html that works after a double click (file://).
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  plugins: [inlineIcon, viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
});
