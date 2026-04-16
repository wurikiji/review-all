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
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadQueue() {
      setLoading(true);
      setError(null);

      try {
        const now = new Date();
        const allCards = Object.values(await cardStore.getAllCards());
        const { dueCards, upcomingCards, historyEntries } = getReviewSections(
          allCards,
          now,
        );

        if (!cancelled) {
          setDueCards(dueCards);
          setUpcomingCards(upcomingCards);
          setHistoryEntries(historyEntries);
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
  }, [reloadToken]);

  async function handleRemove(url: string) {
    setError(null);

    try {
      await cardStore.deleteCard(url);
      setReloadToken((value) => value + 1);
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }

  return (
    <main className="shell stack review-layout">
      <header className="dashboard-header" data-testid="review-header">
        <div>
          <p className="eyebrow">FSRS Review</p>
          <h1 className="page-title">Review Queue</h1>
        </div>
      </header>

      {loading ? <p className="message">Loading...</p> : null}
      {error ? <p className="message" data-tone="error" role="alert">{error}</p> : null}
      <QueueSection
        title="Due"
        testId="due-card"
        cards={dueCards}
        isReady={!loading && !error}
        onRemove={handleRemove}
      />
      <QueueSection
        title="Upcoming"
        testId="upcoming-card"
        cards={upcomingCards}
        isReady={!loading && !error}
        onRemove={handleRemove}
      />
      {!loading && !error ? (
        <>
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
  isReady,
  onRemove,
}: {
  title: string;
  testId: string;
  cards: ReviewCard[];
  isReady: boolean;
  onRemove: (url: string) => Promise<void>;
}) {
  return (
    <section
      className="surface-card stack"
      data-testid={testId}
      aria-labelledby={`${title.toLowerCase()}-heading`}
    >
      <h2 id={`${title.toLowerCase()}-heading`} className="section-title">
        {title}
      </h2>
      {!isReady ? null : cards.length === 0 ? (
        <p className="message">No cards.</p>
      ) : (
        <ul className="queue-list">
          {cards.map((card) => (
            <QueueRow key={card.url} card={card} onRemove={onRemove} />
          ))}
        </ul>
      )}
    </section>
  );
}

function QueueRow({
  card,
  onRemove,
}: {
  card: ReviewCard;
  onRemove: (url: string) => Promise<void>;
}) {
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  async function handleConfirmRemove() {
    setIsRemoving(true);

    try {
      await onRemove(card.url);
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <li className="queue-row">
      <div>
        <a
          className="queue-link"
          href={card.url}
          target="_blank"
          rel="noreferrer"
        >
          {card.title}
        </a>
        <div>{card.url}</div>
        {card.dueAt ? (
          <span className="queue-meta">
            {formatDueStatus(new Date(card.dueAt).getTime())}
          </span>
        ) : null}
      </div>
      {isConfirmingRemove ? (
        <div>
          <p className="message" data-tone="error">
            Remove this page permanently?
          </p>
          <div>
            <button type="button" onClick={handleConfirmRemove} disabled={isRemoving}>
              Confirm remove
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingRemove(false)}
              disabled={isRemoving}
            >
              Cancel remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label={`Remove ${card.title} from queue`}
          onClick={() => setIsConfirmingRemove(true)}
        >
          Remove
        </button>
      )}
    </li>
  );
}

function RecentHistorySection({
  entries,
}: {
  entries: ReviewHistoryEntry[];
}) {
  return (
    <section
      className="surface-card stack"
      data-testid="history-card"
      aria-labelledby="recent-history-heading"
    >
      <h2 id="recent-history-heading" className="section-title">
        Recent History
      </h2>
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
                  <a className="queue-link" href={entry.url} target="_blank" rel="noreferrer">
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
        new Date(right.reviewedAt).getTime() - new Date(left.reviewedAt).getTime(),
    )
    .slice(0, RECENT_HISTORY_LIMIT);
}

function compareDueAt(left: string | null, right: string | null): number {
  const leftTime = left ? new Date(left).getTime() : Number.POSITIVE_INFINITY;
  const rightTime = right ? new Date(right).getTime() : Number.POSITIVE_INFINITY;

  return leftTime - rightTime;
}
