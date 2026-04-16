import { useEffect, useState } from 'react';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { FsrsGrade, ReviewCard } from '../lib/types';

const cardStore = createCardStore();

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
        const [due, upcoming, allCards] = await Promise.all([
          cardStore.getDueCards(),
          cardStore.getUpcomingCards(),
          cardStore.getAllCards(),
        ]);

        if (!cancelled) {
          setDueCards(due);
          setUpcomingCards(upcoming);
          setHistoryEntries(getRecentHistoryEntries(Object.values(allCards)));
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
    );
}
