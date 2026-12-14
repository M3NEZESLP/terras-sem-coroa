import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// O jogo é publicado em https://m3nezeslp.github.io/terras-sem-coroa/
export default defineConfig({
  base: './',
  define: {
    __GAME_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    target: 'es2022',
    rolldownOptions: { input: ['index.html', 'e2.html'] },
    chunkSizeWarningLimit: 2000,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
