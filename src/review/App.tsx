import { useEffect, useRef, useState } from 'react';
import { parseTagsInput } from '../lib/metadata';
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
  const isMountedRef = useRef(true);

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

      if (!isMountedRef.current) {
        return;
      }

      setDueCards(dueCards);
      setUpcomingCards(upcomingCards);
      setHistoryEntries(historyEntries);
    } catch (cause) {
      if (isMountedRef.current) {
        setError(getErrorMessage(cause));
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    isMountedRef.current = true;
    void loadQueue();

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function handleRemove(url: string) {
    setError(null);

    try {
      await cardStore.deleteCard(url);
      await loadQueue();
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
        onError={setError}
        onReload={loadQueue}
        onRemove={handleRemove}
      />
      <QueueSection
        title="Upcoming"
        testId="upcoming-card"
        cards={upcomingCards}
        isReady={!loading && !error}
        onError={setError}
        onReload={loadQueue}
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
  onError,
  onReload,
  onRemove,
}: {
  title: string;
  testId: string;
  cards: ReviewCard[];
  isReady: boolean;
  onError: (message: string | null) => void;
  onReload: () => Promise<void>;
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
            <QueueRow
              key={card.url}
              card={card}
              onError={onError}
              onReload={onReload}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function QueueRow({
  card,
  onError,
  onReload,
  onRemove,
}: {
  card: ReviewCard;
  onError: (message: string | null) => void;
  onReload: () => Promise<void>;
  onRemove: (url: string) => Promise<void>;
}) {
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [noteInput, setNoteInput] = useState(card.note);
  const [tagsInput, setTagsInput] = useState(card.tags.map((tag) => `#${tag}`).join(''));

  function handleStartEditingMetadata() {
    setNoteInput(card.note);
    setTagsInput(card.tags.map((tag) => `#${tag}`).join(''));
    setIsEditingMetadata(true);
  }

  function handleCancelEditingMetadata() {
    setNoteInput(card.note);
    setTagsInput(card.tags.map((tag) => `#${tag}`).join(''));
    setIsEditingMetadata(false);
  }

  async function handleConfirmRemove() {
    setIsRemoving(true);

    try {
      await onRemove(card.url);
    } finally {
      setIsRemoving(false);
    }
  }

  async function handleSaveMetadata() {
    setIsRemoving(true);
    onError(null);

    try {
      await cardStore.saveCard({
        ...card,
        note: noteInput,
        tags: parseTagsInput(tagsInput),
        updatedAt: new Date().toISOString(),
      });
      await onReload();
      setIsEditingMetadata(false);
    } catch (cause) {
      onError(getErrorMessage(cause));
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
        {card.tags.length > 0 ? (
          <div className="queue-tags">
            {card.tags.map((tag) => (
              <span key={tag} className="status-chip" data-status-tone="new">
                {tag}
              </span>
            ))}
          </div>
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
      {isEditingMetadata ? (
        <div className="stack">
          <label className="stack">
            <span className="meta-label">{`Note for ${card.title}`}</span>
            <textarea
              aria-label={`Note for ${card.title}`}
              value={noteInput}
              onChange={(event) => setNoteInput(event.target.value)}
            />
          </label>
          <label className="stack">
            <span className="meta-label">{`Tags for ${card.title}`}</span>
            <input
              aria-label={`Tags for ${card.title}`}
              type="text"
              value={tagsInput}
              onChange={(event) => setTagsInput(event.target.value)}
            />
          </label>
          <div className="button-row">
            <button type="button" onClick={() => void handleSaveMetadata()} disabled={isRemoving}>
              {`Save metadata for ${card.title}`}
            </button>
            <button type="button" onClick={handleCancelEditingMetadata} disabled={isRemoving}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label={`Edit metadata for ${card.title}`}
          onClick={handleStartEditingMetadata}
        >
          Edit metadata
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

export function getRecentHistoryEntries(cards: ReviewCard[]): ReviewHistoryEntry[] {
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
