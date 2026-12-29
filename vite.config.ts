/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Bundles public/art/manifest.json so the game never fetches at runtime. Edits hot-reload in dev. */
function artManifest(): Plugin {
  const id = 'virtual:art-manifest';
  const file = resolve(import.meta.dirname, 'public/art/manifest.json');
  return {
    name: 'art-manifest',
    resolveId: (source) => (source === id ? '\0' + id : undefined),
    load(source) {
      if (source !== '\0' + id) return;
      this.addWatchFile(file);
      return `export default ${readFileSync(file, 'utf8')}`;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), artManifest()],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/engine/**/*.ts', 'src/economy/**/*.ts'],
      exclude: ['src/engine/**/*.test.ts', 'src/economy/**/*.test.ts', 'src/economy/index.ts', 'src/engine/testkit.ts', 'src/engine/types.ts'],
      reporter: ['text-summary'],
      thresholds: { lines: 100, functions: 100, statements: 98, branches: 85 },
    },
  },
});
