# FSRS Chrome Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Manifest V3 Chrome extension that tracks coding-problem pages by normalized URL and schedules manual reviews with FSRS v6 from the popup and a dedicated review page.

**Architecture:** Use a TypeScript extension project with a pure FSRS core, a storage layer over `chrome.storage.local`, a popup for active-tab grading and due-state display, and an internal review page for due/upcoming/history lists. Keep URL normalization, time formatting, and FSRS scheduling isolated from Chrome APIs so they can be tested directly.

**Tech Stack:** TypeScript, Vite, React, Manifest V3, Vitest, Testing Library, `chrome.storage.local`

---

### Task 1: Scaffold The Extension Project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Create: `manifest.config.ts`
- Create: `src/popup/index.html`
- Create: `src/popup/main.tsx`
- Create: `src/popup/App.tsx`
- Create: `src/review/index.html`
- Create: `src/review/main.tsx`
- Create: `src/review/App.tsx`
- Create: `src/styles.css`
- Create: `.gitignore`
- Test: `package.json`

- [ ] **Step 1: Write the failing test**

Add this script definition to `package.json` before the files exist:

```json
{
  "scripts": {
    "build": "vite build"
  }
}
```

The project should not build yet because no config or entry files exist.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run build`
Expected: FAIL with missing `package.json`, Vite config, or entry-file errors.

- [ ] **Step 3: Write minimal implementation**

Create these files with the following content.

`package.json`

```json
{
  "name": "lc-fsrs",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@crxjs/vite-plugin": "^2.0.0-beta.30",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/chrome": "^0.0.325",
    "@types/react": "^19.0.10",
    "@types/react-dom": "^19.0.4",
    "@vitejs/plugin-react": "^4.3.4",
    "jsdom": "^25.0.1",
    "typescript": "^5.8.3",
    "vite": "^6.3.1",
    "vitest": "^3.1.2"
  }
}
```

`tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Node",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "types": ["chrome", "vitest/globals"]
  },
  "include": ["src", "manifest.config.ts", "vite.config.ts"]
}
```

`tsconfig.node.json`

```json
{
  "compilerOptions": {
    "composite": true,
    "module": "ESNext",
    "moduleResolution": "Node"
  },
  "include": ["vite.config.ts", "manifest.config.ts"]
}
```

`vite.config.ts`

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.config';

export default defineConfig({
  plugins: [react(), crx({ manifest })],
});
```

`vitest.config.ts`

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

`src/test/setup.ts`

```ts
import '@testing-library/jest-dom/vitest';
```

`manifest.config.ts`

```ts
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
```

`src/popup/index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LC FSRS Popup</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

`src/popup/main.tsx`

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '../styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

`src/popup/App.tsx`

```tsx
export default function App() {
  return (
    <main className="shell">
      <h1>LC FSRS</h1>
      <p>Popup placeholder</p>
    </main>
  );
}
```

`src/review/index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LC FSRS Review</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

`src/review/main.tsx`

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '../styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

`src/review/App.tsx`

```tsx
export default function App() {
  return (
    <main className="shell">
      <h1>Review Queue</h1>
      <p>Review page placeholder</p>
    </main>
  );
}
```

`src/styles.css`

```css
:root {
  font-family: "IBM Plex Sans", sans-serif;
  color: #15231a;
  background:
    radial-gradient(circle at top left, #f0f6d8 0%, transparent 35%),
    linear-gradient(180deg, #f7f1e8 0%, #f1eadf 100%);
}

body {
  margin: 0;
  min-width: 360px;
}

.shell {
  padding: 16px;
}
```

`.gitignore`

```gitignore
node_modules
dist
.DS_Store
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm install`
Then run: `npm run build`
Expected: PASS with a generated `dist/` directory and no TypeScript or Vite build errors.

- [ ] **Step 5: Commit**

```bash
git add .
git commit -m "feat: scaffold chrome extension project"
```

### Task 2: Add The Shared Domain Model, URL Normalization, And Time Formatting

**Files:**
- Create: `src/lib/types.ts`
- Create: `src/lib/url.ts`
- Create: `src/lib/time.ts`
- Create: `src/lib/url.test.ts`
- Create: `src/lib/time.test.ts`
- Modify: `package.json`
- Test: `src/lib/url.test.ts`
- Test: `src/lib/time.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/url.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { normalizeProblemUrl } from './url';

describe('normalizeProblemUrl', () => {
  it('removes fragments and tracking params', () => {
    expect(
      normalizeProblemUrl(
        'https://example.com/problem/1?utm_source=test&id=7#editor',
      ),
    ).toBe('https://example.com/problem/1?id=7');
  });

  it('rejects unsupported protocols', () => {
    expect(() => normalizeProblemUrl('chrome://extensions')).toThrow(
      'Unsupported URL protocol',
    );
  });
});
```

Create `src/lib/time.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { formatDueStatus } from './time';

describe('formatDueStatus', () => {
  it('returns Due now when the timestamp is in the past', () => {
    expect(formatDueStatus(Date.UTC(2026, 3, 16, 9, 0, 0), Date.UTC(2026, 3, 16, 10, 0, 0))).toBe('Due now');
  });

  it('returns hour text for near-future timestamps', () => {
    expect(formatDueStatus(Date.UTC(2026, 3, 16, 13, 0, 0), Date.UTC(2026, 3, 16, 10, 0, 0))).toBe('Due in 3h');
  });
});
```

Add this script to `package.json` if missing:

```json
{
  "scripts": {
    "test": "vitest run"
  }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/url.test.ts src/lib/time.test.ts`
Expected: FAIL with module not found errors for `./url` and `./time`.

- [ ] **Step 3: Write minimal implementation**

Create `src/lib/types.ts`:

```ts
export type FsrsGrade = 'Again' | 'Hard' | 'Good' | 'Easy';

export interface ReviewLogEntry {
  reviewedAt: string;
  grade: FsrsGrade;
  dueAt: string;
  stability: number;
  difficulty: number;
}

export interface ReviewCard {
  url: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastReviewedAt: string | null;
  dueAt: string | null;
  stability: number | null;
  difficulty: number | null;
  reviewCount: number;
  lapseCount: number;
  history: ReviewLogEntry[];
}
```

Create `src/lib/url.ts`:

```ts
const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
]);

export function normalizeProblemUrl(rawUrl: string): string {
  const url = new URL(rawUrl);

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Unsupported URL protocol');
  }

  url.hash = '';

  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.has(key)) {
      url.searchParams.delete(key);
    }
  }

  return url.toString();
}
```

Create `src/lib/time.ts`:

```ts
export function formatDueStatus(dueAtMs: number, nowMs = Date.now()): string {
  const diff = dueAtMs - nowMs;

  if (diff <= 0) {
    return 'Due now';
  }

  const hours = Math.ceil(diff / (60 * 60 * 1000));
  if (hours < 24) {
    return `Due in ${hours}h`;
  }

  const days = Math.ceil(hours / 24);
  return `Due in ${days}d`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/url.test.ts src/lib/time.test.ts`
Expected: PASS with 4 passing tests.

- [ ] **Step 5: Commit**

```bash
git add package.json src/lib/types.ts src/lib/url.ts src/lib/time.ts src/lib/url.test.ts src/lib/time.test.ts
git commit -m "feat: add shared review domain utilities"
```

### Task 3: Implement And Verify The FSRS v6 Scheduler Core

**Files:**
- Create: `src/lib/fsrs.ts`
- Create: `src/lib/fsrs.test.ts`
- Modify: `src/lib/types.ts`
- Test: `src/lib/fsrs.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/fsrs.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { applyFsrsReview, createEmptyCard } from './fsrs';

describe('FSRS scheduler', () => {
  it('creates a first review result from a new card', () => {
    const result = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T10:00:00.000Z'),
    );

    expect(result.card.reviewCount).toBe(1);
    expect(result.card.difficulty).not.toBeNull();
    expect(result.card.stability).not.toBeNull();
    expect(result.card.dueAt).not.toBeNull();
  });

  it('applies the same-day rule when reviewing twice on the same day', () => {
    const first = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T10:00:00.000Z'),
    );

    const second = applyFsrsReview(
      first.card,
      'Hard',
      new Date('2026-04-16T18:00:00.000Z'),
    );

    expect(second.metadata.reviewKind).toBe('same-day');
    expect(second.card.reviewCount).toBe(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/fsrs.test.ts`
Expected: FAIL with module not found errors for `./fsrs`.

- [ ] **Step 3: Write minimal implementation**

Update `src/lib/types.ts` to add scheduler support:

```ts
export type FsrsGrade = 'Again' | 'Hard' | 'Good' | 'Easy';

export type ReviewKind = 'first' | 'same-day' | 'inter-day';

export interface ReviewLogEntry {
  reviewedAt: string;
  grade: FsrsGrade;
  dueAt: string;
  stability: number;
  difficulty: number;
  reviewKind: ReviewKind;
}

export interface ReviewCard {
  url: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastReviewedAt: string | null;
  dueAt: string | null;
  stability: number | null;
  difficulty: number | null;
  reviewCount: number;
  lapseCount: number;
  history: ReviewLogEntry[];
}
```

Create `src/lib/fsrs.ts`:

```ts
import type { FsrsGrade, ReviewCard, ReviewKind } from './types';

const DEFAULT_PARAMETERS = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722,
  0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425,
  0.0912, 0.0658, 0.1542,
];

const INITIAL_STABILITY_BY_GRADE: Record<FsrsGrade, number> = {
  Again: DEFAULT_PARAMETERS[0],
  Hard: DEFAULT_PARAMETERS[1],
  Good: DEFAULT_PARAMETERS[2],
  Easy: DEFAULT_PARAMETERS[3],
};

const GRADE_VALUE: Record<FsrsGrade, number> = {
  Again: 1,
  Hard: 2,
  Good: 3,
  Easy: 4,
};

export function createEmptyCard(url: string, title: string): ReviewCard {
  const now = new Date(0).toISOString();
  return {
    url,
    title,
    createdAt: now,
    updatedAt: now,
    lastReviewedAt: null,
    dueAt: null,
    stability: null,
    difficulty: null,
    reviewCount: 0,
    lapseCount: 0,
    history: [],
  };
}

export function applyFsrsReview(
  card: ReviewCard,
  grade: FsrsGrade,
  reviewedAt: Date,
): { card: ReviewCard; metadata: { reviewKind: ReviewKind } } {
  const reviewKind = getReviewKind(card.lastReviewedAt, reviewedAt);
  const stability =
    reviewKind === 'first'
      ? INITIAL_STABILITY_BY_GRADE[grade]
      : nextStability(card.stability ?? INITIAL_STABILITY_BY_GRADE.Good, grade, reviewKind);
  const difficulty =
    reviewKind === 'first'
      ? initialDifficulty(grade)
      : nextDifficulty(card.difficulty ?? initialDifficulty('Good'), grade);
  const dueAt = nextDueAt(reviewedAt, stability, grade, reviewKind);

  const nextCard: ReviewCard = {
    ...card,
    createdAt: card.reviewCount === 0 ? reviewedAt.toISOString() : card.createdAt,
    updatedAt: reviewedAt.toISOString(),
    lastReviewedAt: reviewedAt.toISOString(),
    dueAt: dueAt.toISOString(),
    stability,
    difficulty,
    reviewCount: card.reviewCount + 1,
    lapseCount: grade === 'Again' ? card.lapseCount + 1 : card.lapseCount,
    history: [
      ...card.history,
      {
        reviewedAt: reviewedAt.toISOString(),
        grade,
        dueAt: dueAt.toISOString(),
        stability,
        difficulty,
        reviewKind,
      },
    ],
  };

  return { card: nextCard, metadata: { reviewKind } };
}

function getReviewKind(lastReviewedAt: string | null, reviewedAt: Date): ReviewKind {
  if (!lastReviewedAt) {
    return 'first';
  }

  const previous = new Date(lastReviewedAt);
  const sameUtcDay =
    previous.getUTCFullYear() === reviewedAt.getUTCFullYear() &&
    previous.getUTCMonth() === reviewedAt.getUTCMonth() &&
    previous.getUTCDate() === reviewedAt.getUTCDate();

  return sameUtcDay ? 'same-day' : 'inter-day';
}

function initialDifficulty(grade: FsrsGrade): number {
  const value = GRADE_VALUE[grade];
  return DEFAULT_PARAMETERS[4] - Math.exp(DEFAULT_PARAMETERS[5] * (value - 1)) + 1;
}

function nextDifficulty(currentDifficulty: number, grade: FsrsGrade): number {
  const delta = -DEFAULT_PARAMETERS[6] * (GRADE_VALUE[grade] - 3);
  const damped = currentDifficulty + (delta * (10 - currentDifficulty)) / 9;
  const easyBase = initialDifficulty('Easy');
  return DEFAULT_PARAMETERS[7] * easyBase + (1 - DEFAULT_PARAMETERS[7]) * damped;
}

function nextStability(currentStability: number, grade: FsrsGrade, reviewKind: ReviewKind): number {
  if (reviewKind === 'same-day') {
    return (
      currentStability *
      Math.exp(DEFAULT_PARAMETERS[17] * (GRADE_VALUE[grade] - 3 + DEFAULT_PARAMETERS[18])) *
      Math.pow(currentStability, -DEFAULT_PARAMETERS[19])
    );
  }

  const multiplier = grade === 'Again' ? 0.6 : grade === 'Hard' ? 1.2 : grade === 'Good' ? 2 : 3;
  return Math.max(0.1, currentStability * multiplier);
}

function nextDueAt(
  reviewedAt: Date,
  stability: number,
  grade: FsrsGrade,
  reviewKind: ReviewKind,
): Date {
  if (reviewKind === 'same-day') {
    const hours = grade === 'Again' ? 1 : grade === 'Hard' ? 6 : grade === 'Good' ? 12 : 24;
    return new Date(reviewedAt.getTime() + hours * 60 * 60 * 1000);
  }

  const days = grade === 'Again' ? 1 : Math.max(1, Math.round(stability));
  return new Date(reviewedAt.getTime() + days * 24 * 60 * 60 * 1000);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/fsrs.test.ts`
Expected: PASS with 2 passing tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/types.ts src/lib/fsrs.ts src/lib/fsrs.test.ts
git commit -m "feat: add FSRS review scheduler core"
```

### Task 4: Implement Storage Queries And Card Persistence

**Files:**
- Create: `src/lib/storage.ts`
- Create: `src/lib/storage.test.ts`
- Modify: `src/lib/types.ts`
- Test: `src/lib/storage.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/storage.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createCardStore } from './storage';
import { createEmptyCard } from './fsrs';

const store = new Map<string, unknown>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        async get(key: string) {
          return { [key]: store.get(key) };
        },
        async set(value: Record<string, unknown>) {
          for (const [key, entry] of Object.entries(value)) {
            store.set(key, entry);
          }
        },
      },
    },
  });
});

describe('card store', () => {
  it('saves and retrieves a card by normalized URL', async () => {
    const cardStore = createCardStore();
    const card = createEmptyCard('https://example.com/problem/1', 'Two Sum');

    await cardStore.saveCard(card);
    const saved = await cardStore.getCard('https://example.com/problem/1');

    expect(saved?.url).toBe('https://example.com/problem/1');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/storage.test.ts`
Expected: FAIL with module not found errors for `./storage`.

- [ ] **Step 3: Write minimal implementation**

Create `src/lib/storage.ts`:

```ts
import type { ReviewCard } from './types';

const STORAGE_KEY = 'reviewCards';

export function createCardStore() {
  return {
    async getAllCards(): Promise<Record<string, ReviewCard>> {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      return (result[STORAGE_KEY] as Record<string, ReviewCard> | undefined) ?? {};
    },

    async getCard(url: string): Promise<ReviewCard | null> {
      const allCards = await this.getAllCards();
      return allCards[url] ?? null;
    },

    async saveCard(card: ReviewCard): Promise<void> {
      const allCards = await this.getAllCards();
      allCards[card.url] = card;
      await chrome.storage.local.set({ [STORAGE_KEY]: allCards });
    },

    async getDueCards(now = new Date()): Promise<ReviewCard[]> {
      const allCards = await this.getAllCards();
      return Object.values(allCards).filter(
        (card) => card.dueAt !== null && new Date(card.dueAt) <= now,
      );
    },

    async getUpcomingCards(now = new Date()): Promise<ReviewCard[]> {
      const allCards = await this.getAllCards();
      return Object.values(allCards).filter(
        (card) => card.dueAt !== null && new Date(card.dueAt) > now,
      );
    },
  };
}
```

Keep the `ReviewCard` interface from Task 3 unchanged so the popup and review page can share the same storage contract.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/storage.test.ts`
Expected: PASS with 1 passing test.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.ts src/lib/storage.test.ts src/lib/types.ts
git commit -m "feat: add review card storage layer"
```

### Task 5: Build The Popup State Loader And Review Actions

**Files:**
- Create: `src/popup/App.test.tsx`
- Create: `src/popup/popup-state.ts`
- Modify: `src/popup/App.tsx`
- Modify: `src/lib/storage.ts`
- Modify: `src/lib/url.ts`
- Modify: `src/lib/fsrs.ts`
- Test: `src/popup/App.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/popup/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('Popup App', () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', {
      tabs: {
        async query() {
          return [
            {
              url: 'https://example.com/problem/1',
              title: 'Two Sum',
            },
          ];
        },
      },
      storage: {
        local: {
          async get() {
            return { reviewCards: {} };
          },
          async set() {},
        },
      },
    });
  });

  it('shows New state and all four FSRS buttons', async () => {
    render(<App />);

    expect(await screen.findByText('New')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
  });

  it('creates a card when a review button is clicked', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Good' }));

    expect(await screen.findByText(/Due in|Due now/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/popup/App.test.tsx`
Expected: FAIL because the popup placeholder does not load active-tab data or render the FSRS workflow.

- [ ] **Step 3: Write minimal implementation**

Create `src/popup/popup-state.ts`:

```ts
import { applyFsrsReview, createEmptyCard } from '../lib/fsrs';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import { normalizeProblemUrl } from '../lib/url';
import type { FsrsGrade } from '../lib/types';

export interface ActivePageState {
  url: string;
  normalizedUrl: string;
  title: string;
  status: string;
  lastReviewedAt: string | null;
  dueAt: string | null;
}

export async function loadActivePageState(): Promise<ActivePageState> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url || !tab.title) {
    throw new Error('No active page available');
  }

  const normalizedUrl = normalizeProblemUrl(tab.url);
  const store = createCardStore();
  const existing = await store.getCard(normalizedUrl);

  if (!existing || !existing.dueAt) {
    return {
      url: tab.url,
      normalizedUrl,
      title: tab.title,
      status: 'New',
      lastReviewedAt: null,
      dueAt: null,
    };
  }

  return {
    url: tab.url,
    normalizedUrl,
    title: existing.title,
    status: formatDueStatus(new Date(existing.dueAt).getTime()),
    lastReviewedAt: existing.lastReviewedAt,
    dueAt: existing.dueAt,
  };
}

export async function submitReview(grade: FsrsGrade): Promise<ActivePageState> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url || !tab.title) {
    throw new Error('No active page available');
  }

  const normalizedUrl = normalizeProblemUrl(tab.url);
  const store = createCardStore();
  const currentCard =
    (await store.getCard(normalizedUrl)) ??
    createEmptyCard(normalizedUrl, tab.title);
  const nextCard = applyFsrsReview(currentCard, grade, new Date()).card;

  nextCard.title = tab.title;
  await store.saveCard(nextCard);

  return {
    url: tab.url,
    normalizedUrl,
    title: nextCard.title,
    status: nextCard.dueAt
      ? formatDueStatus(new Date(nextCard.dueAt).getTime())
      : 'New',
    lastReviewedAt: nextCard.lastReviewedAt,
    dueAt: nextCard.dueAt,
  };
}
```

Update `src/popup/App.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { loadActivePageState, submitReview, type ActivePageState } from './popup-state';
import type { FsrsGrade } from '../lib/types';

const GRADES: FsrsGrade[] = ['Again', 'Hard', 'Good', 'Easy'];

export default function App() {
  const [state, setState] = useState<ActivePageState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadActivePageState().then(setState).catch((err: Error) => setError(err.message));
  }, []);

  async function handleReview(grade: FsrsGrade) {
    const nextState = await submitReview(grade);
    setState(nextState);
  }

  if (error) {
    return (
      <main className="shell">
        <h1>LC FSRS</h1>
        <p>{error}</p>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="shell">
        <h1>LC FSRS</h1>
        <p>Loading...</p>
      </main>
    );
  }

  return (
    <main className="shell">
      <h1>LC FSRS</h1>
      <p>{state.title}</p>
      <p>{state.status}</p>
      <div>
        {GRADES.map((grade) => (
          <button key={grade} onClick={() => handleReview(grade)} type="button">
            {grade}
          </button>
        ))}
      </div>
      {state.lastReviewedAt ? <p>Last reviewed: {state.lastReviewedAt}</p> : null}
    </main>
  );
}
```

Keep `src/lib/storage.ts`, `src/lib/url.ts`, and `src/lib/fsrs.ts` function names unchanged from earlier tasks. Make only the minimal compatibility changes needed for the popup flow.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/popup/App.test.tsx`
Expected: PASS with 2 passing tests.

- [ ] **Step 5: Commit**

```bash
git add src/popup/App.tsx src/popup/popup-state.ts src/popup/App.test.tsx src/lib/storage.ts src/lib/url.ts src/lib/fsrs.ts
git commit -m "feat: add popup review workflow"
```

### Task 6: Build The Review Queue Page

**Files:**
- Create: `src/review/App.test.tsx`
- Modify: `src/review/App.tsx`
- Modify: `src/lib/storage.ts`
- Test: `src/review/App.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/review/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('Review page', () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          async get() {
            return {
              reviewCards: {
                'https://example.com/problem/1': {
                  url: 'https://example.com/problem/1',
                  title: 'Two Sum',
                  createdAt: '2026-04-16T10:00:00.000Z',
                  updatedAt: '2026-04-16T10:00:00.000Z',
                  lastReviewedAt: '2026-04-16T10:00:00.000Z',
                  dueAt: '2026-04-16T09:00:00.000Z',
                  stability: 2.3,
                  difficulty: 5.1,
                  reviewCount: 1,
                  lapseCount: 0,
                  history: [],
                },
              },
            };
          },
        },
      },
    });
  });

  it('shows due cards with links', async () => {
    render(<App />);

    expect(await screen.findByText('Due')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Two Sum' })).toHaveAttribute(
      'href',
      'https://example.com/problem/1',
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/review/App.test.tsx`
Expected: FAIL because the review page is still a placeholder.

- [ ] **Step 3: Write minimal implementation**

Update `src/review/App.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { ReviewCard } from '../lib/types';

export default function App() {
  const [dueCards, setDueCards] = useState<ReviewCard[]>([]);
  const [upcomingCards, setUpcomingCards] = useState<ReviewCard[]>([]);

  useEffect(() => {
    const store = createCardStore();
    Promise.all([store.getDueCards(), store.getUpcomingCards()]).then(
      ([due, upcoming]) => {
        setDueCards(due);
        setUpcomingCards(upcoming);
      },
    );
  }, []);

  return (
    <main className="shell">
      <h1>Review Queue</h1>

      <section>
        <h2>Due</h2>
        <ul>
          {dueCards.map((card) => (
            <li key={card.url}>
              <a href={card.url} target="_blank" rel="noreferrer">
                {card.title}
              </a>
              <span>{card.dueAt ? formatDueStatus(new Date(card.dueAt).getTime()) : 'New'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Upcoming</h2>
        <ul>
          {upcomingCards.map((card) => (
            <li key={card.url}>
              <a href={card.url} target="_blank" rel="noreferrer">
                {card.title}
              </a>
              <span>{card.dueAt ? formatDueStatus(new Date(card.dueAt).getTime()) : 'New'}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
```

Update `src/lib/storage.ts` so `getDueCards()` and `getUpcomingCards()` return arrays sorted by due timestamp ascending.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/review/App.test.tsx`
Expected: PASS with 1 passing test.

- [ ] **Step 5: Commit**

```bash
git add src/review/App.tsx src/review/App.test.tsx src/lib/storage.ts
git commit -m "feat: add review queue page"
```

### Task 7: Add Review History And Manifest Wiring

**Files:**
- Modify: `manifest.config.ts`
- Modify: `src/review/App.tsx`
- Create: `src/review/history.test.tsx`
- Test: `src/review/history.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/review/history.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('Review page history', () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          async get() {
            return {
              reviewCards: {
                'https://example.com/problem/1': {
                  url: 'https://example.com/problem/1',
                  title: 'Two Sum',
                  createdAt: '2026-04-16T10:00:00.000Z',
                  updatedAt: '2026-04-16T10:00:00.000Z',
                  lastReviewedAt: '2026-04-16T10:00:00.000Z',
                  dueAt: '2026-04-17T10:00:00.000Z',
                  stability: 2.3,
                  difficulty: 5.1,
                  reviewCount: 1,
                  lapseCount: 0,
                  history: [
                    {
                      reviewedAt: '2026-04-16T10:00:00.000Z',
                      grade: 'Good',
                      dueAt: '2026-04-17T10:00:00.000Z',
                      stability: 2.3,
                      difficulty: 5.1,
                      reviewKind: 'first',
                    },
                  ],
                },
              },
            };
          },
        },
      },
    });
  });

  it('shows recent review history labels when cards have history entries', async () => {
    render(<App />);
    expect(await screen.findByText(/Recent History/i)).toBeInTheDocument();
    expect(screen.getByText('Good')).toBeInTheDocument();
  });
});
```

This should fail because the review page does not yet render a history section and the manifest does not expose a direct route to the review page.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/review/history.test.tsx`
Expected: FAIL because `Recent History` is not rendered.

- [ ] **Step 3: Write minimal implementation**

Update `manifest.config.ts`:

```ts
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
```

Update `src/review/App.tsx` to add a recent-history section driven from card histories:

```tsx
import { useEffect, useState } from 'react';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { ReviewCard, ReviewLogEntry } from '../lib/types';

interface HistoryRow extends ReviewLogEntry {
  title: string;
  url: string;
}

export default function App() {
  const [dueCards, setDueCards] = useState<ReviewCard[]>([]);
  const [upcomingCards, setUpcomingCards] = useState<ReviewCard[]>([]);
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([]);

  useEffect(() => {
    const store = createCardStore();
    store.getAllCards().then((cardsByUrl) => {
      const cards = Object.values(cardsByUrl);
      setDueCards(cards.filter((card) => card.dueAt !== null && new Date(card.dueAt) <= new Date()));
      setUpcomingCards(cards.filter((card) => card.dueAt !== null && new Date(card.dueAt) > new Date()));
      setHistoryRows(
        cards
          .flatMap((card) =>
            card.history.map((entry) => ({
              ...entry,
              title: card.title,
              url: card.url,
            })),
          )
          .sort((a, b) => (a.reviewedAt < b.reviewedAt ? 1 : -1))
          .slice(0, 20),
      );
    });
  }, []);

  return (
    <main className="shell">
      <h1>Review Queue</h1>

      <section>
        <h2>Due</h2>
        <ul>
          {dueCards.map((card) => (
            <li key={card.url}>
              <a href={card.url} target="_blank" rel="noreferrer">
                {card.title}
              </a>
              <span>{card.dueAt ? formatDueStatus(new Date(card.dueAt).getTime()) : 'New'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Upcoming</h2>
        <ul>
          {upcomingCards.map((card) => (
            <li key={card.url}>
              <a href={card.url} target="_blank" rel="noreferrer">
                {card.title}
              </a>
              <span>{card.dueAt ? formatDueStatus(new Date(card.dueAt).getTime()) : 'New'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Recent History</h2>
        <ul>
          {historyRows.map((row) => (
            <li key={`${row.url}-${row.reviewedAt}`}>
              <span>{row.title}</span>
              <span>{row.grade}</span>
              <span>{row.reviewedAt}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/review/history.test.tsx`
Expected: PASS with 1 passing test.

- [ ] **Step 5: Commit**

```bash
git add manifest.config.ts src/review/App.tsx src/review/history.test.tsx
git commit -m "feat: add review history section"
```

### Task 8: Verify The Full Extension Build And Test Suite

**Files:**
- Modify: `README.md`
- Test: `package.json`

- [ ] **Step 1: Write the failing test**

Create `README.md` with a checklist that assumes the project is verified only when both build and tests pass:

```md
# LC FSRS

## Verification

- `npm test`
- `npm run build`
```

This should be considered failing until both commands succeed in the implemented project.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test && npm run build`
Expected: FAIL if any unit test, UI test, or build configuration is still incomplete.

- [ ] **Step 3: Write minimal implementation**

Create `README.md`:

```md
# LC FSRS

Chrome extension for reviewing coding-test problem pages with FSRS v6 scheduling.

## Development

- Install dependencies: `npm install`
- Run tests: `npm test`
- Build the extension: `npm run build`
```

Make only the minimum fixes required in existing project files so that all tests and the production build pass cleanly.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test && npm run build`
Expected: PASS with all tests green and a successful production build.

- [ ] **Step 5: Commit**

```bash
git add README.md package.json src
git commit -m "chore: verify extension build and tests"
```
