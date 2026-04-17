import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { sveltekit } from '@sveltejs/kit/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import manifest from './manifest.config';

export default defineConfig(({ mode }) => {
  const isVitest =
    mode === 'test' || process.argv.some((arg) => arg.includes('vitest'));

  return {
    plugins: isVitest
      ? [...svelte(), svelteTesting()]
      : [sveltekit(), crx({ manifest })],
    resolve: isVitest
      ? {
          conditions: ['browser'],
        }
      : undefined,
    ssr: isVitest
      ? {
          noExternal: ['@testing-library/svelte', '@testing-library/svelte-core'],
        }
      : undefined,
    test: {
      environment: 'jsdom',
      setupFiles: ['src/test/setup.ts'],
    },
  };
});
