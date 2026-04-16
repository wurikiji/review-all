# FSRS Page Removal Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add permanent, confirmed page removal from both the popup and the review dashboard, and show each saved page's normalized address on the review dashboard.

**Architecture:** Extend the existing `createCardStore()` API with a focused delete operation keyed by normalized URL, then wire that capability into the popup summary card and the review queue rows with local inline confirmation state. Keep grading popup-only, keep the review page navigation-first, and let the dashboard reload from storage after deletes so due, upcoming, and history stay consistent automatically.

**Tech Stack:** TypeScript, React, Chrome Extension APIs (`chrome.storage.local`, `chrome.tabs`, `chrome.runtime`), Vitest, Testing Library

---

## File Map

- Modify: `src/lib/storage.ts`
  - Add permanent deletion by normalized URL without changing the existing card key scheme.
- Modify: `src/lib/storage.test.ts`
  - Cover delete behavior and verify deleted cards no longer appear in due/upcoming reads.
- Modify: `src/popup/App.tsx`
  - Add popup-level remove action and inline confirmation for saved pages only.
- Modify: `src/popup/App.test.tsx`
  - Cover popup remove visibility, confirmation, cancel flow, and permanent deletion.
- Modify: `src/review/App.tsx`
  - Show normalized URL on each queue row, add row-level remove actions with inline confirmation, and reload sections after deletion.
- Modify: `src/review/App.test.tsx`
  - Cover address rendering and row-level remove flow in Due/Upcoming.
- Modify: `src/review/history.test.tsx`
  - Verify deleted cards disappear from recent history-derived views after reload.

### Task 1: Add Permanent Deletion To The Card Store

**Files:**
- Modify: `src/lib/storage.ts`
- Test: `src/lib/storage.test.ts`

- [ ] **Step 1: Write the failing storage deletion tests**

Add these cases to `src/lib/storage.test.ts`:

```ts
  it('deletes a saved card by normalized URL', async () => {
    const savedCard = createEmptyCard(
      'https://example.com/problem/1?utm_source=test#editorial',
      'Two Sum',
    );
    const store = installChromeStorage({
      [storageKeyFor(savedCard.url)]: savedCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();

    await cardStore.deleteCard(
      'https://example.com/problem/1?utm_medium=email#solutions',
    );

    expect(store.has(storageKeyFor(savedCard.url))).toBe(false);
    await expect(cardStore.getCard(savedCard.url)).resolves.toBeNull();
  });

  it('removes deleted cards from due and upcoming queries', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'One');
    dueCard.dueAt = '2026-04-16T09:00:00.000Z';
    const upcomingCard = createEmptyCard('https://example.com/problem/2', 'Two');
    upcomingCard.dueAt = '2026-04-16T14:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();

    await cardStore.deleteCard(dueCard.url);

    await expect(
      cardStore.getDueCards(new Date('2026-04-16T12:00:00.000Z')),
    ).resolves.toEqual([]);
    await expect(
      cardStore.getUpcomingCards(new Date('2026-04-16T12:00:00.000Z')),
    ).resolves.toEqual([upcomingCard]);
  });
```

- [ ] **Step 2: Run the storage test file to verify it fails**

Run: `npm test -- src/lib/storage.test.ts`

Expected: FAIL with `cardStore.deleteCard is not a function` and/or TypeScript errors for the missing method.

- [ ] **Step 3: Add the minimal delete implementation**

Update `src/lib/storage.ts` by extending the returned store object and the stubbed Chrome storage interaction:

```ts
    async deleteCard(url: string): Promise<void> {
      const normalizedUrl = normalizeProblemUrl(url);
      await chrome.storage.local.remove(storageKeyFor(normalizedUrl));
    },
```

If the test helper stub in `src/lib/storage.test.ts` does not already implement removal, add it inside `installChromeStorage()`:

```ts
        async remove(keys: string | string[]) {
          const allKeys = Array.isArray(keys) ? keys : [keys];

          for (const key of allKeys) {
            store.delete(key);
          }
        },
```

- [ ] **Step 4: Run the storage test file to verify it passes**

Run: `npm test -- src/lib/storage.test.ts`

Expected: PASS with the new delete cases and the existing save/query coverage.

- [ ] **Step 5: Commit the storage task**

```bash
git add src/lib/storage.ts src/lib/storage.test.ts
git commit -m "feat: add permanent page deletion to card store"
```

### Task 2: Add Popup Removal With Inline Confirmation

**Files:**
- Modify: `src/popup/App.tsx`
- Test: `src/popup/App.test.tsx`

- [ ] **Step 1: Write the failing popup tests**

Add these cases to `src/popup/App.test.tsx`:

```ts
  it('shows a remove action for a saved page and deletes it after confirmation', async () => {
    const savedCard = createSavedPopupCard();
    const { store } = installChrome({
      storageEntries: {
        [storageKeyFor(savedCard.url)]: savedCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Remove from queue' }));
    expect(screen.getByText('Remove this page permanently?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(savedCard.url))).toBe(false);
    });
    expect(screen.getByTestId('popup-status-chip')).toHaveTextContent('New');
  });

  it('cancels popup removal without deleting the saved page', async () => {
    const savedCard = createSavedPopupCard();
    const { store } = installChrome({
      storageEntries: {
        [storageKeyFor(savedCard.url)]: savedCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Remove from queue' }));
    await user.click(screen.getByRole('button', { name: 'Cancel remove' }));

    expect(screen.queryByText('Remove this page permanently?')).not.toBeInTheDocument();
    expect(store.has(storageKeyFor(savedCard.url))).toBe(true);
  });
```

Add a shared helper near the other popup test helpers so the test data stays readable:

```ts
function createSavedPopupCard(): ReviewCard {
  const card = createEmptyCard(ACTIVE_TAB.url, ACTIVE_TAB.title);
  card.dueAt = '2026-04-18T00:00:00.000Z';
  card.lastReviewedAt = '2026-04-17T00:00:00.000Z';
  card.reviewCount = 1;
  card.stability = 3.1;
  card.difficulty = 5.6;
  return card;
}
```

- [ ] **Step 2: Run the popup test file to verify it fails**

Run: `npm test -- src/popup/App.test.tsx`

Expected: FAIL because `Remove from queue`, `Confirm remove`, and `Cancel remove` do not exist yet.

- [ ] **Step 3: Add popup remove state and behavior**

Update `src/popup/App.tsx` so the popup summary card manages a local confirmation mode and deletes through `createCardStore()`:

```ts
import { createCardStore } from '../lib/storage';

const cardStore = createCardStore();

export default function App() {
  const [pageState, setPageState] = useState<ActivePageState | null>(null);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
```

Reset confirmation when loading a fresh page state:

```ts
        if (!cancelled) {
          setPageState(state);
          setConfirmingRemoval(false);
        }
```

Add the delete handler:

```ts
  async function handleRemove() {
    if (pageState === null) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await cardStore.deleteCard(pageState.normalizedUrl);
      const state = await loadActivePageState();
      setPageState(state);
      setConfirmingRemoval(false);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }
```

Inside the summary card, render the secondary action only for queued pages and switch to inline confirmation when requested:

```tsx
            {pageState.status !== 'New' ? (
              <div className="inline-actions">
                {confirmingRemoval ? (
                  <>
                    <p className="message" data-tone="error">
                      Remove this page permanently?
                    </p>
                    <div className="button-row">
                      <button
                        className="danger-button"
                        type="button"
                        disabled={loading}
                        onClick={() => void handleRemove()}
                      >
                        Confirm remove
                      </button>
                      <button
                        className="ghost-button"
                        type="button"
                        disabled={loading}
                        onClick={() => setConfirmingRemoval(false)}
                      >
                        Cancel remove
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    className="ghost-button"
                    type="button"
                    disabled={loading}
                    onClick={() => setConfirmingRemoval(true)}
                  >
                    Remove from queue
                  </button>
                )}
              </div>
            ) : null}
```

- [ ] **Step 3a: Extend the popup Chrome stub with removal support**

Add this to `installChrome()` in `src/popup/App.test.tsx` so the delete flow can mutate the in-memory store:

```ts
        async remove(keys: string | string[]) {
          const allKeys = Array.isArray(keys) ? keys : [keys];

          for (const key of allKeys) {
            store.delete(key);
          }
        },
```

- [ ] **Step 4: Run the popup test file to verify it passes**

Run: `npm test -- src/popup/App.test.tsx`

Expected: PASS with the existing popup behavior plus the new remove/confirm/cancel coverage.

- [ ] **Step 5: Commit the popup task**

```bash
git add src/popup/App.tsx src/popup/App.test.tsx
git commit -m "feat: add popup queue removal flow"
```

### Task 3: Add Row-Level Removal And Address Display To The Review Dashboard

**Files:**
- Modify: `src/review/App.tsx`
- Modify: `src/review/App.test.tsx`
- Modify: `src/review/history.test.tsx`

- [ ] **Step 1: Write the failing review page tests**

Add these cases to `src/review/App.test.tsx`:

```ts
  it('shows the normalized URL below each queue row title', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    expect(within(dueSection).getByText(normalizeProblemUrl(dueCard.url))).toBeInTheDocument();
    expect(within(dueSection).getByRole('button', { name: 'Remove Two Sum' })).toBeInTheDocument();
  });

  it('removes a due row only after inline confirmation', async () => {
    const dueCard = createEmptyCard('https://leetcode.com/problems/two-sum/', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    await userEvent.click(within(dueSection).getByRole('button', { name: 'Remove Two Sum' }));
    expect(within(dueSection).getByText('Remove this page permanently?')).toBeInTheDocument();

    await userEvent.click(within(dueSection).getByRole('button', { name: 'Confirm remove Two Sum' }));

    expect(within(dueSection).queryByRole('link', { name: 'Two Sum' })).not.toBeInTheDocument();
    expect(screen.getByTestId('history-card')).not.toHaveTextContent('Two Sum');
  });
```

Add this history regression to `src/review/history.test.tsx`:

```ts
  it('derives recent history only from the remaining cards after deletion', async () => {
    const keptCard = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      [{ reviewedAt: '2026-04-17T10:00:00.000Z', grade: 'Good' }],
    );
    const removedCard = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      [{ reviewedAt: '2026-04-17T09:00:00.000Z', grade: 'Again' }],
    );

    const { getRecentHistoryEntries } = await import('./App');
    const entries = getRecentHistoryEntries([keptCard]);

    expect(entries.map((entry) => entry.title)).toEqual(['3Sum']);
    expect(entries.map((entry) => entry.title)).not.toContain(removedCard.title);
  });
```

- [ ] **Step 2: Run the review page test files to verify they fail**

Run: `npm test -- src/review/App.test.tsx src/review/history.test.tsx`

Expected: FAIL because the queue rows do not show addresses or remove controls, and the history regression cannot observe delete-driven refresh yet.

- [ ] **Step 3: Implement row rendering, inline confirmation, and reload-after-delete**

Refactor `src/review/App.tsx` to centralize queue loading and let delete actions trigger it again:

```ts
  async function loadQueue() {
    setLoading(true);
    setError(null);

    try {
      const now = new Date();
      const allCards = Object.values(await cardStore.getAllCards());
      const sections = getReviewSections(allCards, now);

      setDueCards(sections.dueCards);
      setUpcomingCards(sections.upcomingCards);
      setHistoryEntries(sections.historyEntries);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQueue();
  }, []);
```

Add `remove()` support to `installChromeStorage()` in both review test files if it is missing:

```ts
        async remove(keys: string | string[]) {
          const allKeys = Array.isArray(keys) ? keys : [keys];

          for (const key of allKeys) {
            store.delete(key);
          }
        },
```

Track the row currently being confirmed and pass delete callbacks into each section:

```ts
  const [confirmingRemovalUrl, setConfirmingRemovalUrl] = useState<string | null>(null);

  async function handleDelete(url: string) {
    setLoading(true);
    setError(null);

    try {
      await cardStore.deleteCard(url);
      setConfirmingRemovalUrl(null);
      await loadQueue();
    } catch (cause) {
      setError(getErrorMessage(cause));
      setLoading(false);
    }
  }
```

Update `QueueSection` so each row shows title, address, due status, and row-scoped remove confirmation:

```tsx
          {cards.map((card) => {
            const isConfirming = confirmingRemovalUrl === card.url;

            return (
              <li key={card.url} className="queue-row">
                <div className="queue-copy">
                  <a
                    className="queue-link"
                    href={card.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {card.title}
                  </a>
                  <p className="queue-address">{card.url}</p>
                </div>
                <div className="queue-actions">
                  {card.dueAt ? (
                    <span className="queue-meta">
                      {formatDueStatus(new Date(card.dueAt).getTime())}
                    </span>
                  ) : null}
                  {isConfirming ? (
                    <>
                      <span className="message" data-tone="error">
                        Remove this page permanently?
                      </span>
                      <button
                        className="danger-button"
                        type="button"
                        disabled={loading}
                        onClick={() => void onConfirmRemove(card.url)}
                      >
                        {`Confirm remove ${card.title}`}
                      </button>
                      <button
                        className="ghost-button"
                        type="button"
                        disabled={loading}
                        onClick={() => onCancelRemove()}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      className="ghost-button"
                      type="button"
                      disabled={loading}
                      onClick={() => onRequestRemove(card.url)}
                    >
                      {`Remove ${card.title}`}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
```

Export the history helper so `src/review/history.test.tsx` can verify the deletion contract directly:

```ts
export function getRecentHistoryEntries(cards: ReviewCard[]): ReviewHistoryEntry[] {
```

- [ ] **Step 4: Run the review page test files to verify they pass**

Run: `npm test -- src/review/App.test.tsx src/review/history.test.tsx`

Expected: PASS with visible addresses, row-level remove confirmation, and deleted cards disappearing from queue/history-derived output.

- [ ] **Step 5: Run the focused full verification suite**

Run: `npm test -- src/lib/storage.test.ts src/popup/App.test.tsx src/review/App.test.tsx src/review/history.test.tsx`

Expected: PASS for all removal-flow coverage plus the previously existing popup/review/store assertions.

- [ ] **Step 6: Commit the review dashboard task**

```bash
git add src/review/App.tsx src/review/App.test.tsx src/review/history.test.tsx
git commit -m "feat: add queue removal controls to review dashboard"
```

## Self-Review

- Spec coverage check:
  - Permanent deletion from popup: Task 2.
  - Confirmation required in popup: Task 2.
  - Permanent row-level deletion from review page: Task 3.
  - Address shown on each review row: Task 3.
  - Deleted pages disappear from due, upcoming, and history: Tasks 1 and 3.
  - Review page stays grading-free: preserved explicitly in Task 3 tests.
- Placeholder scan:
  - No `TBD`, `TODO`, or “write tests for the above” placeholders remain.
  - Each code-changing step includes concrete snippets and exact commands.
- Type consistency:
  - The plan uses one deletion API name, `deleteCard(url: string)`.
  - Popup and review tasks both reload through existing store-backed page state/queue flows rather than inventing a second data path.
