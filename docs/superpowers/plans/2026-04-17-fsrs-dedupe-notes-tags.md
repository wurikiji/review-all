# FSRS Dedupe, Notes, And Tags Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add LeetCode canonical deduplication, popup-only same-page suggestions for other sites, and editable notes/tags on saved cards from both the popup and review dashboard.

**Architecture:** Extend URL normalization so card identity is canonical for LeetCode and stable for other sites, then grow the card schema with `note` and `tags` plus small helper functions for tag parsing and same-prefix matching. Keep the popup as the place where page identity decisions happen, while the review page only edits card metadata and continues to derive due, upcoming, and history from the stored canonical cards.

**Tech Stack:** TypeScript, React, Chrome Extension APIs (`chrome.tabs`, `chrome.storage.local`, `chrome.runtime`), Vitest, Testing Library

---

## File Map

- Modify: `src/lib/url.ts`
  - Canonicalize LeetCode problem subpages to the base problem URL and add prefix matching helpers for non-LeetCode suggestions.
- Modify: `src/lib/url.test.ts`
  - Cover LeetCode canonicalization and conservative same-prefix matching.
- Create: `src/lib/metadata.ts`
  - Parse `#`-separated tags and normalize metadata defaults.
- Create: `src/lib/metadata.test.ts`
  - Cover trimming, spaces, empty segments, and case-insensitive tag dedupe.
- Modify: `src/lib/types.ts`
  - Add `note` and `tags` to `ReviewCard`.
- Modify: `src/lib/fsrs.ts`
  - Ensure `createEmptyCard()` initializes `note` and `tags`.
- Modify: `src/lib/storage.ts`
  - Read old cards safely, store canonical URLs, expose metadata save and same-prefix candidate lookup helpers, and support canonical LeetCode reads for old subpage cards.
- Modify: `src/lib/storage.test.ts`
  - Cover metadata persistence, canonical LeetCode lookup, and same-prefix candidate discovery.
- Modify: `src/popup/popup-state.ts`
  - Return metadata and dedupe suggestions for the active page; add popup actions for metadata save and choosing an existing same-page card.
- Modify: `src/popup/App.tsx`
  - Render note/tags editors and non-LeetCode same-page suggestions, while keeping FSRS grading and removal behavior intact.
- Modify: `src/popup/App.test.tsx`
  - Cover metadata save, LeetCode canonical identity, non-LeetCode suggestions, and `Use same card`.
- Modify: `src/review/App.tsx`
  - Show tags on rows and add expandable metadata editing without introducing dedupe controls.
- Modify: `src/review/App.test.tsx`
  - Cover row metadata display and save flows.
- Modify: `src/review/history.test.tsx`
  - Confirm discarded duplicates disappear from history after popup-side identity resolution when cards are reloaded from storage.

### Task 1: Canonical URLs And Tag Parsing Helpers

**Files:**
- Modify: `src/lib/url.ts`
- Test: `src/lib/url.test.ts`
- Create: `src/lib/metadata.ts`
- Test: `src/lib/metadata.test.ts`

- [ ] **Step 1: Write the failing URL canonicalization and prefix-matching tests**

Append these tests to `src/lib/url.test.ts`:

```ts
import {
  normalizeProblemUrl,
  isSamePagePrefixCandidate,
} from './url';

  it('canonicalizes LeetCode submissions and solutions pages to the base problem URL', () => {
    expect(
      normalizeProblemUrl('https://leetcode.com/problems/two-sum/submissions/'),
    ).toBe('https://leetcode.com/problems/two-sum/');
    expect(
      normalizeProblemUrl('https://leetcode.com/problems/two-sum/solutions/?envType=study-plan-v2'),
    ).toBe('https://leetcode.com/problems/two-sum/?envType=study-plan-v2');
  });

  it('treats matching origin plus path segments as same-page prefix candidates', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/problems/two-sum/',
        'https://example.com/problems/two-sum/submissions/',
      ),
    ).toBe(true);
  });

  it('rejects unrelated paths that only share a string prefix', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/problems/two-sum/',
        'https://example.com/problems/two-sum-ii/',
      ),
    ).toBe(false);
  });
```

- [ ] **Step 2: Write the failing metadata parsing tests**

Create `src/lib/metadata.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { parseTagsInput } from './metadata';

describe('parseTagsInput', () => {
  it('splits tags on hash, trims spaces, and ignores empty segments', () => {
    expect(parseTagsInput('#array# two pointers ## revisit ')).toEqual([
      'array',
      'two pointers',
      'revisit',
    ]);
  });

  it('deduplicates tags case-insensitively while keeping first-entered casing', () => {
    expect(parseTagsInput('#Array#two pointers#array#Two Pointers#Graph')).toEqual([
      'Array',
      'two pointers',
      'Graph',
    ]);
  });
});
```

- [ ] **Step 3: Run the helper test files to verify they fail**

Run: `npm test -- src/lib/url.test.ts src/lib/metadata.test.ts`

Expected: FAIL because `isSamePagePrefixCandidate` and `parseTagsInput` do not exist yet, and LeetCode subpages still normalize to distinct URLs.

- [ ] **Step 4: Implement canonical URL and metadata parsing helpers**

Update `src/lib/url.ts` to preserve the existing tracking-param cleanup, then add deterministic LeetCode canonicalization and conservative prefix matching:

```ts
const LEETCODE_HOSTS = new Set(['leetcode.com', 'www.leetcode.com']);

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

  canonicalizeLeetCodeProblemUrl(url);

  return url.toString();
}

export function isSamePagePrefixCandidate(leftRawUrl: string, rightRawUrl: string): boolean {
  const left = new URL(normalizeProblemUrl(leftRawUrl));
  const right = new URL(normalizeProblemUrl(rightRawUrl));

  if (left.origin !== right.origin) {
    return false;
  }

  const leftSegments = getComparablePathSegments(left.pathname);
  const rightSegments = getComparablePathSegments(right.pathname);

  return isPrefixSegments(leftSegments, rightSegments) || isPrefixSegments(rightSegments, leftSegments);
}

function canonicalizeLeetCodeProblemUrl(url: URL): void {
  if (!LEETCODE_HOSTS.has(url.hostname)) {
    return;
  }

  const segments = getComparablePathSegments(url.pathname);

  if (segments.length >= 2 && segments[0] === 'problems') {
    url.pathname = `/${segments[0]}/${segments[1]}/`;
  }
}

function getComparablePathSegments(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}

function isPrefixSegments(left: string[], right: string[]): boolean {
  return left.length <= right.length && left.every((segment, index) => segment === right[index]);
}
```

Create `src/lib/metadata.ts` with:

```ts
export function parseTagsInput(input: string): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();

  for (const segment of input.split('#')) {
    const tag = segment.trim();

    if (!tag) {
      continue;
    }

    const normalizedTag = tag.toLocaleLowerCase();

    if (seen.has(normalizedTag)) {
      continue;
    }

    seen.add(normalizedTag);
    tags.push(tag);
  }

  return tags;
}
```

- [ ] **Step 5: Run the helper test files to verify they pass**

Run: `npm test -- src/lib/url.test.ts src/lib/metadata.test.ts`

Expected: PASS with the existing URL tests plus the new LeetCode canonicalization, prefix matching, and tag parsing coverage.

- [ ] **Step 6: Commit the helper task**

```bash
git add src/lib/url.ts src/lib/url.test.ts src/lib/metadata.ts src/lib/metadata.test.ts
git commit -m "feat: add canonical url and tag parsing helpers"
```

### Task 2: Extend Card Schema And Storage For Canonical Metadata

**Files:**
- Modify: `src/lib/types.ts`
- Modify: `src/lib/fsrs.ts`
- Modify: `src/lib/storage.ts`
- Test: `src/lib/storage.test.ts`

- [ ] **Step 1: Write the failing storage tests**

Add these tests to `src/lib/storage.test.ts`:

```ts
  it('defaults missing note and tags when reading legacy cards', async () => {
    const legacyCard = {
      ...createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      url: 'https://example.com/problem/1',
    };
    delete (legacyCard as { note?: string }).note;
    delete (legacyCard as { tags?: string[] }).tags;

    installChromeStorage({
      [storageKeyFor(legacyCard.url)]: legacyCard,
    });

    const { createCardStore } = await import('./storage');
    const card = await createCardStore().getCard(legacyCard.url);

    expect(card?.note).toBe('');
    expect(card?.tags).toEqual([]);
  });

  it('finds a LeetCode card saved under a subpage URL through the canonical base problem URL', async () => {
    const storedCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/submissions/',
      'Two Sum',
    );
    installChromeStorage({
      'reviewCard:https://leetcode.com/problems/two-sum/submissions/': storedCard,
    });

    const { createCardStore } = await import('./storage');
    const card = await createCardStore().getCard(
      'https://leetcode.com/problems/two-sum/',
    );

    expect(card?.url).toBe('https://leetcode.com/problems/two-sum/');
  });

  it('returns same-prefix candidates for non-LeetCode pages only from the same origin', async () => {
    const baseCard = createEmptyCard('https://example.com/problems/two-sum/', 'Two Sum');
    const subpageCard = createEmptyCard(
      'https://example.com/problems/two-sum/submissions/',
      'Two Sum Submissions',
    );
    const unrelatedCard = createEmptyCard(
      'https://other.example.com/problems/two-sum/submissions/',
      'Wrong Origin',
    );

    installChromeStorage({
      [storageKeyFor(baseCard.url)]: baseCard,
      [storageKeyFor(subpageCard.url)]: subpageCard,
      [storageKeyFor(unrelatedCard.url)]: unrelatedCard,
    });

    const { createCardStore } = await import('./storage');
    const candidates = await createCardStore().findSamePageCandidates(
      'https://example.com/problems/two-sum/submissions/',
    );

    expect(candidates.map((card) => card.url)).toEqual([
      'https://example.com/problems/two-sum/',
    ]);
  });

  it('persists note and tags when saving card metadata', async () => {
    const store = installChromeStorage();
    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const card = createEmptyCard('https://example.com/problem/1', 'Two Sum');

    await cardStore.saveCard({
      ...card,
      note: 'Revisit binary-search edge cases',
      tags: ['Array', 'Binary Search'],
    });

    expect(store.get(storageKeyFor(card.url))).toMatchObject({
      note: 'Revisit binary-search edge cases',
      tags: ['Array', 'Binary Search'],
    });
  });
```

- [ ] **Step 2: Run the storage test file to verify it fails**

Run: `npm test -- src/lib/storage.test.ts`

Expected: FAIL because `ReviewCard` lacks `note` and `tags`, `createEmptyCard()` does not initialize them, and `findSamePageCandidates()` does not exist.

- [ ] **Step 3: Implement schema defaults and storage helpers**

Extend `src/lib/types.ts`:

```ts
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
  note: string;
  tags: string[];
}
```

Update `createEmptyCard()` in `src/lib/fsrs.ts` so new cards start with metadata defaults:

```ts
    note: '',
    tags: [],
```

Add defaulting plus candidate lookup to `src/lib/storage.ts`:

```ts
import { isSamePagePrefixCandidate, normalizeProblemUrl } from './url';

function withMetadataDefaults(card: ReviewCard): ReviewCard {
  return {
    ...card,
    note: card.note ?? '',
    tags: card.tags ?? [],
  };
}
```

Use `withMetadataDefaults()` in `getAllCards()`, `getCard()`, and `saveCard()`, and add:

```ts
    async findSamePageCandidates(url: string): Promise<ReviewCard[]> {
      const normalizedUrl = normalizeProblemUrl(url);
      const allCards = Object.values(await getAllCards());

      return allCards.filter(
        (card) =>
          card.url !== normalizedUrl &&
          isSamePagePrefixCandidate(card.url, normalizedUrl),
      );
    },
```

For canonical LeetCode reads of legacy subpage entries, update `getCard()` to fall back to scanning all stored cards when the direct canonical key misses:

```ts
      const allCards = await getAllCards();

      return (
        Object.values(allCards).find((candidate) => candidate.url === normalizedUrl) ??
        null
      );
```

- [ ] **Step 4: Run the storage test file to verify it passes**

Run: `npm test -- src/lib/storage.test.ts`

Expected: PASS with legacy metadata defaults, canonical LeetCode reads, candidate discovery, and metadata persistence coverage.

- [ ] **Step 5: Commit the storage/schema task**

```bash
git add src/lib/types.ts src/lib/fsrs.ts src/lib/storage.ts src/lib/storage.test.ts
git commit -m "feat: add canonical metadata support to card storage"
```

### Task 3: Add Popup Metadata Editing And Same-Page Suggestions

**Files:**
- Modify: `src/popup/popup-state.ts`
- Modify: `src/popup/App.tsx`
- Test: `src/popup/App.test.tsx`

- [ ] **Step 1: Write the failing popup tests**

Add these tests to `src/popup/App.test.tsx`:

```ts
  it('saves note and parsed tags from the popup metadata form', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.type(screen.getByLabelText('Note'), 'Revisit overflow edge cases');
    await user.type(screen.getByLabelText('Tags'), '#Array#Two Pointers#array');
    await user.click(screen.getByRole('button', { name: 'Save metadata' }));

    await waitFor(() => {
      expect(store.get(storageKeyFor(ACTIVE_TAB.url))).toMatchObject({
        note: 'Revisit overflow edge cases',
        tags: ['Array', 'Two Pointers'],
      });
    });
  });

  it('shows LeetCode submissions pages as the same canonical card', async () => {
    const canonicalCard = createSavedPopupCard({
      url: 'https://leetcode.com/problems/two-sum/',
      title: 'Two Sum',
    });

    installChrome({
      tabs: [{
        id: 1,
        url: 'https://leetcode.com/problems/two-sum/submissions/',
        title: 'Two Sum - LeetCode',
      }],
      storageEntries: {
        'reviewCard:https://leetcode.com/problems/two-sum/': canonicalCard,
      },
    });

    render(<App />);

    expect(await screen.findByTestId('popup-status-chip')).not.toHaveTextContent('New');
    expect(screen.getByText('https://leetcode.com/problems/two-sum/')).toBeInTheDocument();
  });

  it('shows same-page suggestions for non-LeetCode prefix matches and keeps the selected card', async () => {
    const keptCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/',
      title: 'Two Sum',
    });
    const duplicateCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/submissions/',
      title: 'Two Sum Attempt',
    });
    const { store } = installChrome({
      tabs: [{
        id: 1,
        url: 'https://example.com/problems/two-sum/submissions/',
        title: 'Two Sum Attempt',
      }],
      storageEntries: {
        [storageKeyFor(keptCard.url)]: keptCard,
        [storageKeyFor(duplicateCard.url)]: duplicateCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    expect(await screen.findByText('Possible same page')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use same card for Two Sum' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(duplicateCard.url))).toBe(false);
    });
    expect(store.get(storageKeyFor(keptCard.url))).toMatchObject({
      title: 'Two Sum',
    });
  });
```

Add or extend a helper so popup tests can build saved cards with overrides:

```ts
function createSavedPopupCard(
  overrides: Partial<ReviewCard> = {},
): ReviewCard {
  const card = createEmptyCard(
    overrides.url ?? ACTIVE_TAB.url,
    overrides.title ?? ACTIVE_TAB.title,
  );
  card.dueAt = '2026-04-18T00:00:00.000Z';
  card.lastReviewedAt = '2026-04-17T00:00:00.000Z';
  card.reviewCount = 1;
  card.stability = 3.1;
  card.difficulty = 5.6;
  return { ...card, ...overrides };
}
```

- [ ] **Step 2: Run the popup test file to verify it fails**

Run: `npm test -- src/popup/App.test.tsx`

Expected: FAIL because the popup has no metadata form, no suggestion section, and no `Use same card` action.

- [ ] **Step 3: Extend popup state with metadata and same-page actions**

Update `src/popup/popup-state.ts`:

```ts
import { parseTagsInput } from '../lib/metadata';

export interface ActivePageState {
  url: string;
  normalizedUrl: string;
  title: string;
  status: string;
  lastReviewedAt: string | null;
  dueAt: string | null;
  note: string;
  tags: string[];
  samePageCandidates: ReviewCard[];
}
```

Populate `note`, `tags`, and non-LeetCode candidates in `loadActivePageState()`:

```ts
  const samePageCandidates = isLeetCodeProblemUrl(activePage.url)
    ? []
    : await cardStore.findSamePageCandidates(activePage.normalizedUrl);

  return toActivePageState(activePage, card, samePageCandidates);
```

Add two popup actions:

```ts
export async function saveActivePageMetadata(
  note: string,
  tagsInput: string,
): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const existingCard = await cardStore.getCard(activePage.normalizedUrl);
  const baseCard = existingCard
    ? { ...existingCard, title: activePage.title }
    : createEmptyCard(activePage.normalizedUrl, activePage.title);
  const updatedCard = {
    ...baseCard,
    note,
    tags: parseTagsInput(tagsInput),
    updatedAt: new Date().toISOString(),
  };

  await cardStore.saveCard(updatedCard);
  return loadActivePageState();
}

export async function useSamePageCandidate(
  selectedUrl: string,
): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const currentCard = await cardStore.getCard(activePage.normalizedUrl);

  if (currentCard && currentCard.url !== selectedUrl) {
    await cardStore.deleteCard(currentCard.url);
  }

  const selectedCard = await cardStore.getCard(selectedUrl);

  if (!selectedCard) {
    throw new Error('Selected same-page card not found');
  }

  return toActivePageState(
    {
      ...activePage,
      normalizedUrl: selectedCard.url,
    },
    selectedCard,
    [],
  );
}
```

- [ ] **Step 4: Render popup metadata editors and suggestion actions**

Update `src/popup/App.tsx` with local form state:

```ts
  const [noteInput, setNoteInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
```

Whenever `pageState` changes, sync the form fields:

```ts
  useEffect(() => {
    setNoteInput(pageState?.note ?? '');
    setTagsInput(pageState ? pageState.tags.map((tag) => `#${tag}`).join('') : '');
  }, [pageState]);
```

Import and wire the new popup-state actions:

```ts
import {
  loadActivePageState,
  saveActivePageMetadata,
  submitReview,
  useSamePageCandidate,
} from './popup-state';
```

Add handlers:

```ts
  async function handleSaveMetadata() {
    setLoading(true);
    setError(null);

    try {
      const state = await saveActivePageMetadata(noteInput, tagsInput);
      setPageState(state);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function handleUseSameCard(url: string) {
    setLoading(true);
    setError(null);

    try {
      const state = await useSamePageCandidate(url);
      setPageState(state);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }
```

Render the metadata block and suggestion section inside the summary card:

```tsx
            <div className="stack" aria-label="Metadata editor">
              <label className="stack">
                <span className="meta-label">Note</span>
                <textarea
                  aria-label="Note"
                  value={noteInput}
                  onChange={(event) => setNoteInput(event.target.value)}
                />
              </label>
              <label className="stack">
                <span className="meta-label">Tags</span>
                <input
                  aria-label="Tags"
                  type="text"
                  value={tagsInput}
                  onChange={(event) => setTagsInput(event.target.value)}
                />
              </label>
              <button type="button" className="ghost-button" onClick={() => void handleSaveMetadata()}>
                Save metadata
              </button>
            </div>
            {pageState.samePageCandidates.length > 0 ? (
              <div className="stack">
                <p className="section-title">Possible same page</p>
                {pageState.samePageCandidates.map((candidate) => (
                  <div key={candidate.url} className="surface-card">
                    <p>{candidate.title}</p>
                    <p>{candidate.url}</p>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => void handleUseSameCard(candidate.url)}
                    >
                      {`Use same card for ${candidate.title}`}
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
```

- [ ] **Step 5: Run the popup test file to verify it passes**

Run: `npm test -- src/popup/App.test.tsx`

Expected: PASS with metadata save, canonical LeetCode identity, and non-LeetCode suggestion coverage alongside the existing popup tests.

- [ ] **Step 6: Commit the popup task**

```bash
git add src/popup/popup-state.ts src/popup/App.tsx src/popup/App.test.tsx
git commit -m "feat: add popup dedupe suggestions and metadata editing"
```

### Task 4: Add Review-Dashboard Metadata Editing

**Files:**
- Modify: `src/review/App.tsx`
- Modify: `src/review/App.test.tsx`
- Modify: `src/review/history.test.tsx`

- [ ] **Step 1: Write the failing review-page tests**

Add these tests to `src/review/App.test.tsx`:

```ts
  it('shows tags on queue rows when metadata exists', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    dueCard.tags = ['Array', 'Hash Map'];

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    expect(within(dueSection).getByText('Array')).toBeInTheDocument();
    expect(within(dueSection).getByText('Hash Map')).toBeInTheDocument();
  });

  it('edits note and tags from a queue row metadata form', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });
    const user = userEvent.setup();

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    await user.click(within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }));
    await user.type(within(dueSection).getByLabelText('Note for Two Sum'), 'Review prefix sums');
    await user.type(within(dueSection).getByLabelText('Tags for Two Sum'), '#Prefix Sum#Array');
    await user.click(within(dueSection).getByRole('button', { name: 'Save metadata for Two Sum' }));

    await waitFor(() => {
      expect(store.get(storageKeyFor(dueCard.url))).toMatchObject({
        note: 'Review prefix sums',
        tags: ['Prefix Sum', 'Array'],
      });
    });
  });
```

Add this regression to `src/review/history.test.tsx`:

```ts
  it('derives recent history from the remaining kept card after duplicate discard', async () => {
    const keptCard = createCardWithHistory(
      'https://example.com/problems/two-sum/',
      'Two Sum',
      [{ reviewedAt: '2026-04-15T10:00:00.000Z', grade: 'Good' }],
    );
    const discardedCard = createCardWithHistory(
      'https://example.com/problems/two-sum/submissions/',
      'Two Sum Attempt',
      [{ reviewedAt: '2026-04-15T09:00:00.000Z', grade: 'Again' }],
    );

    const { getRecentHistoryEntries } = await import('./App');
    const entries = getRecentHistoryEntries([keptCard]);

    expect(entries.map((entry) => entry.title)).toEqual(['Two Sum']);
    expect(entries.map((entry) => entry.title)).not.toContain('Two Sum Attempt');
  });
```

- [ ] **Step 2: Run the review-page test files to verify they fail**

Run: `npm test -- src/review/App.test.tsx src/review/history.test.tsx`

Expected: FAIL because queue rows do not show tags, do not expose metadata editors, and cannot save note/tag changes.

- [ ] **Step 3: Implement row metadata editing**

Update `src/review/App.tsx` to import `parseTagsInput` and add row-local edit state:

```ts
import { parseTagsInput } from '../lib/metadata';
```

Inside `QueueRow` add:

```ts
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [noteInput, setNoteInput] = useState(card.note);
  const [tagsInput, setTagsInput] = useState(card.tags.map((tag) => `#${tag}`).join(''));
```

Add a save handler that updates the stored card and triggers a reload:

```ts
  async function handleSaveMetadata() {
    setIsRemoving(true);

    try {
      await cardStore.saveCard({
        ...card,
        note: noteInput,
        tags: parseTagsInput(tagsInput),
        updatedAt: new Date().toISOString(),
      });
      await onReload();
      setIsEditingMetadata(false);
    } finally {
      setIsRemoving(false);
    }
  }
```

Adjust `QueueSection` to pass `onReload`, and in `App` replace the `reloadToken` mutation with a reusable `loadQueue()` function invoked both from `useEffect()` and after metadata saves.

Render tags and the metadata editor in each row:

```tsx
        {card.tags.length > 0 ? (
          <div className="queue-tags">
            {card.tags.map((tag) => (
              <span key={tag} className="status-chip" data-status-tone="new">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
```

```tsx
      {isEditingMetadata ? (
        <div className="stack">
          <label className="stack">
            <span className="meta-label">{`Note for ${card.title}`}</span>
            <textarea
              aria-label={`Note for ${card.title}`}
              value={noteInput}
              onChange={(event) => setNoteInput(event.target.value)}
            />
          </label>
          <label className="stack">
            <span className="meta-label">{`Tags for ${card.title}`}</span>
            <input
              aria-label={`Tags for ${card.title}`}
              type="text"
              value={tagsInput}
              onChange={(event) => setTagsInput(event.target.value)}
            />
          </label>
          <div className="button-row">
            <button type="button" onClick={() => void handleSaveMetadata()}>
              {`Save metadata for ${card.title}`}
            </button>
            <button type="button" onClick={() => setIsEditingMetadata(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label={`Edit metadata for ${card.title}`}
          onClick={() => setIsEditingMetadata(true)}
        >
          Edit metadata
        </button>
      )}
```

Keep the remove flow intact and do not add dedupe controls anywhere on the review page.

- [ ] **Step 4: Run the review-page test files to verify they pass**

Run: `npm test -- src/review/App.test.tsx src/review/history.test.tsx`

Expected: PASS with tag display, metadata editing, and history derivation still based on the kept cards only.

- [ ] **Step 5: Run the focused feature verification suite**

Run: `npm test -- src/lib/url.test.ts src/lib/metadata.test.ts src/lib/storage.test.ts src/popup/App.test.tsx src/review/App.test.tsx src/review/history.test.tsx`

Expected: PASS across canonical URLs, metadata parsing, storage helpers, popup dedupe/metadata flows, and review-page metadata editing.

- [ ] **Step 6: Commit the review task**

```bash
git add src/review/App.tsx src/review/App.test.tsx src/review/history.test.tsx
git commit -m "feat: add review dashboard metadata editing"
```

## Self-Review

- Spec coverage:
  - LeetCode canonicalization: Tasks 1 and 2.
  - Non-LeetCode popup suggestions and discard behavior: Tasks 2 and 3.
  - Notes and tags schema plus parsing rules: Tasks 1 and 2.
  - Popup metadata editing: Task 3.
  - Review-page metadata editing: Task 4.
  - No history merging and no review-page dedupe controls: Tasks 3 and 4.
- Placeholder scan:
  - No `TBD`, `TODO`, or “write tests for the above” placeholders remain.
  - Each code-changing step includes concrete code and exact commands.
- Type consistency:
  - `ReviewCard.note` and `ReviewCard.tags` are introduced in Task 2 and used consistently afterward.
  - Helper names stay consistent across tasks: `parseTagsInput`, `findSamePageCandidates`, `saveActivePageMetadata`, and `useSamePageCandidate`.
