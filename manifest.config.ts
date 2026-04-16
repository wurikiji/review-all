import { defineManifest } from '@crxjs/vite-plugin';

const popupPage = 'src/popup/index.html';
const reviewPage = 'src/review/index.html';
const extensionIcons = {
  16: 'assets/icon/icon-16.png',
  32: 'assets/icon/icon-32.png',
  48: 'assets/icon/icon-48.png',
  128: 'assets/icon/icon-128.png',
} as const;

export default defineManifest({
  manifest_version: 3,
  name: 'LC FSRS',
  version: '0.1.0',
  action: {
    default_popup: popupPage,
    default_icon: extensionIcons,
  },
  options_page: reviewPage,
  permissions: ['storage', 'tabs'],
  host_permissions: ['http://*/*', 'https://*/*'],
  icons: extensionIcons,
});
