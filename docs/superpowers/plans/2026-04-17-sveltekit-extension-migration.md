# SvelteKit Chrome Extension Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the React-based Chrome extension to a SvelteKit-based Chrome extension on Svelte 5 while preserving the current behavior, storage compatibility, and MV3 packaging.

**Architecture:** Keep the existing domain logic in plain TypeScript modules and replace the React app shell, popup, and review dashboard with Svelte 5/SvelteKit entrypoints. The migration should move packaging, UI runtime, and tests in controlled slices so the extension continues to build as MV3 and behavior remains covered by regression tests throughout the transition.

**Tech Stack:** Svelte 5, SvelteKit, TypeScript, Vite, MV3 Chrome extension packaging, `shadcn-svelte`, Vitest, Testing Library for Svelte, existing plain TypeScript domain modules

---

## File Map

- Modify: `package.json`
  - Remove React-specific runtime/tooling and add Svelte 5, SvelteKit, Svelte testing packages, and the chosen extension-compatible SvelteKit/Vite build dependencies.
- Create: `svelte.config.js`
  - Configure SvelteKit for browser-only extension surfaces.
- Create: `vite.config.ts`
  - Replace React-era Vite wiring with the SvelteKit-compatible extension build setup.
- Modify: `manifest.config.ts`
  - Point manifest popup/options entries at the new SvelteKit-generated popup and review outputs.
- Modify: `src/lib/*.ts`
  - Keep these mostly stable; only touch import paths or test hooks if migration requires it.
- Modify: `src/test/setup.ts`
  - Replace React-specific test setup with Svelte-friendly DOM/testing configuration.
- Create: `src/app.html`
  - Base app shell for SvelteKit.
- Create: `src/routes/popup/+page.svelte`
  - Svelte 5 popup surface replacing `src/popup/App.tsx`.
- Create: `src/routes/review/+page.svelte`
  - Svelte 5 review dashboard replacing `src/review/App.tsx`.
- Create: `src/lib/ui/`
  - Shared Svelte UI helpers/components if popup and review need shared pieces.
- Modify: `src/popup/popup-state.ts`
  - Keep popup business logic intact while adapting any UI-facing types if needed.
- Replace: `src/popup/App.test.tsx`, `src/review/App.test.tsx`, `src/review/history.test.tsx`
  - Rebuild as Svelte-compatible tests.
- Delete later: `src/popup/App.tsx`, `src/popup/main.tsx`, `src/popup/index.html`, `src/review/App.tsx`, `src/review/main.tsx`, `src/review/index.html`
  - Remove only after Svelte equivalents are in place and verified.
- Modify: `src/styles.css`
  - Preserve shared tokens/layout utilities as appropriate and adapt for Svelte/shadcn-svelte composition.

### Task 1: Replace React Tooling With Svelte 5 / SvelteKit Tooling

**Files:**
- Modify: `package.json`
- Create: `svelte.config.js`
- Create: `vite.config.ts`
- Modify: `src/test/setup.ts`

- [ ] **Step 1: Write the failing environment smoke test**

Create `src/lib/smoke.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

describe('test environment', () => {
  it('loads the shared domain test environment', () => {
    expect(typeof window).toBe('object');
    expect(typeof document).toBe('object');
  });
});
```

This test is intentionally simple; the red/green check is about making the Svelte testing environment boot cleanly after the tooling swap.

- [ ] **Step 2: Run the smoke test before changing tooling**

Run: `npm test -- src/lib/smoke.test.ts`

Expected: PASS under the current setup. This confirms the baseline before the dependency/config migration.

- [ ] **Step 3: Replace React dependencies with Svelte 5 / SvelteKit dependencies**

Update `package.json` to remove React-era dependencies and add Svelte 5 tooling. Use Svelte 5 explicitly:

```json
{
  "scripts": {
    "dev": "vite dev",
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "svelte": "^5.0.0"
  },
  "devDependencies": {
    "@sveltejs/kit": "^2.0.0",
    "@sveltejs/vite-plugin-svelte": "^5.0.0",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/svelte": "^5.0.0",
    "@types/chrome": "^0.0.325",
    "jsdom": "^25.0.1",
    "typescript": "^5.8.3",
    "vite": "^6.3.1",
    "vitest": "^3.1.2"
  }
}
```

Notes for implementation:
- Remove `react`, `react-dom`, `@types/react`, `@types/react-dom`, and `@vitejs/plugin-react`.
- Choose the extension-compatible SvelteKit/Vite packaging dependency during implementation if it requires one more package than shown above, but keep Svelte at major version 5.

- [ ] **Step 4: Add minimal SvelteKit config**

Create `svelte.config.js`:

```js
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  kit: {
    csrf: {
      checkOrigin: false,
    },
  },
};
```

Create `vite.config.ts` with Svelte plugin wiring:

```ts
import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
  plugins: [sveltekit()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
  },
});
```

Update `src/test/setup.ts` to remove React-specific assumptions and keep DOM matchers:

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 5: Install dependencies and run the smoke test**

Run: `npm install`

Then run: `npm test -- src/lib/smoke.test.ts`

Expected: PASS with the new Svelte 5 / SvelteKit test environment.

- [ ] **Step 6: Commit the tooling task**

```bash
git add package.json svelte.config.js vite.config.ts src/test/setup.ts src/lib/smoke.test.ts
git commit -m "feat: scaffold sveltekit extension tooling"
```

### Task 2: Migrate Extension Entrypoints And Packaging

**Files:**
- Modify: `manifest.config.ts`
- Create: `src/app.html`
- Create: `src/routes/popup/+page.svelte`
- Create: `src/routes/review/+page.svelte`
- Optionally create: `src/routes/+layout.svelte`
- Optionally modify: `src/styles.css`

- [ ] **Step 1: Write failing route smoke tests**

Create `src/routes/popup/popup-route.test.ts`:

```ts
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import PopupPage from './+page.svelte';

describe('popup route shell', () => {
  it('renders the popup heading', () => {
    render(PopupPage);
    expect(screen.getByText('LC FSRS')).toBeInTheDocument();
  });
});
```

Create `src/routes/review/review-route.test.ts`:

```ts
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ReviewPage from './+page.svelte';

describe('review route shell', () => {
  it('renders the review queue heading', () => {
    render(ReviewPage);
    expect(screen.getByText('Review Queue')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the new route smoke tests**

Run: `npm test -- src/routes/popup/popup-route.test.ts src/routes/review/review-route.test.ts`

Expected: FAIL because the SvelteKit route files do not exist yet.

- [ ] **Step 3: Create the initial SvelteKit route shells**

Create `src/app.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
```

Create `src/routes/popup/+page.svelte`:

```svelte
<main class="shell stack">
  <header class="dashboard-header">
    <div>
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title">LC FSRS</h1>
    </div>
  </header>
</main>
```

Create `src/routes/review/+page.svelte`:

```svelte
<main class="shell stack review-layout">
  <header class="dashboard-header">
    <div>
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title">Review Queue</h1>
    </div>
  </header>
</main>
```

- [ ] **Step 4: Repoint manifest/build integration to the SvelteKit surfaces**

Update `manifest.config.ts` so popup/options page target the SvelteKit-generated entry outputs. If the chosen extension build integration requires generated HTML paths like `popup.html` and `review.html`, make that explicit in the manifest:

```ts
const popupPage = 'popup.html';
const reviewPage = 'review.html';
```

Keep permissions, host permissions, and icons unchanged.

Add any Vite-side HTML entry mapping required by the chosen packaging approach in `vite.config.ts`. For example, if the integration needs explicit multi-entry input:

```ts
build: {
  rollupOptions: {
    input: {
      popup: 'src/routes/popup/+page.svelte',
      review: 'src/routes/review/+page.svelte',
    },
  },
},
```

Adjust this to the actual extension-compatible SvelteKit packaging approach selected during implementation.

- [ ] **Step 5: Run the route smoke tests and a build**

Run: `npm test -- src/routes/popup/popup-route.test.ts src/routes/review/review-route.test.ts`

Expected: PASS

Then run: `npm run build`

Expected: PASS and produce a loadable extension build output with popup and review entries.

- [ ] **Step 6: Commit the entrypoint task**

```bash
git add manifest.config.ts src/app.html src/routes/popup/+page.svelte src/routes/review/+page.svelte src/routes/popup/popup-route.test.ts src/routes/review/review-route.test.ts vite.config.ts
git commit -m "feat: add sveltekit extension entrypoints"
```

### Task 3: Migrate Popup Behavior To Svelte 5

**Files:**
- Modify: `src/popup/popup-state.ts` only if needed for UI-facing imports/types
- Create or modify: `src/routes/popup/+page.svelte`
- Optionally create: `src/lib/ui/popup/`
- Replace: `src/popup/App.test.tsx` with Svelte test coverage

- [ ] **Step 1: Port the popup behavior tests to Svelte**

Create `src/routes/popup/popup-behavior.test.ts` and port the highest-value existing popup coverage:

```ts
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PopupPage from './+page.svelte';

describe('popup route', () => {
  it('shows New state and all four FSRS buttons', async () => {
    installChrome();
    render(PopupPage);

    expect(await screen.findByText('Two Sum - LeetCode')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Again' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeEnabled();
  });

  it('disables all FSRS grade buttons after the first successful review in the popup session', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(PopupPage);

    await screen.findByText('Two Sum - LeetCode');
    await user.click(screen.getByRole('button', { name: 'Good' }));

    await screen.findByText(/^Due (in|now)/);
    expect(screen.getByRole('button', { name: 'Again' })).toBeDisabled();
    expect(store.get(storageKeyFor(ACTIVE_TAB.url))).toMatchObject({ reviewCount: 1 });
  });
});
```

Port the existing popup helper stubs from `src/popup/App.test.tsx` into the new Svelte test file rather than weakening coverage.

- [ ] **Step 2: Run the popup Svelte test file**

Run: `npm test -- src/routes/popup/popup-behavior.test.ts`

Expected: FAIL because the Svelte popup route shell does not implement the current popup behavior yet.

- [ ] **Step 3: Implement popup behavior in Svelte 5**

Rebuild the popup in `src/routes/popup/+page.svelte` using Svelte 5 state and the existing `popup-state.ts`:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import {
    loadActivePageState,
    saveActivePageMetadata,
    submitReview,
    useSamePageCandidate,
    type ActivePageState,
  } from '$lib/../popup/popup-state';

  let pageState: ActivePageState | null = null;
  let loading = true;
  let error: string | null = null;
  let confirmingRemoval = false;
  let reviewLocked = false;
  let noteInput = '';
  let tagsInput = '';

  onMount(async () => {
    await loadState();
  });

  async function loadState() {
    loading = true;
    error = null;

    try {
      pageState = await loadActivePageState();
      confirmingRemoval = false;
      reviewLocked = false;
      noteInput = pageState.note;
      tagsInput = pageState.tags.map((tag) => `#${tag}`).join('');
    } catch (cause) {
      error = getErrorMessage(cause);
      pageState = null;
    } finally {
      loading = false;
    }
  }
</script>
```

Then port the current popup flows directly:
- review submission
- duplicate-submit lock
- metadata save
- same-page suggestion selection
- remove-from-queue confirmation
- review-list navigation

Use `shadcn-svelte` primitives only where they do not obscure the behavioral port.

- [ ] **Step 4: Run the popup Svelte test file and existing logic tests**

Run: `npm test -- src/routes/popup/popup-behavior.test.ts src/lib/fsrs.test.ts src/lib/storage.test.ts`

Expected: PASS

- [ ] **Step 5: Commit the popup migration task**

```bash
git add src/routes/popup/+page.svelte src/routes/popup/popup-behavior.test.ts src/popup/popup-state.ts
git commit -m "feat: migrate popup workflow to svelte"
```

### Task 4: Migrate Review Dashboard Behavior To Svelte 5

**Files:**
- Create or modify: `src/routes/review/+page.svelte`
- Optionally create: `src/lib/ui/review/`
- Replace: `src/review/App.test.tsx`, `src/review/history.test.tsx` with Svelte equivalents

- [ ] **Step 1: Port the review dashboard tests to Svelte**

Create `src/routes/review/review-behavior.test.ts` with the core existing assertions:

```ts
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ReviewPage from './+page.svelte';

describe('review route', () => {
  it('renders tags on queue rows when metadata exists', async () => {
    installChromeStorage({
      [storageKeyFor('https://example.com/problem/1')]: {
        ...createDueCard(),
        tags: ['Array', 'Hash Map'],
      },
    });

    render(ReviewPage);

    const dueSection = await screen.findByTestId('due-card');
    expect(within(dueSection).getByText('Array')).toBeInTheDocument();
    expect(within(dueSection).getByText('Hash Map')).toBeInTheDocument();
  });

  it('remains grading-free', async () => {
    installChromeStorage({
      [storageKeyFor('https://example.com/problem/1')]: createDueCard(),
    });

    render(ReviewPage);

    await screen.findByTestId('due-card');
    expect(screen.queryByRole('button', { name: 'Again' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
  });
});
```

Also port the current history and row-level metadata/remove tests instead of dropping them.

- [ ] **Step 2: Run the review Svelte tests**

Run: `npm test -- src/routes/review/review-behavior.test.ts`

Expected: FAIL because the Svelte review route shell does not implement queue behavior yet.

- [ ] **Step 3: Implement review dashboard behavior in Svelte 5**

Rebuild `src/routes/review/+page.svelte` around the existing storage/time/domain logic:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import { parseTagsInput } from '$lib/metadata';
  import { createCardStore } from '$lib/storage';
  import { formatDueStatus } from '$lib/time';
  import type { ReviewCard } from '$lib/types';

  const cardStore = createCardStore();
  let dueCards: ReviewCard[] = [];
  let upcomingCards: ReviewCard[] = [];
  let historyEntries = [];
  let loading = true;
  let error: string | null = null;

  onMount(async () => {
    await loadQueue();
  });
</script>
```

Port the current review behaviors directly:
- due/upcoming/history derivation
- row-level remove confirmation
- row-level metadata editing
- page-level error state for failed metadata saves
- no dedupe controls
- no FSRS grading controls

- [ ] **Step 4: Run the review Svelte tests and full focused feature suite**

Run: `npm test -- src/routes/review/review-behavior.test.ts src/lib/url.test.ts src/lib/metadata.test.ts src/lib/storage.test.ts src/lib/fsrs.test.ts`

Expected: PASS

- [ ] **Step 5: Commit the review migration task**

```bash
git add src/routes/review/+page.svelte src/routes/review/review-behavior.test.ts
git commit -m "feat: migrate review dashboard to svelte"
```

### Task 5: Remove React Entrypoints And Finalize Migration

**Files:**
- Delete: `src/popup/App.tsx`
- Delete: `src/popup/main.tsx`
- Delete: `src/popup/index.html`
- Delete: `src/review/App.tsx`
- Delete: `src/review/main.tsx`
- Delete: `src/review/index.html`
- Delete or replace: `src/popup/App.test.tsx`, `src/review/App.test.tsx`, `src/review/history.test.tsx`
- Modify: `src/styles.css`
- Modify: `package.json` if any stray React-era packages/scripts remain

- [ ] **Step 1: Write a migration completion checklist test**

Add `src/lib/migration-smoke.test.ts`:

```ts
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('migration cleanup', () => {
  it('no longer depends on React entrypoint files', () => {
    expect(existsSync('src/popup/App.tsx')).toBe(false);
    expect(existsSync('src/review/App.tsx')).toBe(false);
  });
});
```

- [ ] **Step 2: Run the cleanup smoke test**

Run: `npm test -- src/lib/migration-smoke.test.ts`

Expected: FAIL because the React-era files still exist.

- [ ] **Step 3: Remove React entrypoints and stale test files**

Delete the old React runtime files only after Svelte route tests and focused feature tests are already green:

```bash
rm src/popup/App.tsx
rm src/popup/main.tsx
rm src/popup/index.html
rm src/review/App.tsx
rm src/review/main.tsx
rm src/review/index.html
```

Delete or replace the React-specific test files once their Svelte equivalents cover the same behaviors:

```bash
rm src/popup/App.test.tsx
rm src/review/App.test.tsx
rm src/review/history.test.tsx
```

Then remove any remaining React packages from `package.json` if they were not already removed in Task 1.

- [ ] **Step 4: Run the full verification suite and build**

Run: `npm test`

Expected: PASS with the migrated Svelte 5 test suite.

Then run: `npm run build`

Expected: PASS and emit a loadable MV3 extension build.

- [ ] **Step 5: Commit the final migration task**

```bash
git add -A
git commit -m "feat: complete sveltekit extension migration"
```

## Self-Review

- Spec coverage:
  - Chrome extension preserved: Tasks 1, 2, and 5.
  - SvelteKit + Svelte 5 migration: Tasks 1 through 5, with Svelte 5 explicitly pinned in the tech stack and dependency guidance.
  - Behavior preservation for popup/review/storage: Tasks 3 and 4.
  - Existing data compatibility: Tasks 3 and 4 rely on preserved domain modules; Task 2 keeps extension packaging aligned with current storage-backed behavior.
  - Modest redesign latitude with `shadcn-svelte`: Tasks 3 and 4.
- Placeholder scan:
  - No `TBD`, `TODO`, or “write tests for the above” placeholders remain.
  - Each task contains concrete file paths, commands, and code shapes.
- Type consistency:
  - The plan consistently preserves `popup-state.ts` and the current TypeScript domain modules as the behavior source of truth.
  - Popup and review migration tasks both target Svelte 5 route files and Svelte-based tests, not mixed React/Svelte runtime code.
