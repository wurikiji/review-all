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
    <div class="brand-block">
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title">LC FSRS</h1>
      <p class="header-copy">Grade the active problem, then keep the shortest notes that matter.</p>
    </div>
    <button
      class="ghost-button nav-button"
      type="button"
      on:click={() => void handleOpenReviewList()}
    >
      Open Review List
    </button>
  </header>

  <section
    class="surface-card hero-card"
    data-testid="popup-summary-card"
    aria-label="Current page summary"
  >
    <div class="card-heading">
      <div>
        <p class="section-title">Current Page</p>
        <p class="section-copy">Review state and page identity for the active tab.</p>
      </div>
    </div>
    {#if loading}
      <div class="empty-state">
        <p class="message">Loading current page...</p>
      </div>
    {/if}
    {#if error}
      <div class="empty-state alert-panel">
        <p class="message" data-tone="error" role="alert">{error}</p>
      </div>
    {/if}
    {#if pageState}
      <div class="hero-grid">
        <div class="hero-main stack">
          <div class="stack">
            <h2 class="card-title page-focus-title">{pageState.title}</h2>
            <p class="url-line">{pageState.normalizedUrl}</p>
          </div>
          <div class="meta-pair-grid">
            <div class="meta-block">
              <span class="meta-label">Status</span>
              <span
                class="status-chip"
                data-status-tone={getStatusTone(pageState.status)}
                data-testid="popup-status-chip"
              >
                {pageState.status}
              </span>
            </div>
            <div class="meta-block">
              <span class="meta-label">Last reviewed</span>
              <span class="meta-value">
                {pageState.lastReviewedAt ?? 'Not reviewed yet'}
              </span>
            </div>
          </div>
        </div>
        <div class="hero-side stack">
          <div class="info-panel">
            <span class="meta-label">Queue State</span>
            <p class="panel-copy">
              {pageState.isStored
                ? 'This page is already tracked and ready for another judgment.'
                : 'This page will enter the queue after you choose its first grade.'}
            </p>
          </div>
        </div>
      </div>
    {/if}
  </section>

  <section
    class="surface-card action-card"
    data-testid="popup-actions-card"
    aria-label="Review actions"
  >
    <div class="card-heading">
      <div>
        <p class="section-title">Grade Recall</p>
        <p class="section-copy">Pick the judgment that best matches how recall felt right now.</p>
      </div>
    </div>
    <div class="grade-grid">
      {#each GRADES as item (item.grade)}
        <button
          aria-label={item.grade}
          class="grade-button"
          data-grade={item.grade.toLowerCase()}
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

  {#if pageState}
    <section class="surface-card tools-card" aria-label="Metadata and queue tools">
      <div class="card-heading">
        <div>
          <p class="section-title">Metadata</p>
          <p class="section-copy">Keep short notes and tags attached to this page.</p>
        </div>
      </div>
      <div class="stack" aria-label="Metadata editor">
        <label class="stack field-group">
          <span class="meta-label">Note</span>
          <textarea aria-label="Note" bind:value={noteInput}></textarea>
        </label>
        <label class="stack field-group">
          <span class="meta-label">Tags</span>
          <input aria-label="Tags" type="text" bind:value={tagsInput} />
        </label>
        <div class="toolbar-row">
          <button
            class="ghost-button"
            type="button"
            disabled={loading}
            on:click={() => void handleSaveMetadata()}
          >
            Save metadata
          </button>
        </div>
      </div>

      {#if pageState.samePageCandidates.length > 0}
        <div class="notice-panel stack">
          <div class="card-heading">
            <div>
              <p class="section-title">Possible same page</p>
              <p class="section-copy">Existing saved pages share this prefix. Keep one card when appropriate.</p>
            </div>
          </div>
          {#each pageState.samePageCandidates as candidate (candidate.url)}
            <div class="candidate-row">
              <div class="stack">
                <p class="candidate-title">{candidate.title}</p>
                <p class="candidate-url">{candidate.url}</p>
              </div>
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
        <div class="danger-panel stack">
          {#if confirmingRemoval}
            <div class="stack">
              <p class="message" data-tone="error">Remove this page permanently?</p>
              <div class="toolbar-row">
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
                  class="ghost-button danger-button"
                  type="button"
                  disabled={loading}
                  on:click={() => void handleRemove()}
                >
                  Confirm remove
                </button>
              </div>
            </div>
          {:else}
            <div class="toolbar-row">
              <button
                class="ghost-button danger-button"
                type="button"
                disabled={loading}
                on:click={() => {
                  confirmingRemoval = true;
                }}
              >
                Remove from queue
              </button>
            </div>
          {/if}
        </div>
      {/if}
    </section>
  {/if}
</main>
