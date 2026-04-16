# FSRS Extension Icon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a serious, minimal, monochrome extension icon for LC FSRS, export Chrome-ready sizes, and wire the manifest to use them.

**Architecture:** Build a single abstract memory-ring source icon as SVG, export the required PNG sizes from that source, and update the extension manifest to reference the generated assets. Keep the icon system simple: one master mark, four raster outputs, one manifest update, and one build verification pass.

**Tech Stack:** SVG, PNG exports, Manifest V3, Vite build

---

### Task 1: Create The Master Icon And Export Set

**Files:**
- Create: `assets/icon/icon.svg`
- Create: `assets/icon/icon-16.png`
- Create: `assets/icon/icon-32.png`
- Create: `assets/icon/icon-48.png`
- Create: `assets/icon/icon-128.png`
- Test: `assets/icon/icon.svg`

- [ ] **Step 1: Write the failing test**

Create a shell check expectation for the icon files that should exist after implementation:

```text
assets/icon/icon.svg
assets/icon/icon-16.png
assets/icon/icon-32.png
assets/icon/icon-48.png
assets/icon/icon-128.png
```

The task should be considered failing until those files exist and are readable.

- [ ] **Step 2: Run test to verify it fails**

Run: `ls assets/icon`
Expected: FAIL with `No such file or directory` or missing icon files.

- [ ] **Step 3: Write minimal implementation**

Create `assets/icon/icon.svg` as a monochrome, transparent-background, abstract memory-ring mark. Use a filled dark shape with a near-circular outer silhouette, a deliberate break, and one internal echoed cavity. Keep the geometry bold enough for `16x16`.

Use this SVG as the starting master:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <path
    fill="#111111"
    fill-rule="evenodd"
    d="M64 10c-28.719 0-52 23.281-52 52 0 28.719 23.281 52 52 52 20.33 0 38.356-11.667 46.882-29.681 1.486-3.14.146-6.899-2.994-8.385-3.14-1.486-6.899-.145-8.385 2.995C93.038 92.584 79.421 101 64 101c-21.539 0-39-17.461-39-39s17.461-39 39-39c18.938 0 34.723 13.493 38.277 31.391H84c-6.075 0-11 4.925-11 11s4.925 11 11 11h28c3.48 0 6.648-1.383 8.977-3.627l.023-.022c2.399-2.33 3.891-5.59 3.891-9.2V36.5c0-6.075-4.925-11-11-11s-11 4.925-11 11v4.069C95.069 22.034 80.98 10 64 10Zm0 28c-13.255 0-24 10.745-24 24s10.745 24 24 24c9.653 0 18.312-5.714 22.109-14.582 1.368-3.196-.115-6.899-3.311-8.268-3.196-1.369-6.899.114-8.268 3.31C72.727 70.666 68.579 73 64 73c-6.075 0-11-4.925-11-11s4.925-11 11-11c4.737 0 8.994 3.001 10.601 7.479 1.174 3.273 4.78 4.973 8.053 3.799 3.273-1.174 4.973-4.78 3.799-8.053C82.998 44.595 73.82 38 64 38Z"
    clip-rule="evenodd"
  />
</svg>
```

Export PNGs from the SVG at the required sizes. If a project-local rasterizer is available, use it. Otherwise use a reliable local tool already present in the environment. Preserve transparent background and dark mark.

- [ ] **Step 4: Run test to verify it passes**

Run: `file assets/icon/icon.svg assets/icon/icon-16.png assets/icon/icon-32.png assets/icon/icon-48.png assets/icon/icon-128.png`
Expected: PASS showing one SVG document and four PNG image files.

- [ ] **Step 5: Commit**

```bash
git add assets/icon/icon.svg assets/icon/icon-16.png assets/icon/icon-32.png assets/icon/icon-48.png assets/icon/icon-128.png
git commit -m "feat: add extension icon assets"
```

### Task 2: Wire The Manifest To Use The Icon Set

**Files:**
- Modify: `manifest.config.ts`
- Test: `manifest.config.ts`

- [ ] **Step 1: Write the failing test**

Add this expectation for the manifest icon wiring:

```ts
icons: {
  16: 'assets/icon/icon-16.png',
  32: 'assets/icon/icon-32.png',
  48: 'assets/icon/icon-48.png',
  128: 'assets/icon/icon-128.png',
}
```

The task should be considered failing until the manifest exports those icon paths and uses them for the action icon as well.

- [ ] **Step 2: Run test to verify it fails**

Run: `rg -n "assets/icon/icon-" manifest.config.ts`
Expected: FAIL with no matches.

- [ ] **Step 3: Write minimal implementation**

Update `manifest.config.ts` to define icon path constants and wire them into both top-level `icons` and `action.default_icon`:

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `rg -n "assets/icon/icon-" manifest.config.ts`
Expected: PASS with matches for 16, 32, 48, and 128 icon paths.

- [ ] **Step 5: Commit**

```bash
git add manifest.config.ts
git commit -m "feat: wire extension manifest icons"
```

### Task 3: Verify The Icon In The Built Extension

**Files:**
- Modify: `README.md`
- Test: `README.md`

- [ ] **Step 1: Write the failing test**

Add an icon note to the development documentation expectation:

```md
## Assets

- Extension icon source: `assets/icon/icon.svg`
- Extension icon exports: `assets/icon/icon-16.png`, `assets/icon/icon-32.png`, `assets/icon/icon-48.png`, `assets/icon/icon-128.png`
```

The task should be considered failing until README includes the icon asset paths and the project build succeeds with the new manifest icon references.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run build`
Expected: FAIL if the manifest cannot resolve the new icon assets, or README lacks the asset note.

- [ ] **Step 3: Write minimal implementation**

Update `README.md` to document the icon source and exports:

```md
# LC FSRS

Chrome extension for reviewing coding-test problem pages with FSRS v6 scheduling.

## Development

- Install dependencies: `npm install`
- Run tests: `npm test`
- Build the extension: `npm run build`

## Assets

- Extension icon source: `assets/icon/icon.svg`
- Extension icon exports: `assets/icon/icon-16.png`, `assets/icon/icon-32.png`, `assets/icon/icon-48.png`, `assets/icon/icon-128.png`
```

Make only the minimum fixes required so the build succeeds with the icon assets wired into the manifest.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run build`
Expected: PASS with the production build completing successfully and the icon assets included in the build output.

- [ ] **Step 5: Commit**

```bash
git add README.md manifest.config.ts assets/icon/icon.svg assets/icon/icon-16.png assets/icon/icon-32.png assets/icon/icon-48.png assets/icon/icon-128.png
git commit -m "chore: verify extension icon integration"
```
