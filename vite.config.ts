import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  base: './',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2024', chunkSizeWarningLimit: 1500 },
  server: { port: 5199, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5198, strictPort: true, host: '127.0.0.1' },
});
