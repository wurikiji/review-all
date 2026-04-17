import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import adapter from 'sveltekit-adapter-chrome-extension';

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      pages: 'build',
      assets: 'build',
      fallback: null,
      precompress: false,
      manifest: 'manifest.json',
    }),
    appDir: 'app',
    csrf: {
      trustedOrigins: ['chrome-extension://*'],
    },
  },
};
