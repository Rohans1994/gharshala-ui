import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

/**
 * The UI holds NO secrets. Only `VITE_*` variables are exposed to the bundle, and the
 * only one that matters is `VITE_API_BASE_URL` (where gharshala-backend lives).
 *
 * In development, requests to `/api` are proxied to the backend (`VITE_DEV_API_PROXY_TARGET`,
 * default http://localhost:4000) so the browser talks to a single origin.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = env.VITE_DEV_API_PROXY_TARGET || 'http://localhost:4000';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
      // HMR can be disabled (e.g. inside AI Studio) via DISABLE_HMR=true.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
