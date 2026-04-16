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
  }, []);

  return (
    <main className="shell">
      <h1>Review Queue</h1>
      {loading ? <p>Loading...</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {!loading && !error ? (
        <>
          <QueueSection title="Due" cards={dueCards} />
          <QueueSection title="Upcoming" cards={upcomingCards} />
          <RecentHistorySection entries={historyEntries} />
        </>
      ) : null}
    </main>
  );
}

function QueueSection({
  title,
  cards,
}: {
  title: string;
  cards: ReviewCard[];
}) {
  return (
    <section aria-labelledby={`${title.toLowerCase()}-heading`}>
      <h2 id={`${title.toLowerCase()}-heading`}>{title}</h2>
      {cards.length === 0 ? (
        <p>No cards.</p>
      ) : (
        <ul>
          {cards.map((card) => (
            <li key={card.url}>
              <a href={card.url} target="_blank" rel="noreferrer">
                {card.title}
              </a>
              {card.dueAt ? (
                <>
                  {' '}
                  <span>{formatDueStatus(new Date(card.dueAt).getTime())}</span>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentHistorySection({
  entries,
}: {
  entries: ReviewHistoryEntry[];
}) {
  return (
    <section aria-labelledby="recent-history-heading">
      <h2 id="recent-history-heading">Recent History</h2>
      {entries.length === 0 ? (
        <p>No review history.</p>
      ) : (
        <table>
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
                  <a href={entry.url} target="_blank" rel="noreferrer">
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
