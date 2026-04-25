import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Bhai, yahan humne default target badal kar Railway kar diya hai
const proxyTarget = process.env.VITE_PROXY_TARGET || 'https://sehat-nxt-backend-7vqsn.ondigitalocean.app';

// https://vite.dev/config/
export default defineConfig({
  /** Always load `.env` from this app folder (doctorwebapp), not the cwd. */
  envDir: __dirname,
  plugins: [react()],
  build: {
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('react-router-dom')) return 'router';
          if (id.includes('react-dom') || id.includes('/react/')) return 'react-vendor';
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    /** Listen on all interfaces so 127.0.0.1, localhost, and embedded browsers resolve reliably. */
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/user/profile': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/api/v1': {
        target: proxyTarget,
        changeOrigin: true,
        // Avoid premature proxy socket close (ECONNRESET) when the API is slow or restarting
        timeout: 180_000,
        proxyTimeout: 180_000,
      },
      '/api/clinics': {
        target: proxyTarget,
        changeOrigin: true,
      },
    },
  },
});