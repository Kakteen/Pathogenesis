import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/Pathogenesis/' : '/',
  plugins: [preact()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    rollupOptions: { onwarn(warning, warn) { if (warning.code !== 'EVAL') warn(warning); } },
  },
  test: { environment: 'node' },
});
