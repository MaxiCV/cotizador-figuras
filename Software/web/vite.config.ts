import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Software/.env, el mismo archivo que leen Compose, la base y la API.
const env = loadEnv('development', `${import.meta.dirname}/..`, ['API_', 'FRONTEND_']);

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // La API de Docker, a través de Nginx, o la de `npm run dev:api` si se define su puerto.
    proxy: { '/api': `http://127.0.0.1:${env.API_PORT || env.FRONTEND_PORT || 8080}` },
  },
  // La compilación queda en Software/dist, la ruta que publica Cloudflare Pages.
  build: { outDir: '../dist', emptyOutDir: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
