import { useEffect, useState } from 'react';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { ReviewCard } from '../lib/types';

const cardStore = createCardStore();

export default function App() {
  const [dueCards, setDueCards] = useState<ReviewCard[]>([]);
  const [upcomingCards, setUpcomingCards] = useState<ReviewCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadQueue() {
      setLoading(true);
      setError(null);

      try {
        const [due, upcoming] = await Promise.all([
          cardStore.getDueCards(),
          cardStore.getUpcomingCards(),
        ]);

        if (!cancelled) {
          setDueCards(due);
          setUpcomingCards(upcoming);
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

function getErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Unknown review page error';
}
