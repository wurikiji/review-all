<script lang="ts">
  import { onMount } from 'svelte';
  import { parseTagsInput } from '../../lib/metadata';
  import { createCardStore } from '../../lib/storage';
  import { formatDueStatus } from '../../lib/time';
  import type { FsrsGrade, ReviewCard } from '../../lib/types';

  interface ReviewHistoryEntry {
    url: string;
    title: string;
    grade: FsrsGrade;
    reviewedAt: string;
  }

  const cardStore = createCardStore();
  const RECENT_HISTORY_LIMIT = 20;

  let dueCards: ReviewCard[] = [];
  let upcomingCards: ReviewCard[] = [];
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

      dueCards = sections.dueCards;
      upcomingCards = sections.upcomingCards;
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
      dueCards: getDueCards(cards, now),
      upcomingCards: getUpcomingCards(cards, now),
      historyEntries: getRecentHistoryEntries(cards),
    };
  }

  function getDueCards(cards: ReviewCard[], now: Date) {
    return cards
      .filter((card) => card.dueAt !== null && new Date(card.dueAt) <= now)
      .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
  }

  function getUpcomingCards(cards: ReviewCard[], now: Date) {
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
          new Date(right.reviewedAt).getTime() - new Date(left.reviewedAt).getTime(),
      )
      .slice(0, RECENT_HISTORY_LIMIT);
  }

  function compareDueAt(left: string | null, right: string | null) {
    const leftTime = left ? new Date(left).getTime() : Number.POSITIVE_INFINITY;
    const rightTime = right ? new Date(right).getTime() : Number.POSITIVE_INFINITY;

    return leftTime - rightTime;
  }
</script>

<main class="shell stack review-layout">
  <header class="dashboard-header" data-testid="review-header">
    <div>
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title">Review Queue</h1>
    </div>
  </header>

  {#if loading}
    <p class="message">Loading...</p>
  {/if}
  {#if error}
    <p class="message" data-tone="error" role="alert">{error}</p>
  {/if}

  <section
    class="surface-card stack"
    data-testid="due-card"
    aria-labelledby="due-heading"
  >
    <h2 id="due-heading" class="section-title">Due</h2>
    {#if !loading && !error}
      {#if dueCards.length === 0}
        <p class="message">No cards.</p>
      {:else}
        <ul class="queue-list">
          {#each dueCards as card (card.url)}
            <li class="queue-row stack">
              <div class="stack">
                <a class="queue-link" href={card.url} target="_blank" rel="noreferrer">
                  {card.title}
                </a>
                <div>{card.url}</div>
                {#if card.dueAt}
                  <span class="queue-meta">
                    {formatDueStatus(new Date(card.dueAt).getTime())}
                  </span>
                {/if}
                {#if card.tags.length > 0}
                  <div class="stack">
                    {#each card.tags as tag (tag)}
                      <span class="status-chip" data-status-tone="new">{tag}</span>
                    {/each}
                  </div>
                {/if}
              </div>

              {#if removeConfirmUrl === card.url}
                <div class="stack">
                  <p class="message" data-tone="error">Remove this page permanently?</p>
                  <div class="stack">
                    <button
                      class="ghost-button"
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
                  class="ghost-button"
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
                <div class="stack">
                  <label class="stack">
                    <span class="meta-label">{`Note for ${card.title}`}</span>
                    <textarea
                      aria-label={`Note for ${card.title}`}
                      bind:value={noteInput}
                    ></textarea>
                  </label>
                  <label class="stack">
                    <span class="meta-label">{`Tags for ${card.title}`}</span>
                    <input
                      aria-label={`Tags for ${card.title}`}
                      type="text"
                      bind:value={tagsInput}
                    />
                  </label>
                  <div class="stack">
                    <button
                      class="ghost-button"
                      type="button"
                      disabled={removingUrl === card.url}
                      on:click={() => void saveMetadata(card)}
                    >
                      {`Save metadata for ${card.title}`}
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
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <section
    class="surface-card stack"
    data-testid="upcoming-card"
    aria-labelledby="upcoming-heading"
  >
    <h2 id="upcoming-heading" class="section-title">Upcoming</h2>
    {#if !loading && !error}
      {#if upcomingCards.length === 0}
        <p class="message">No cards.</p>
      {:else}
        <ul class="queue-list">
          {#each upcomingCards as card (card.url)}
            <li class="queue-row stack">
              <div class="stack">
                <a class="queue-link" href={card.url} target="_blank" rel="noreferrer">
                  {card.title}
                </a>
                <div>{card.url}</div>
                {#if card.dueAt}
                  <span class="queue-meta">
                    {formatDueStatus(new Date(card.dueAt).getTime())}
                  </span>
                {/if}
                {#if card.tags.length > 0}
                  <div class="stack">
                    {#each card.tags as tag (tag)}
                      <span class="status-chip" data-status-tone="new">{tag}</span>
                    {/each}
                  </div>
                {/if}
              </div>

              {#if removeConfirmUrl === card.url}
                <div class="stack">
                  <p class="message" data-tone="error">Remove this page permanently?</p>
                  <div class="stack">
                    <button
                      class="ghost-button"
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
                  class="ghost-button"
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
                <div class="stack">
                  <label class="stack">
                    <span class="meta-label">{`Note for ${card.title}`}</span>
                    <textarea
                      aria-label={`Note for ${card.title}`}
                      bind:value={noteInput}
                    ></textarea>
                  </label>
                  <label class="stack">
                    <span class="meta-label">{`Tags for ${card.title}`}</span>
                    <input
                      aria-label={`Tags for ${card.title}`}
                      type="text"
                      bind:value={tagsInput}
                    />
                  </label>
                  <div class="stack">
                    <button
                      class="ghost-button"
                      type="button"
                      disabled={removingUrl === card.url}
                      on:click={() => void saveMetadata(card)}
                    >
                      {`Save metadata for ${card.title}`}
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
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  {#if !loading && !error}
    <section
      class="surface-card stack"
      data-testid="history-card"
      aria-labelledby="recent-history-heading"
    >
      <h2 id="recent-history-heading" class="section-title">Recent History</h2>
      {#if historyEntries.length === 0}
        <p class="message">No review history.</p>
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
