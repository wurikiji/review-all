# Review Queue Priority Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the review queue into compact, priority-driven sections with stronger due-state emphasis and clickable card bodies.

**Architecture:** Keep the work local to the review route and shared stylesheet. Replace the current due/upcoming split with time-window grouping, then refactor the queue card markup so the content area is the primary link target while action buttons remain isolated controls.

**Tech Stack:** SvelteKit, Svelte 5, TypeScript, Testing Library, Vitest, shared CSS in `src/styles.css`

---

### Task 1: Lock the New Queue Behavior in Tests

**Files:**
- Modify: `src/routes/review/review-behavior.test.ts`
- Test: `src/routes/review/review-behavior.test.ts`

- [ ] **Step 1: Write failing tests for section grouping and compact card metadata**

Add tests that seed cards across three due windows and assert:

```ts
expect(screen.getByRole('heading', { name: 'Overdue' })).toBeInTheDocument();
expect(screen.getByRole('heading', { name: 'Due This Week' })).toBeInTheDocument();
expect(screen.getByRole('heading', { name: 'Later' })).toBeInTheDocument();
expect(within(overdueSection).getByText('Last grade: Good')).toBeInTheDocument();
expect(within(overdueSection).getByText('Difficulty: 5.43')).toBeInTheDocument();
```

- [ ] **Step 2: Run the focused review-page test file and verify it fails**

Run: `npm test -- src/routes/review/review-behavior.test.ts`
Expected: FAIL because the page still renders `Due` / `Upcoming` sections and old card layout.

- [ ] **Step 3: Add a focused interaction test for clickable card bodies**

Add a test that clicks the card body link target and verifies it points at the normalized URL, while `Remove` and `Edit metadata` still render as independent controls.

- [ ] **Step 4: Re-run the focused review-page test file**

Run: `npm test -- src/routes/review/review-behavior.test.ts`
Expected: FAIL for the new behavior assertions only.

### Task 2: Rebuild the Review Route Section Model and Card Markup

**Files:**
- Modify: `src/routes/review/+page.svelte`
- Test: `src/routes/review/review-behavior.test.ts`

- [ ] **Step 1: Replace the queue grouping helpers**

Introduce three buckets in `getReviewSections()`:

```ts
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function getOverdueCards(cards: ReviewCard[], now: Date) {
  return cards
    .filter((card) => card.dueAt !== null && new Date(card.dueAt).getTime() <= now.getTime())
    .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
}

function getThisWeekCards(cards: ReviewCard[], now: Date) {
  const nowMs = now.getTime();
  const weekEndMs = nowMs + WEEK_MS;

  return cards
    .filter((card) => {
      if (!card.dueAt) return false;
      const dueAtMs = new Date(card.dueAt).getTime();
      return dueAtMs > nowMs && dueAtMs <= weekEndMs;
    })
    .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
}

function getLaterCards(cards: ReviewCard[], now: Date) {
  const weekEndMs = now.getTime() + WEEK_MS;

  return cards
    .filter((card) => card.dueAt !== null && new Date(card.dueAt).getTime() > weekEndMs)
    .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
}
```

- [ ] **Step 2: Replace the current duplicated queue markup with a shared section pattern**

Render `Overdue`, `Due This Week`, and `Later` sections, each using the same compact card structure:

```svelte
<a class="queue-card-link" href={card.url} target="_blank" rel="noreferrer">
  <div class="queue-card-main">
    <div class="queue-card-copy">
      <p class="queue-card-title">{card.title}</p>
      <p class="url-line">{card.url}</p>
      <div class="queue-inline-meta">
        <span>Last grade: {getLastGrade(card)}</span>
        <span>Difficulty: {formatDifficulty(card.difficulty)}</span>
      </div>
      {#if card.tags.length > 0}
        <div class="tag-list">...</div>
      {/if}
    </div>
    <div class="queue-card-status">...</div>
  </div>
</a>
```

- [ ] **Step 3: Keep action buttons outside the primary link target**

Preserve the current remove confirmation and metadata editor, but place them in a sibling action column so button clicks do not trigger navigation.

- [ ] **Step 4: Update summary cards to match the new model**

Change the top summary labels and counts to `Overdue`, `This Week`, and `Later`.

- [ ] **Step 5: Run the focused review-page test file and verify the new route logic passes**

Run: `npm test -- src/routes/review/review-behavior.test.ts`
Expected: PASS

### Task 3: Redesign Queue Styling for Stronger Priority Scanning

**Files:**
- Modify: `src/styles.css`
- Test: `src/routes/review/review-route.test.ts`

- [ ] **Step 1: Tighten the queue card layout**

Update queue styles toward a flatter layout:

```css
.queue-list { gap: 10px; }
.queue-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  padding: 12px 14px;
}
.queue-card-link {
  display: block;
  text-decoration: none;
}
.queue-inline-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}
```

- [ ] **Step 2: Add stronger urgency styles**

Introduce section/card modifiers such as:

```css
.queue-card[data-priority="overdue"] { border-color: #e4a3ad; background: #fff6f7; }
.queue-card[data-priority="week"] { border-color: #d8c8a2; background: #fffaf1; }
.queue-card[data-priority="later"] { border-color: #dbe4ee; background: #f8fbfe; }
```

- [ ] **Step 3: Make due badges more legible**

Use a larger, higher-contrast badge treatment for overdue cards and a clearer neutral treatment for later cards. Keep mobile responsive behavior by stacking the action column below the card body at narrow widths.

- [ ] **Step 4: Run route-level review tests**

Run: `npm test -- src/routes/review/review-route.test.ts src/routes/review/review-behavior.test.ts`
Expected: PASS

### Task 4: Full Verification

**Files:**
- Modify: `src/routes/review/+page.svelte`
- Modify: `src/routes/review/review-behavior.test.ts`
- Modify: `src/styles.css`

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: PASS with all test files green.

- [ ] **Step 2: Review the diff for accidental scope creep**

Run: `git diff -- src/routes/review/+page.svelte src/routes/review/review-behavior.test.ts src/styles.css`
Expected: Only review queue layout, grouping, and styling changes.
