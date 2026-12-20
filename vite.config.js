import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base ensures GitHub Pages works cleanly under any repository name.
export default defineConfig({
  base: './',
  plugins: [react()],
});
