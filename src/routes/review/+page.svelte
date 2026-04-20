<script lang="ts">
  import { onMount } from 'svelte';
  import { parseTagsInput } from '../../lib/metadata';
  import { createCardStore } from '../../lib/storage';
  import type { FsrsGrade, ReviewCard } from '../../lib/types';
  import { normalizeProblemUrl } from '../../lib/url';

  interface ReviewHistoryEntry {
    url: string;
    title: string;
    grade: FsrsGrade;
    reviewedAt: string;
  }

  interface QueueSection {
    title: string;
    description: string;
    countLabel: string;
    cards: ReviewCard[];
    testId: string;
    priority: 'overdue' | 'week' | 'later';
    tone: 'due' | 'week' | 'later';
  }

  const cardStore = createCardStore();
  const RECENT_HISTORY_LIMIT = 20;
  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

  let overdueCards: ReviewCard[] = [];
  let thisWeekCards: ReviewCard[] = [];
  let laterCards: ReviewCard[] = [];
  let historyEntries: ReviewHistoryEntry[] = [];
  let loading = true;
  let error: string | null = null;

  let editingUrl: string | null = null;
  let noteInput = '';
  let tagsInput = '';
  let removingUrl: string | null = null;
  let removeConfirmUrl: string | null = null;

  onMount(() => {
    void loadQueue();
  });

  async function loadQueue() {
    loading = true;
    error = null;

    try {
      const now = new Date();
      const allCards = Object.values(await cardStore.getAllCards());
      const sections = getReviewSections(allCards, now);

      overdueCards = sections.overdueCards;
      thisWeekCards = sections.thisWeekCards;
      laterCards = sections.laterCards;
      historyEntries = sections.historyEntries;
    } catch (cause) {
      error = getErrorMessage(cause);
    } finally {
      loading = false;
    }
  }

  function startEditingMetadata(card: ReviewCard) {
    editingUrl = card.url;
    noteInput = card.note;
    tagsInput = card.tags.map((tag) => `#${tag}`).join('');
  }

  function cancelEditingMetadata(card: ReviewCard) {
    editingUrl = null;
    noteInput = card.note;
    tagsInput = card.tags.map((tag) => `#${tag}`).join('');
  }

  async function saveMetadata(card: ReviewCard) {
    removingUrl = card.url;
    error = null;

    try {
      await cardStore.saveCard({
        ...card,
        note: noteInput,
        tags: parseTagsInput(tagsInput),
        updatedAt: new Date().toISOString(),
      });
      await loadQueue();
      editingUrl = null;
    } catch (cause) {
      error = getErrorMessage(cause);
    } finally {
      removingUrl = null;
    }
  }

  async function confirmRemove(url: string) {
    removingUrl = url;

    try {
      await cardStore.deleteCard(url);
      removeConfirmUrl = null;
      if (editingUrl === url) {
        editingUrl = null;
      }
      await loadQueue();
    } finally {
      removingUrl = null;
    }
  }

  function getErrorMessage(cause: unknown): string {
    return cause instanceof Error ? cause.message : 'Unknown review page error';
  }

  function getReviewSections(cards: ReviewCard[], now: Date) {
    return {
      overdueCards: getOverdueCards(cards, now),
      thisWeekCards: getThisWeekCards(cards, now),
      laterCards: getLaterCards(cards, now),
      historyEntries: getRecentHistoryEntries(cards),
    };
  }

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
        if (!card.dueAt) {
          return false;
        }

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
          new Date(right.reviewedAt).getTime() - new Date(left.reviewedAt).getTime(),
      )
      .slice(0, RECENT_HISTORY_LIMIT);
  }

  function compareDueAt(left: string | null, right: string | null) {
    const leftTime = left ? new Date(left).getTime() : Number.POSITIVE_INFINITY;
    const rightTime = right ? new Date(right).getTime() : Number.POSITIVE_INFINITY;

    return leftTime - rightTime;
  }

  function getLastGrade(card: ReviewCard) {
    return card.history.at(-1)?.grade ?? null;
  }

  function formatDifficulty(difficulty: number | null) {
    return difficulty == null ? null : difficulty.toFixed(2);
  }

  function getQueueSections(): QueueSection[] {
    return [
      {
        title: 'Overdue',
        description: 'Already due and needs attention first.',
        countLabel: 'Needs attention now.',
        cards: overdueCards,
        testId: 'overdue-card',
        priority: 'overdue',
        tone: 'due',
      },
      {
        title: 'Due This Week',
        description: 'Coming due within the next 7 days.',
        countLabel: 'Scheduled soon.',
        cards: thisWeekCards,
        testId: 'this-week-card',
        priority: 'week',
        tone: 'week',
      },
      {
        title: 'Later',
        description: 'Safe to defer beyond this week.',
        countLabel: 'Not urgent yet.',
        cards: laterCards,
        testId: 'later-card',
        priority: 'later',
        tone: 'later',
      },
    ];
  }

  function getCardHref(url: string) {
    return normalizeProblemUrl(url);
  }

  function formatQueueBadge(dueAt: string | null, nowMs = Date.now()) {
    if (!dueAt) {
      return '';
    }

    const diff = new Date(dueAt).getTime() - nowMs;
    if (diff <= 0) {
      return 'Due now';
    }

    const days = Math.ceil(diff / (24 * 60 * 60 * 1000));
    if (days === 1) {
      return 'Tomorrow';
    }
    if (days < 7) {
      return `In ${days}d`;
    }
    if (days < 14) {
      return 'Next week';
    }

    return `In ${days}d`;
  }
</script>

<main class="shell stack review-layout">
  <header class="dashboard-header" data-testid="review-header">
    <div class="brand-block">
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title">Review Queue</h1>
      <p class="header-copy">Monitor what is due, what is coming up, and what changed most recently.</p>
    </div>
  </header>

  {#if loading}
    <div class="surface-card empty-state">
      <p class="message">Loading...</p>
    </div>
  {/if}
  {#if error}
    <div class="surface-card empty-state alert-panel">
      <p class="message" data-tone="error" role="alert">{error}</p>
    </div>
  {/if}

  {#if !loading && !error}
    <section class="summary-grid" aria-label="Queue summary">
      <article class="surface-card stat-card">
        <p class="section-title">Overdue</p>
        <p class="stat-value">{overdueCards.length}</p>
        <p class="section-copy">Needs attention now.</p>
      </article>
      <article class="surface-card stat-card">
        <p class="section-title">This Week</p>
        <p class="stat-value">{thisWeekCards.length}</p>
        <p class="section-copy">Coming due within 7 days.</p>
      </article>
      <article class="surface-card stat-card">
        <p class="section-title">Later</p>
        <p class="stat-value">{laterCards.length}</p>
        <p class="section-copy">Can wait beyond this week.</p>
      </article>
    </section>
  {/if}

  {#each getQueueSections() as section (section.testId)}
    <section
      class={`surface-card stack queue-section ${section.priority === 'overdue' ? 'queue-section--primary' : ''}`}
      data-testid={section.testId}
      aria-labelledby={`${section.testId}-heading`}
    >
      <div class="card-heading">
        <div>
          <h2 id={`${section.testId}-heading`} class="section-title">{section.title}</h2>
          <p class="section-copy">{section.description}</p>
        </div>
        {#if !loading && !error}
          <span class="status-chip" data-status-tone={section.tone}>{section.cards.length}</span>
        {/if}
      </div>
      {#if !loading && !error}
        {#if section.cards.length === 0}
          <div class="empty-state">
            <p class="message">No cards.</p>
          </div>
        {:else}
          <ul class="queue-list queue-list--grid">
            {#each section.cards as card (card.url)}
              <li class="queue-row queue-card" data-priority={section.priority}>
                <a
                  class="queue-card-link"
                  href={getCardHref(card.url)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <div class="queue-card-main">
                    <div class="stack queue-card-copy">
                      <p class="queue-card-title">{card.title}</p>
                      <p class="url-line">{getCardHref(card.url)}</p>
                      {#if getLastGrade(card) || formatDifficulty(card.difficulty)}
                        <div class="queue-inline-meta">
                          {#if getLastGrade(card)}
                            <span class="meta-line queue-meta-chip">{`Last grade: ${getLastGrade(card)}`}</span>
                          {/if}
                          {#if formatDifficulty(card.difficulty)}
                            <span class="meta-line queue-meta-chip">{`Difficulty: ${formatDifficulty(card.difficulty)}`}</span>
                          {/if}
                        </div>
                      {/if}
                      {#if card.tags.length > 0}
                        <div class="tag-list">
                          {#each card.tags as tag (tag)}
                            <span class="status-chip" data-status-tone="new">{tag}</span>
                          {/each}
                        </div>
                      {/if}
                    </div>
                    {#if card.dueAt}
                      <div class="queue-card-status">
                        <span class="queue-badge" data-status-tone={section.tone}>
                          {formatQueueBadge(card.dueAt)}
                        </span>
                      </div>
                    {/if}
                  </div>
                </a>
                <div class="queue-actions stack">
                  <div class="toolbar-row">
                    {#if removeConfirmUrl === card.url}
                      <div class="danger-panel stack">
                        <p class="message" data-tone="error">Remove this page permanently?</p>
                        <div class="toolbar-row">
                          <button
                            class="ghost-button danger-button"
                            type="button"
                            disabled={removingUrl === card.url}
                            on:click={() => void confirmRemove(card.url)}
                          >
                            Confirm remove
                          </button>
                          <button
                            class="ghost-button"
                            type="button"
                            disabled={removingUrl === card.url}
                            on:click={() => {
                              removeConfirmUrl = null;
                            }}
                          >
                            Cancel remove
                          </button>
                        </div>
                      </div>
                    {:else}
                      <button
                        class="ghost-button danger-button"
                        type="button"
                        aria-label={`Remove ${card.title} from queue`}
                        on:click={() => {
                          removeConfirmUrl = card.url;
                        }}
                      >
                        Remove
                      </button>
                    {/if}
                    {#if editingUrl === card.url}
                      <div class="metadata-editor metadata-editor--active stack" data-testid="metadata-editor">
                        <div class="metadata-editor-header">
                          <p class="metadata-editor-title">Edit Metadata</p>
                          <p class="metadata-editor-copy">Tighten notes and tags without leaving the queue.</p>
                        </div>
                        <label class="stack field-group">
                          <span class="meta-label">{`Note for ${card.title}`}</span>
                          <textarea
                            aria-label={`Note for ${card.title}`}
                            bind:value={noteInput}
                          ></textarea>
                        </label>
                        <label class="stack field-group">
                          <span class="meta-label">{`Tags for ${card.title}`}</span>
                          <input
                            aria-label={`Tags for ${card.title}`}
                            type="text"
                            bind:value={tagsInput}
                          />
                        </label>
                        <div class="toolbar-row metadata-editor-actions">
                          <button
                            class="ghost-button ghost-button--primary"
                            type="button"
                            aria-label={`Save metadata for ${card.title}`}
                            disabled={removingUrl === card.url}
                            on:click={() => void saveMetadata(card)}
                          >
                            Save metadata
                          </button>
                          <button
                            class="ghost-button"
                            type="button"
                            disabled={removingUrl === card.url}
                            on:click={() => cancelEditingMetadata(card)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    {:else}
                      <button
                        class="ghost-button"
                        type="button"
                        aria-label={`Edit metadata for ${card.title}`}
                        on:click={() => startEditingMetadata(card)}
                      >
                        Edit metadata
                      </button>
                    {/if}
                  </div>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
    </section>
  {/each}

  {#if !loading && !error}
    <section
      class="surface-card stack history-section"
      data-testid="history-card"
      aria-labelledby="recent-history-heading"
    >
      <div class="card-heading">
        <div>
          <h2 id="recent-history-heading" class="section-title">Recent History</h2>
          <p class="section-copy">A compact audit trail of the latest recorded review events.</p>
        </div>
      </div>
      {#if historyEntries.length === 0}
        <div class="empty-state">
          <p class="message">No review history.</p>
        </div>
      {:else}
        <table class="history-table">
          <thead>
            <tr>
              <th scope="col">Problem</th>
              <th scope="col">Grade</th>
              <th scope="col">Reviewed</th>
            </tr>
          </thead>
          <tbody>
            {#each historyEntries as entry (`${entry.url}:${entry.reviewedAt}`)}
              <tr>
                <td>
                  <a class="queue-link" href={entry.url} target="_blank" rel="noreferrer">
                    {entry.title}
                  </a>
                </td>
                <td>{entry.grade}</td>
                <td>{entry.reviewedAt}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>
  {/if}
</main>
