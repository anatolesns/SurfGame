import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  base: './',
  resolve: {
    alias: { '@src': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  server: { port: 5199, strictPort: true },
  build: {
    target: 'es2022',
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 1500,
    license: { fileName: 'licences.md' },
  },
  // Some tests ride whole waves.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 20000 },
}));
