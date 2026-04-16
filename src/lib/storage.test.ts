import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from './fsrs';
import { normalizeProblemUrl } from './url';

describe('card store', () => {
  beforeEach(() => {
    const store = new Map<string, unknown>();

    vi.stubGlobal('chrome', {
      storage: {
        local: {
          async get(key: string) {
            return { [key]: store.get(key) };
          },
          async set(value: Record<string, unknown>) {
            for (const [key, entry] of Object.entries(value)) {
              store.set(key, entry);
            }
          },
        },
      },
    });
  });

  it('saves and retrieves a card by normalized URL', async () => {
    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const card = createEmptyCard(
      'https://example.com/problem/1?utm_source=test#editor',
      'Two Sum',
    );

    await cardStore.saveCard(card);
    const saved = await cardStore.getCard(
      'https://example.com/problem/1?utm_source=test#editor',
    );

    expect(saved?.url).toBe(normalizeProblemUrl(card.url));
  });

  it('preserves unrelated cards written while saving', async () => {
    const store = new Map<string, unknown>();
    const storageKey = 'reviewCards';
    const concurrentCard = createEmptyCard(
      'https://example.com/problem/2',
      'Three Sum',
    );
    const chrome = {
      storage: {
        local: {
          async get(key: string) {
            const snapshot = store.get(key);

            queueMicrotask(() => {
              store.set(key, {
                ...(snapshot as Record<string, unknown> | undefined),
                [concurrentCard.url]: concurrentCard,
              });
            });

            return { [key]: snapshot ?? {} };
          },
          async set(value: Record<string, unknown>) {
            for (const [key, entry] of Object.entries(value)) {
              store.set(key, entry);
            }
          },
        },
      },
    };

    vi.stubGlobal('chrome', chrome);

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const savedCard = createEmptyCard(
      'https://example.com/problem/1',
      'Two Sum',
    );

    await cardStore.saveCard(savedCard);

    const cards = (store.get(storageKey) as Record<string, typeof savedCard>) ?? {};

    expect(cards[normalizeProblemUrl(savedCard.url)]?.url).toBe(
      normalizeProblemUrl(savedCard.url),
    );
    expect(cards[concurrentCard.url]?.url).toBe(concurrentCard.url);
  });

  it('returns due cards filtered and sorted by dueAt ascending', async () => {
    const { createCardStore } = await import('./storage');
    const storageKey = 'reviewCards';
    const dueEarly = createEmptyCard('https://example.com/problem/1', 'One');
    dueEarly.dueAt = '2026-04-16T09:00:00.000Z';
    const dueLate = createEmptyCard('https://example.com/problem/2', 'Two');
    dueLate.dueAt = '2026-04-16T11:00:00.000Z';
    const dueMiddle = createEmptyCard('https://example.com/problem/3', 'Three');
    dueMiddle.dueAt = '2026-04-16T10:00:00.000Z';
    const upcoming = createEmptyCard('https://example.com/problem/4', 'Four');
    upcoming.dueAt = '2026-04-16T13:00:00.000Z';
    const unscheduled = createEmptyCard(
      'https://example.com/problem/5',
      'Five',
    );

    vi.stubGlobal('chrome', {
      storage: {
        local: {
          async get(key: string) {
            if (key !== storageKey) {
              return { [key]: {} };
            }

            return {
              [key]: {
                [dueLate.url]: dueLate,
                [upcoming.url]: upcoming,
                [dueEarly.url]: dueEarly,
                [dueMiddle.url]: dueMiddle,
                [unscheduled.url]: unscheduled,
              },
            };
          },
          async set() {
            // no-op for this test
          },
        },
      },
    });

    const cardStore = createCardStore();
    const dueCards = await cardStore.getDueCards(
      new Date('2026-04-16T12:00:00.000Z'),
    );

    expect(dueCards.map((card) => card.url)).toEqual([
      dueEarly.url,
      dueMiddle.url,
      dueLate.url,
    ]);
  });

  it('returns upcoming cards filtered and sorted by dueAt ascending', async () => {
    const { createCardStore } = await import('./storage');
    const storageKey = 'reviewCards';
    const upcomingSoon = createEmptyCard(
      'https://example.com/problem/1',
      'One',
    );
    upcomingSoon.dueAt = '2026-04-16T13:00:00.000Z';
    const upcomingLater = createEmptyCard(
      'https://example.com/problem/2',
      'Two',
    );
    upcomingLater.dueAt = '2026-04-16T15:00:00.000Z';
    const upcomingMiddle = createEmptyCard(
      'https://example.com/problem/3',
      'Three',
    );
    upcomingMiddle.dueAt = '2026-04-16T14:00:00.000Z';
    const due = createEmptyCard('https://example.com/problem/4', 'Four');
    due.dueAt = '2026-04-16T11:00:00.000Z';
    const unscheduled = createEmptyCard(
      'https://example.com/problem/5',
      'Five',
    );

    vi.stubGlobal('chrome', {
      storage: {
        local: {
          async get(key: string) {
            if (key !== storageKey) {
              return { [key]: {} };
            }

            return {
              [key]: {
                [upcomingLater.url]: upcomingLater,
                [due.url]: due,
                [upcomingSoon.url]: upcomingSoon,
                [upcomingMiddle.url]: upcomingMiddle,
                [unscheduled.url]: unscheduled,
              },
            };
          },
          async set() {
            // no-op for this test
          },
        },
      },
    });

    const cardStore = createCardStore();
    const upcomingCards = await cardStore.getUpcomingCards(
      new Date('2026-04-16T12:00:00.000Z'),
    );

    expect(upcomingCards.map((card) => card.url)).toEqual([
      upcomingSoon.url,
      upcomingMiddle.url,
      upcomingLater.url,
    ]);
  });
});
