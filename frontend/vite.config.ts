import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const https = env.LAN_MEDIA_TEST_HTTP !== 'true' && env.VITE_HTTPS_KEY_FILE && env.VITE_HTTPS_CERT_FILE
    ? {
        key: readFileSync(resolve(process.cwd(), env.VITE_HTTPS_KEY_FILE)),
        cert: readFileSync(resolve(process.cwd(), env.VITE_HTTPS_CERT_FILE)),
      }
    : undefined;
  return {
    root: 'frontend',
    envDir: '..',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
    // Backend development settings in .env must not ship React's development runtime.
    define: { 'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : 'development') },
    build: {
      outDir: 'dist',
      emptyOutDir: false,
    },
    server: {
      host: '0.0.0.0',
      port: Number(env.FRONTEND_PORT ?? 5173),
      https,
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${env.PORT ?? 3000}`,
          changeOrigin: true,
          configure: (proxy) => proxy.on('proxyReq', (proxyRequest) => proxyRequest.removeHeader('origin')),
        },
        '/ws': {
          target: `ws://127.0.0.1:${env.PORT ?? 3000}`,
          ws: true,
          configure: (proxy) => proxy.on('proxyReqWs', (proxyRequest) => proxyRequest.removeHeader('origin')),
        },
      },
    },
    preview: { host: '0.0.0.0' },
  };
});
