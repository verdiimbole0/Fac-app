import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const root = import.meta.dirname;
export default defineConfig({
  root,
  base: './',
  plugins: [react()],
  // Configuration PostCSS explicite (vide) : n'hérite jamais d'une configuration située dans un dossier parent.
  css: { postcss: { plugins: [] } },
  resolve: {
    alias: {
      '@veriflow/core-browser': path.resolve(root, '../../packages/core/src/browser.ts'),
    },
  },
  build: { outDir: path.resolve(root, 'dist'), emptyOutDir: true, sourcemap: false, target: 'es2022', chunkSizeWarningLimit: 2000 },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8443' } },
});
