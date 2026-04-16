# FSRS Extension UX/UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the popup and review page into a cohesive clinical/data review dashboard without changing the core product behavior.

**Architecture:** Keep logic mostly intact and focus the redesign on shared styling, clearer layout structure, stronger hierarchy, and better-presented status/action surfaces. The popup and review page should share one visual system built from reusable CSS classes and small component-level markup changes, while review logic and navigation rules stay unchanged.

**Tech Stack:** React, TypeScript, CSS, Manifest V3, Vitest, Testing Library

---

### Task 1: Build The Shared Visual System

**Files:**
- Modify: `src/styles.css`
- Test: `src/popup/App.test.tsx`
- Test: `src/review/App.test.tsx`

- [ ] **Step 1: Write the failing test**

Add assertions that the popup and review page expose dashboard structure hooks instead of the current plain shell-only layout.

Update `src/popup/App.test.tsx` to expect:

```tsx
expect(await screen.findByTestId('popup-header')).toBeInTheDocument();
expect(screen.getByTestId('popup-summary-card')).toBeInTheDocument();
expect(screen.getByTestId('popup-actions-card')).toBeInTheDocument();
```

Update `src/review/App.test.tsx` to expect:

```tsx
expect(await screen.findByTestId('review-header')).toBeInTheDocument();
expect(screen.getByTestId('due-card')).toBeInTheDocument();
expect(screen.getByTestId('upcoming-card')).toBeInTheDocument();
```

These tests should fail because the current markup does not expose the redesigned dashboard structure.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/popup/App.test.tsx src/review/App.test.tsx`
Expected: FAIL with missing `data-testid` dashboard elements.

- [ ] **Step 3: Write minimal implementation**

Update `src/styles.css` to establish the shared visual system and add the minimum layout hooks to support the dashboard structure.

Use this CSS as the base:

```css
:root {
  font-family: "IBM Plex Sans", "IBM Plex Sans KR", sans-serif;
  color: #15202b;
  background:
    linear-gradient(180deg, #f6f8fb 0%, #edf2f7 100%);
  color-scheme: light;
}

body {
  margin: 0;
  min-width: 360px;
  background: transparent;
}

a {
  color: inherit;
}

button,
input,
textarea,
select {
  font: inherit;
}

.shell {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 16px;
  display: grid;
  gap: 12px;
}

.dashboard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.eyebrow {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #60758a;
}

.page-title {
  margin: 4px 0 0;
  font-size: 24px;
  line-height: 1.1;
  font-weight: 700;
  color: #12202f;
}

.surface-card {
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid #d7e0ea;
  border-radius: 16px;
  padding: 14px;
  box-shadow: 0 6px 24px rgba(18, 32, 47, 0.06);
}

.section-title {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #5d7388;
}

.meta-list {
  display: grid;
  gap: 6px;
  margin: 10px 0 0;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: #587085;
}

.meta-label {
  font-weight: 600;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: #dce8f5;
  color: #14304a;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.status-chip[data-status-tone="due"] {
  background: #d7e4f4;
  color: #0e3154;
}

.status-chip[data-status-tone="new"] {
  background: #e3e8ee;
  color: #384a5c;
}

.status-chip[data-status-tone="upcoming"] {
  background: #e8edf3;
  color: #44596d;
}

.ghost-button,
.primary-button,
.grade-button {
  appearance: none;
  border: 1px solid #c8d3de;
  border-radius: 12px;
  background: #f9fbfd;
  color: #15202b;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease,
    transform 120ms ease;
}

.ghost-button:hover,
.primary-button:hover,
.grade-button:hover {
  background: #f0f5fa;
  border-color: #b5c3d0;
}

.ghost-button:active,
.primary-button:active,
.grade-button:active {
  transform: translateY(1px);
}

.ghost-button {
  min-height: 36px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 700;
}

.primary-button {
  min-height: 40px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 700;
}

.grade-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.grade-button {
  min-height: 52px;
  padding: 10px 12px;
  text-align: left;
}

.grade-label {
  display: block;
  font-size: 14px;
  font-weight: 700;
}

.grade-caption {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #60758a;
}

.stack {
  display: grid;
  gap: 12px;
}

.queue-list,
.history-table {
  width: 100%;
}

.queue-list {
  display: grid;
  gap: 8px;
}

.queue-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid #dde5ee;
  border-radius: 12px;
  background: #fbfcfe;
}

.queue-link {
  text-decoration: none;
  font-weight: 600;
  color: #132536;
}

.queue-link:hover {
  text-decoration: underline;
}

.queue-meta {
  font-size: 12px;
  color: #5f7387;
  text-align: right;
}

.history-table {
  border-collapse: collapse;
  font-size: 12px;
}

.history-table th,
.history-table td {
  text-align: left;
  padding: 10px 8px;
  border-top: 1px solid #e1e8ef;
}

.history-table th {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #60758a;
}

.message {
  margin: 0;
  font-size: 13px;
  color: #5b7084;
}

.message[data-tone="error"] {
  color: #8c2f3d;
}

.review-layout {
  max-width: 820px;
  margin: 0 auto;
}
```

If needed, make only the smallest markup-hook changes in `src/popup/App.tsx` and `src/review/App.tsx` required to satisfy this structural test before Task 2 and Task 3 handle the content layout in detail.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/popup/App.test.tsx src/review/App.test.tsx`
Expected: PASS with the dashboard structure hooks present.

- [ ] **Step 5: Commit**

```bash
git add src/styles.css src/popup/App.tsx src/review/App.tsx src/popup/App.test.tsx src/review/App.test.tsx
git commit -m "feat: add shared dashboard visual system"
```

### Task 2: Redesign The Popup As A Balanced Review Dashboard

**Files:**
- Modify: `src/popup/App.tsx`
- Modify: `src/popup/App.test.tsx`
- Test: `src/popup/App.test.tsx`

- [ ] **Step 1: Write the failing test**

Extend `src/popup/App.test.tsx` with layout and behavior assertions for the redesigned popup:

```tsx
expect(await screen.findByTestId('popup-header')).toBeInTheDocument();
expect(screen.getByTestId('popup-summary-card')).toHaveTextContent('Two Sum - LeetCode');
expect(screen.getByTestId('popup-status-chip')).toHaveTextContent('New');
expect(screen.getByTestId('popup-actions-card')).toBeInTheDocument();
expect(screen.getByRole('button', { name: 'Open Review List' })).toBeInTheDocument();
```

For the graded state:

```tsx
expect(await screen.findByText(/^Due (in|now)/)).toBeInTheDocument();
expect(screen.getByText(/^Last reviewed:/)).toBeInTheDocument();
```

For the error state:

```tsx
expect(await screen.findByRole('alert')).toHaveTextContent('Unsupported URL protocol');
expect(screen.getByRole('button', { name: 'Open Review List' })).toBeInTheDocument();
```

These should fail until the popup is restructured into header, summary card, and actions card.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/popup/App.test.tsx`
Expected: FAIL with missing popup dashboard test ids or missing structured content.

- [ ] **Step 3: Write minimal implementation**

Update `src/popup/App.tsx` to use the shared dashboard classes and balanced layout. Use this structure:

```tsx
import { useEffect, useState } from 'react';
import type { FsrsGrade } from '../lib/types';
import type { ActivePageState } from './popup-state';
import { loadActivePageState, submitReview } from './popup-state';

const GRADES: Array<{ grade: FsrsGrade; caption: string }> = [
  { grade: 'Again', caption: 'Needs full reset' },
  { grade: 'Hard', caption: 'Still unstable' },
  { grade: 'Good', caption: 'On track' },
  { grade: 'Easy', caption: 'Strong recall' },
];

export default function App() {
  const [pageState, setPageState] = useState<ActivePageState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadState() {
      setLoading(true);
      setError(null);

      try {
        const state = await loadActivePageState();

        if (!cancelled) {
          setPageState(state);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(getErrorMessage(cause));
          setPageState(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadState();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleReview(grade: FsrsGrade) {
    setLoading(true);
    setError(null);

    try {
      const state = await submitReview(grade);
      setPageState(state);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function handleOpenReviewList() {
    try {
      await chrome.runtime.openOptionsPage();
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }

  return (
    <main className="shell stack">
      <header className="dashboard-header" data-testid="popup-header">
        <div>
          <p className="eyebrow">FSRS Review</p>
          <h1 className="page-title">LC FSRS</h1>
        </div>
        <button
          className="ghost-button"
          type="button"
          disabled={loading}
          onClick={() => void handleOpenReviewList()}
        >
          Open Review List
        </button>
      </header>

      <section
        className="surface-card"
        data-testid="popup-summary-card"
        aria-label="Current page summary"
      >
        <p className="section-title">Current Page</p>
        {loading ? <p className="message">Loading current page…</p> : null}
        {error ? (
          <p className="message" data-tone="error" role="alert">
            {error}
          </p>
        ) : null}
        {pageState ? (
          <>
            <h2 className="page-title">{pageState.title}</h2>
            <span
              className="status-chip"
              data-status-tone={getStatusTone(pageState.status)}
              data-testid="popup-status-chip"
            >
              {pageState.status}
            </span>
            <div className="meta-list">
              <div className="meta-row">
                <span className="meta-label">URL</span>
                <span>{pageState.normalizedUrl}</span>
              </div>
              {pageState.lastReviewedAt ? (
                <div className="meta-row">
                  <span className="meta-label">Last reviewed</span>
                  <span>{pageState.lastReviewedAt}</span>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </section>

      <section
        className="surface-card"
        data-testid="popup-actions-card"
        aria-label="Review actions"
      >
        <p className="section-title">Grade Recall</p>
        <div className="grade-grid">
          {GRADES.map(({ grade, caption }) => (
            <button
              key={grade}
              className="grade-button"
              type="button"
              disabled={loading || pageState === null}
              onClick={() => void handleReview(grade)}
            >
              <span className="grade-label">{grade}</span>
              <span className="grade-caption">{caption}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}

function getStatusTone(status: string): 'due' | 'new' | 'upcoming' {
  if (status === 'New') return 'new';
  if (status === 'Due now') return 'due';
  return 'upcoming';
}

function getErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Unknown popup error';
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/popup/App.test.tsx`
Expected: PASS with the popup dashboard structure, navigation button, status chip, and error-state navigation all covered.

- [ ] **Step 5: Commit**

```bash
git add src/popup/App.tsx src/popup/App.test.tsx src/styles.css
git commit -m "feat: redesign popup as review dashboard"
```

### Task 3: Redesign The Review Page As A Structured Navigation Dashboard

**Files:**
- Modify: `src/review/App.tsx`
- Modify: `src/review/App.test.tsx`
- Modify: `src/review/history.test.tsx`
- Test: `src/review/App.test.tsx`
- Test: `src/review/history.test.tsx`

- [ ] **Step 1: Write the failing test**

Extend `src/review/App.test.tsx` to assert the redesigned structure:

```tsx
expect(await screen.findByTestId('review-header')).toBeInTheDocument();
expect(screen.getByTestId('due-card')).toBeInTheDocument();
expect(screen.getByTestId('upcoming-card')).toBeInTheDocument();
expect(screen.queryByRole('button', { name: 'Again' })).not.toBeInTheDocument();
```

Add queue-specific expectations:

```tsx
expect(screen.getByRole('link', { name: 'Two Sum' })).toHaveAttribute('target', '_blank');
expect(screen.getByTestId('due-card')).toHaveTextContent('Due');
expect(screen.getByTestId('upcoming-card')).toHaveTextContent('Upcoming');
```

Extend `src/review/history.test.tsx` to assert the recent-history card and table structure:

```tsx
expect(await screen.findByTestId('history-card')).toBeInTheDocument();
expect(screen.getByRole('columnheader', { name: 'Problem' })).toBeInTheDocument();
expect(screen.getByRole('columnheader', { name: 'Grade' })).toBeInTheDocument();
expect(screen.getByRole('columnheader', { name: 'Reviewed' })).toBeInTheDocument();
```

These tests should fail until the review page is restyled and restructured into dashboard cards.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/review/App.test.tsx src/review/history.test.tsx`
Expected: FAIL with missing review dashboard test ids or missing table/header structure.

- [ ] **Step 3: Write minimal implementation**

Update `src/review/App.tsx` to match the new visual system while preserving navigation-only behavior. Use this structure:

```tsx
import { useEffect, useState } from 'react';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { FsrsGrade, ReviewCard } from '../lib/types';

const cardStore = createCardStore();
const RECENT_HISTORY_LIMIT = 20;

export default function App() {
  const [dueCards, setDueCards] = useState<ReviewCard[]>([]);
  const [upcomingCards, setUpcomingCards] = useState<ReviewCard[]>([]);
  const [historyEntries, setHistoryEntries] = useState<ReviewHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadQueue() {
      setLoading(true);
      setError(null);

      try {
        const now = new Date();
        const allCards = Object.values(await cardStore.getAllCards());
        const sections = getReviewSections(allCards, now);

        if (!cancelled) {
          setDueCards(sections.dueCards);
          setUpcomingCards(sections.upcomingCards);
          setHistoryEntries(sections.historyEntries);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(getErrorMessage(cause));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadQueue();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="shell review-layout stack">
      <header className="dashboard-header" data-testid="review-header">
        <div>
          <p className="eyebrow">FSRS Review</p>
          <h1 className="page-title">Review Queue</h1>
        </div>
      </header>

      {loading ? <p className="message">Loading review queue…</p> : null}
      {error ? (
        <p className="message" data-tone="error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error ? (
        <>
          <QueueSection
            title="Due"
            testId="due-card"
            cards={dueCards}
            emptyMessage="No cards due right now."
          />
          <QueueSection
            title="Upcoming"
            testId="upcoming-card"
            cards={upcomingCards}
            emptyMessage="No upcoming cards."
          />
          <RecentHistorySection entries={historyEntries} />
        </>
      ) : null}
    </main>
  );
}

function QueueSection({
  title,
  testId,
  cards,
  emptyMessage,
}: {
  title: string;
  testId: string;
  cards: ReviewCard[];
  emptyMessage: string;
}) {
  return (
    <section className="surface-card" data-testid={testId}>
      <h2 className="section-title">{title}</h2>
      {cards.length === 0 ? (
        <p className="message">{emptyMessage}</p>
      ) : (
        <div className="queue-list">
          {cards.map((card) => (
            <article key={card.url} className="queue-row">
              <div>
                <a
                  className="queue-link"
                  href={card.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {card.title}
                </a>
              </div>
              <div className="queue-meta">
                {card.dueAt
                  ? formatDueStatus(new Date(card.dueAt).getTime())
                  : 'New'}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function RecentHistorySection({
  entries,
}: {
  entries: ReviewHistoryEntry[];
}) {
  return (
    <section className="surface-card" data-testid="history-card">
      <h2 className="section-title">Recent History</h2>
      {entries.length === 0 ? (
        <p className="message">No review history.</p>
      ) : (
        <table className="history-table">
          <thead>
            <tr>
              <th scope="col">Problem</th>
              <th scope="col">Grade</th>
              <th scope="col">Reviewed</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={`${entry.url}:${entry.reviewedAt}`}>
                <td>
                  <a
                    className="queue-link"
                    href={entry.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {entry.title}
                  </a>
                </td>
                <td>{entry.grade}</td>
                <td>{entry.reviewedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function getErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Unknown review page error';
}

interface ReviewHistoryEntry {
  url: string;
  title: string;
  grade: FsrsGrade;
  reviewedAt: string;
}

function getReviewSections(cards: ReviewCard[], now: Date): {
  dueCards: ReviewCard[];
  upcomingCards: ReviewCard[];
  historyEntries: ReviewHistoryEntry[];
} {
  return {
    dueCards: getDueCards(cards, now),
    upcomingCards: getUpcomingCards(cards, now),
    historyEntries: getRecentHistoryEntries(cards),
  };
}

function getDueCards(cards: ReviewCard[], now: Date): ReviewCard[] {
  return cards
    .filter((card) => card.dueAt !== null && new Date(card.dueAt) <= now)
    .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
}

function getUpcomingCards(cards: ReviewCard[], now: Date): ReviewCard[] {
  return cards
    .filter((card) => card.dueAt !== null && new Date(card.dueAt) > now)
    .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
}

function getRecentHistoryEntries(cards: ReviewCard[]): ReviewHistoryEntry[] {
  return cards
    .flatMap((card) =>
      card.history.map((entry) => ({
        url: card.url,
        title: card.title,
        grade: entry.grade,
        reviewedAt: entry.reviewedAt,
      })),
    )
    .sort(
      (left, right) =>
        new Date(right.reviewedAt).getTime() -
        new Date(left.reviewedAt).getTime(),
    )
    .slice(0, RECENT_HISTORY_LIMIT);
}

function compareDueAt(left: string | null, right: string | null): number {
  const leftTime = left ? new Date(left).getTime() : Number.POSITIVE_INFINITY;
  const rightTime = right ? new Date(right).getTime() : Number.POSITIVE_INFINITY;

  return leftTime - rightTime;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/review/App.test.tsx src/review/history.test.tsx`
Expected: PASS with the review dashboard structure, navigation-only behavior, due/upcoming cards, and history card/table structure.

- [ ] **Step 5: Commit**

```bash
git add src/review/App.tsx src/review/App.test.tsx src/review/history.test.tsx src/styles.css
git commit -m "feat: redesign review page dashboard"
```

### Task 4: Verify The Cohesive UX Pass

**Files:**
- Modify: `README.md`
- Test: `README.md`

- [ ] **Step 1: Write the failing test**

Add a UX note to the documentation expectation:

```md
## Interface

- Popup uses a clinical dashboard layout with current-page summary and grade actions
- Review page is navigation-only with Due, Upcoming, and Recent History cards
```

The task should be considered failing until README documents the redesigned interface and the full UI-focused test suite still passes.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/popup/App.test.tsx src/review/App.test.tsx src/review/history.test.tsx`
Expected: FAIL if the redesign work is incomplete or README has not been updated accordingly.

- [ ] **Step 3: Write minimal implementation**

Update `README.md` to document the redesigned interface:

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

## Interface

- Popup uses a clinical dashboard layout with current-page summary and grade actions
- Review page is navigation-only with Due, Upcoming, and Recent History cards
```

Make only the minimum fixes required so the redesigned popup and review page pass their tests cleanly.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/popup/App.test.tsx src/review/App.test.tsx src/review/history.test.tsx`
Expected: PASS with all popup/review redesign tests green.

- [ ] **Step 5: Commit**

```bash
git add README.md src/styles.css src/popup/App.tsx src/popup/App.test.tsx src/review/App.tsx src/review/App.test.tsx src/review/history.test.tsx
git commit -m "chore: verify extension dashboard redesign"
```
