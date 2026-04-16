import { useEffect, useState } from 'react';
import type { FsrsGrade } from '../lib/types';
import { createCardStore } from '../lib/storage';
import type { ActivePageState } from './popup-state';
import { loadActivePageState, submitReview } from './popup-state';

const GRADES: Array<{ grade: FsrsGrade; caption: string }> = [
  { grade: 'Again', caption: 'Needs full reset' },
  { grade: 'Hard', caption: 'Still unstable' },
  { grade: 'Good', caption: 'On track' },
  { grade: 'Easy', caption: 'Strong recall' },
];

const cardStore = createCardStore();

export default function App() {
  const [pageState, setPageState] = useState<ActivePageState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadState() {
      setLoading(true);
      setError(null);

      try {
        const state = await loadActivePageState();

        if (!cancelled) {
          setPageState(state);
          setConfirmingRemoval(false);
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
      setConfirmingRemoval(false);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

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
        {loading ? <p className="message">Loading current page...</p> : null}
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
                <span className="meta-label">Last reviewed:</span>
                <span>{pageState.lastReviewedAt}</span>
              </div>
            ) : null}
          </div>
          {pageState.status !== 'New' ? (
            confirmingRemoval ? (
              <div className="stack">
                <p className="message" data-tone="error">
                  Remove this page permanently?
                </p>
                <div className="button-row">
                  <button
                    className="ghost-button"
                    type="button"
                    disabled={loading}
                    onClick={() => setConfirmingRemoval(false)}
                  >
                    Cancel remove
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    disabled={loading}
                    onClick={() => void handleRemove()}
                  >
                    Confirm remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="ghost-button"
                type="button"
                disabled={loading}
                onClick={() => setConfirmingRemoval(true)}
              >
                Remove from queue
              </button>
            )
          ) : null}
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
              aria-label={grade}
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
