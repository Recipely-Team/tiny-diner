import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const dir = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

// Relative base: the built package is loaded from a CDN folder or a local file inside the app.
export default defineConfig({
  base: './',
  // A build stamp: every deploy gets new asset names, so an edge can never serve a stale or
  // wrongly cached copy under the new name (2026-11-24: a 404 fallback cached as the main script).
  define: { __BUILD__: JSON.stringify(new Date().toISOString()) },
  // Layer aliases (Clean Architecture, docs/architecture.md): every import names its layer.
  resolve: {
    alias: {
      '@domain': dir('./src/domain'),
      '@application': dir('./src/application'),
      '@infrastructure': dir('./src/infrastructure'),
      '@presentation': dir('./src/presentation'),
      '@root': dir('./src'),
    },
  },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
