import { defineConfig } from 'vite';

// Relative base: the built package is loaded from a CDN folder or a local file inside the app.
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
