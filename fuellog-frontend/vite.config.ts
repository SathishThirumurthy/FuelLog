import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    // Serve index.html for all routes — lets main.tsx handle /admin routing
    historyApiFallback: true,
  },
});
