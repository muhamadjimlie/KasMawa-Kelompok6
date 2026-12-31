import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** SPA dibangun ke dist/web dan dilayani oleh Express pada port yang sama dengan API. */
export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist/web', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
