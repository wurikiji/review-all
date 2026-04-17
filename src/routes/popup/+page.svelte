<script lang="ts">
  import { onMount } from 'svelte';
  import { createCardStore } from '../../lib/storage';
  import type { FsrsGrade } from '../../lib/types';
  import type { ActivePageState } from '../../popup/popup-state';
  import {
    loadActivePageState,
    saveActivePageMetadata,
    submitReview,
    useSamePageCandidate,
  } from '../../popup/popup-state';

  const GRADES: Array<{ grade: FsrsGrade; caption: string }> = [
    { grade: 'Again', caption: 'Needs full reset' },
    { grade: 'Hard', caption: 'Still unstable' },
    { grade: 'Good', caption: 'On track' },
    { grade: 'Easy', caption: 'Strong recall' },
  ];

  const cardStore = createCardStore();

  let pageState: ActivePageState | null = null;
  let loading = true;
  let error: string | null = null;
  let confirmingRemoval = false;
  let reviewLocked = false;
  let noteInput = '';
  let tagsInput = '';

  onMount(() => {
    void loadState();
  });

  async function loadState() {
    loading = true;
    error = null;

    try {
      const state = await loadActivePageState();
      pageState = state;
      confirmingRemoval = false;
      reviewLocked = false;
      syncMetadataInputs(state);
    } catch (cause) {
      error = getErrorMessage(cause);
      pageState = null;
      syncMetadataInputs(null);
    } finally {
      loading = false;
    }
  }

  async function handleReview(grade: FsrsGrade) {
    loading = true;
    error = null;

    try {
      const state = await submitReview(grade, pageState?.normalizedUrl);
      pageState = state;
      confirmingRemoval = false;
      reviewLocked = true;
      syncMetadataInputs(state);
    } catch (cause) {
      error = getErrorMessage(cause);
    } finally {
      loading = false;
    }
  }

  async function handleSaveMetadata() {
    loading = true;
    error = null;

    try {
      const state = await saveActivePageMetadata(
        noteInput,
        tagsInput,
        pageState?.normalizedUrl,
      );
      pageState = state;
      confirmingRemoval = false;
      syncMetadataInputs(state);
    } catch (cause) {
      error = getErrorMessage(cause);
    } finally {
      loading = false;
    }
  }

  async function handleUseSameCard(url: string) {
    loading = true;
    error = null;

    try {
      const state = await useSamePageCandidate(url);
      pageState = state;
      confirmingRemoval = false;
      syncMetadataInputs(state);
    } catch (cause) {
      error = getErrorMessage(cause);
    } finally {
      loading = false;
    }
  }

  async function handleRemove() {
    if (pageState === null) {
      return;
    }

    loading = true;
    error = null;

    try {
      await cardStore.deleteCard(pageState.normalizedUrl);
      const state = await loadActivePageState();
      pageState = state;
      confirmingRemoval = false;
      reviewLocked = false;
      syncMetadataInputs(state);
    } catch (cause) {
      error = getErrorMessage(cause);
    } finally {
      loading = false;
    }
  }

  async function handleOpenReviewList() {
    try {
      await chrome.runtime.openOptionsPage();
    } catch (cause) {
      error = getErrorMessage(cause);
    }
  }

  function syncMetadataInputs(state: ActivePageState | null) {
    noteInput = state?.note ?? '';
    tagsInput = state ? state.tags.map((tag) => `#${tag}`).join('') : '';
  }

  function getStatusTone(status: string): 'due' | 'new' | 'upcoming' {
    if (status === 'New') {
      return 'new';
    }

    if (status === 'Due now') {
      return 'due';
    }

    return 'upcoming';
  }

  function getErrorMessage(cause: unknown): string {
    return cause instanceof Error ? cause.message : 'Unknown popup error';
  }
</script>

<main class="shell stack">
  <header class="dashboard-header" data-testid="popup-header">
    <div>
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title">LC FSRS</h1>
    </div>
    <button
      class="ghost-button"
      type="button"
      on:click={() => void handleOpenReviewList()}
    >
      Open Review List
    </button>
  </header>

  <section
    class="surface-card"
    data-testid="popup-summary-card"
    aria-label="Current page summary"
  >
    <p class="section-title">Current Page</p>
    {#if loading}
      <p class="message">Loading current page...</p>
    {/if}
    {#if error}
      <p class="message" data-tone="error" role="alert">{error}</p>
    {/if}
    {#if pageState}
      <h2 class="page-title">{pageState.title}</h2>
      <span
        class="status-chip"
        data-status-tone={getStatusTone(pageState.status)}
        data-testid="popup-status-chip"
      >
        {pageState.status}
      </span>
      <div class="meta-list">
        <div class="meta-row">
          <span class="meta-label">URL</span>
          <span>{pageState.normalizedUrl}</span>
        </div>
        {#if pageState.lastReviewedAt}
          <div class="meta-row">
            <span class="meta-label">Last reviewed:</span>
            <span>{pageState.lastReviewedAt}</span>
          </div>
        {/if}
      </div>
      <div class="stack" aria-label="Metadata editor">
        <label class="stack">
          <span class="meta-label">Note</span>
          <textarea aria-label="Note" bind:value={noteInput}></textarea>
        </label>
        <label class="stack">
          <span class="meta-label">Tags</span>
          <input aria-label="Tags" type="text" bind:value={tagsInput} />
        </label>
        <button
          class="ghost-button"
          type="button"
          disabled={loading}
          on:click={() => void handleSaveMetadata()}
        >
          Save metadata
        </button>
      </div>
      {#if pageState.samePageCandidates.length > 0}
        <div class="stack">
          <p class="section-title">Possible same page</p>
          {#each pageState.samePageCandidates as candidate (candidate.url)}
            <div class="surface-card stack">
              <p>{candidate.title}</p>
              <p>{candidate.url}</p>
              <button
                class="ghost-button"
                type="button"
                disabled={loading}
                on:click={() => void handleUseSameCard(candidate.url)}
              >
                {`Use same card for ${candidate.title}`}
              </button>
            </div>
          {/each}
        </div>
      {/if}
      {#if pageState.isStored}
        {#if confirmingRemoval}
          <div class="stack">
            <p class="message" data-tone="error">Remove this page permanently?</p>
            <div class="stack">
              <button
                class="ghost-button"
                type="button"
                disabled={loading}
                on:click={() => {
                  confirmingRemoval = false;
                }}
              >
                Cancel remove
              </button>
              <button
                class="ghost-button"
                type="button"
                disabled={loading}
                on:click={() => void handleRemove()}
              >
                Confirm remove
              </button>
            </div>
          </div>
        {:else}
          <button
            class="ghost-button"
            type="button"
            disabled={loading}
            on:click={() => {
              confirmingRemoval = true;
            }}
          >
            Remove from queue
          </button>
        {/if}
      {/if}
    {/if}
  </section>

  <section
    class="surface-card"
    data-testid="popup-actions-card"
    aria-label="Review actions"
  >
    <p class="section-title">Grade Recall</p>
    <div class="grade-grid">
      {#each GRADES as item (item.grade)}
        <button
          aria-label={item.grade}
          class="grade-button"
          type="button"
          disabled={loading || reviewLocked || pageState === null}
          on:click={() => void handleReview(item.grade)}
        >
          <span class="grade-label">{item.grade}</span>
          <span class="grade-caption">{item.caption}</span>
        </button>
      {/each}
    </div>
  </section>
</main>
