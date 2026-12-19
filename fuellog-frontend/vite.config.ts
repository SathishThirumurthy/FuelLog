import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite's dev server already falls back to index.html for unknown paths
// (so /admin works locally). In production, vercel.json does the same.
export default defineConfig({
  plugins: [react()],
  base: '/',
});
