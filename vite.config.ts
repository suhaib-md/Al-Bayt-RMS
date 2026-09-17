import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
 const env = loadEnv(mode, process.cwd(), 'RMS_');
 const target = `http://127.0.0.1:${process.env.RMS_PORT ?? env.RMS_PORT ?? '4310'}`;
 return {
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist/client' },
  server: {
    port: 5173, strictPort: true,
    proxy: {
      '/api': target,
      '/socket.io': { target, ws: true },
    },
  },
 };
});
