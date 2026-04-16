import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'LC FSRS',
  version: '0.1.0',
  action: {
    default_popup: 'src/popup/index.html',
  },
  options_page: 'src/review/index.html',
  permissions: ['storage', 'tabs'],
  host_permissions: ['http://*/*', 'https://*/*'],
});
