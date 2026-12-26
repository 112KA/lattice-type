import { defineConfig } from 'vite-plus';
import { reactRouter } from '@react-router/dev/vite';

export default defineConfig({
  base: '/lattice-type/',
  plugins: [reactRouter()],
  lint: {
    ignorePatterns: ['build/**', 'dist/**', '.react-router/**', 'node_modules/**'],
  },
  fmt: {
    ignorePatterns: ['build/**', 'dist/**', '.react-router/**', 'node_modules/**'],
    singleQuote: true,
    printWidth: 100,
  },
});
