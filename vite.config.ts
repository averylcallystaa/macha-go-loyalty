import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Automatically resolves base path for GitHub Pages (e.g., '/macha-go-loyalty/')
// Set VITE_BASE_PATH in GitHub Actions or .env if deploying to a custom subpath
export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
