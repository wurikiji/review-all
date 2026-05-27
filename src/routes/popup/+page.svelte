<script lang="ts">
  import { onMount } from 'svelte';
  import type { FsrsGrade } from '../../lib/types';
  import type { ActivePageState } from '../../popup/popup-state';
  import { loadActivePageState, saveActivePageMetadata, submitReview } from '../../popup/popup-state';

  const GRADES: Array<{ grade: FsrsGrade; label: string }> = [
    { grade: 'Again', label: 'Hell' },
    { grade: 'Hard', label: 'Hard' },
    { grade: 'Good', label: 'Good' },
    { grade: 'Easy', label: 'Easy' },
  ];

  let pageState: ActivePageState | null = null;
  let loading = true;
  let error: string | null = null;
  let reviewLocked = false;
  let showMetadataEditor = false;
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
      reviewLocked = false;
      showMetadataEditor = false;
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
      showMetadataEditor = false;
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

  function getErrorMessage(cause: unknown): string {
    return cause instanceof Error ? cause.message : 'Unknown popup error';
  }
</script>

<main class="shell stack popup-layout" data-testid="popup-shell">
  <header class="dashboard-header" data-testid="popup-header">
    <div class="brand-block popup-brand">
      <p class="eyebrow">FSRS Review</p>
      <h1 class="page-title popup-title">LC FSRS</h1>
    </div>
    <button
      class="ghost-button nav-button"
      type="button"
      on:click={() => void handleOpenReviewList()}
    >
      Open Review List
    </button>
  </header>

  <section class="surface-card action-card popup-compact-shell" data-testid="popup-actions-card">
    {#if loading}
      <div class="empty-state">
        <p class="message">Loading page...</p>
      </div>
    {/if}
    {#if error}
      <div class="empty-state alert-panel">
        <p class="message" data-tone="error" role="alert">{error}</p>
      </div>
    {/if}
    {#if pageState && !error}
      <div class="popup-shell stack">
        <div class="grade-grid popup-grade-grid">
          {#each GRADES as item (item.grade)}
            <button
              aria-label={item.label}
              class="grade-button popup-grade-button"
              data-grade={item.grade.toLowerCase()}
              type="button"
              disabled={loading || reviewLocked || pageState === null}
              on:click={() => void handleReview(item.grade)}
            >
              <span class="grade-label">{item.label}</span>
            </button>
          {/each}
        </div>

        <div class="popup-toolbar popup-toolbar--single">
          <button
            class="ghost-button"
            type="button"
            on:click={() => {
              showMetadataEditor = !showMetadataEditor;
            }}
          >
            {showMetadataEditor ? 'Hide note and tags' : 'Add note and tags'}
          </button>
        </div>

        {#if showMetadataEditor}
          <div class="popup-metadata-panel stack" data-testid="popup-metadata-panel">
            <label class="stack field-group">
              <span class="meta-label">Note</span>
              <textarea aria-label="Note" bind:value={noteInput} maxlength="160"></textarea>
            </label>
            <label class="stack field-group">
              <span class="meta-label">Tags</span>
              <input aria-label="Tags" type="text" bind:value={tagsInput} />
            </label>
            <div class="popup-metadata-actions">
              <button
                class="ghost-button ghost-button--primary"
                type="button"
                disabled={loading}
                on:click={() => void handleSaveMetadata()}
              >
                Save metadata
              </button>
            </div>
          </div>
        {/if}
      </div>
    {/if}
  </section>
</main>
