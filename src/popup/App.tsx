import { useEffect, useState } from 'react';
import type { FsrsGrade } from '../lib/types';
import type { ActivePageState } from './popup-state';
import { loadActivePageState, submitReview } from './popup-state';

const GRADES: FsrsGrade[] = ['Again', 'Hard', 'Good', 'Easy'];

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
        className="surface-card stack"
        data-testid="popup-summary-card"
        aria-label="Current page summary"
      >
        <p className="section-title">Current Page</p>
        {loading ? <p className="message">Loading...</p> : null}
        {error ? (
          <p className="message" data-tone="error" role="alert">
            {error}
          </p>
        ) : null}
        {pageState ? (
          <>
            <h2 className="card-title">{pageState.title}</h2>
            <p>
              <span
                className="status-chip"
                data-status-tone={getStatusTone(pageState.status)}
              >
                {pageState.status}
              </span>
            </p>
            {pageState.lastReviewedAt ? (
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-label">Last reviewed:</span>
                  <span>{pageState.lastReviewedAt}</span>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      <section
        className="surface-card stack"
        data-testid="popup-actions-card"
        aria-label="Review actions"
      >
        <p className="section-title">Grade Recall</p>
        <div className="grade-grid">
          {GRADES.map((grade) => (
            <button
              key={grade}
              className="grade-button"
              type="button"
              disabled={loading || pageState === null}
              onClick={() => void handleReview(grade)}
            >
              {grade}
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
