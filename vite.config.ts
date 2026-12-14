import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En dev, le serveur Node tourne sur :3001 et Vite proxifie /ws et /api vers lui.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/ws': { target: 'ws://localhost:3001', ws: true },
      '/api': { target: 'http://localhost:3001' },
    },
  },
});
