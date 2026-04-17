import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { sveltekit } from '@sveltejs/kit/vite';
import manifest from './manifest.config';

export default defineConfig({
  plugins: [sveltekit(), crx({ manifest })],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
  },
});
