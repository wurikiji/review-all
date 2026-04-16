import { defineManifest } from '@crxjs/vite-plugin';

const popupPage = 'src/popup/index.html';
const reviewPage = 'src/review/index.html';

export default defineManifest({
  manifest_version: 3,
  name: 'LC FSRS',
  version: '0.1.0',
  action: {
    default_popup: popupPage,
  },
  options_page: reviewPage,
  permissions: ['storage', 'tabs'],
  host_permissions: ['http://*/*', 'https://*/*'],
});
