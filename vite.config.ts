import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Wszystko trafia do jednego dist/index.html, który działa po dwukliku (file://).
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
});
