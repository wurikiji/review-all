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
    <main className="shell">
      <h1>LC FSRS</h1>
      {loading ? <p>Loading...</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {pageState ? (
        <>
          <h2>{pageState.title}</h2>
          <p>{pageState.status}</p>
          {pageState.lastReviewedAt ? (
            <p>Last reviewed: {pageState.lastReviewedAt}</p>
          ) : null}
          <div>
            {GRADES.map((grade) => (
              <button
                key={grade}
                type="button"
                disabled={loading}
                onClick={() => void handleReview(grade)}
              >
                {grade}
              </button>
            ))}
          </div>
          <p>
            <button type="button" disabled={loading} onClick={() => void handleOpenReviewList()}>
              Open Review List
            </button>
          </p>
        </>
      ) : null}
    </main>
  );
}

function getErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Unknown popup error';
}
