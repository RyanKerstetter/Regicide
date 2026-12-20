import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built site works from any folder (GitHub Pages, itch.io, a sub-path...).
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  server: {
    port: 5173,
  },
});
