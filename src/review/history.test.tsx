import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../lib/fsrs';
import { normalizeProblemUrl } from '../lib/url';
import App from './App';
import type { FsrsGrade, ReviewCard, ReviewKind } from '../lib/types';

const STORAGE_PREFIX = 'reviewCard:';

function storageKeyFor(url: string): string {
  return `${STORAGE_PREFIX}${normalizeProblemUrl(url)}`;
}

function installChromeStorage(
  initialEntries: Record<string, unknown> = {},
  {
    get,
  }: {
    get?: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
  } = {},
) {
  const store = new Map<string, unknown>(Object.entries(initialEntries));

  vi.stubGlobal('chrome', {
    storage: {
      local: {
        async get(keys: string | string[] | null) {
          if (get) {
            return get(keys);
          }

          if (keys === null) {
            return Object.fromEntries(store.entries());
          }

          if (typeof keys === 'string') {
            return { [keys]: store.get(keys) };
          }

          return Object.fromEntries(keys.map((key) => [key, store.get(key)]));
        },
        async remove(keys: string | string[]) {
          const allKeys = Array.isArray(keys) ? keys : [keys];

          for (const key of allKeys) {
            store.delete(key);
          }
        },
      },
    },
  } as typeof chrome);

  return { store };
}

function createCardWithHistory(
  url: string,
  title: string,
  history: Array<{
    reviewedAt: string;
    grade: FsrsGrade;
    reviewKind?: ReviewKind;
  }>,
): ReviewCard {
  const card = createEmptyCard(url, title);
  card.history = history.map((entry) => ({
    reviewedAt: entry.reviewedAt,
    grade: entry.grade,
    dueAt: '2026-04-18T00:00:00.000Z',
    stability: 2.3,
    difficulty: 5.4,
    reviewKind: entry.reviewKind ?? 'inter-day',
  }));
  return card;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('review history', () => {
  it('derives review sections from a single storage snapshot', async () => {
    const dueCard = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      [{ reviewedAt: '2026-04-15T09:00:00.000Z', grade: 'Good' }],
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      [{ reviewedAt: '2026-04-15T10:00:00.000Z', grade: 'Easy' }],
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';
    let resolveGet: ((value: Record<string, unknown>) => void) | undefined;

    const get = vi.fn(async (keys: string | string[] | null) => {
      expect(keys).toBeNull();
      return new Promise<Record<string, unknown>>((resolve) => {
        resolveGet = resolve;
      });
    });

    installChromeStorage({}, { get });

    render(<App />);

    resolveGet?.({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });
    const historyCard = await screen.findByTestId('history-card');

    expect(screen.getByRole('heading', { name: 'Due' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Upcoming' })).toBeInTheDocument();
    expect(
      within(historyCard).getByRole('heading', { name: 'Recent History' }),
    ).toBeInTheDocument();
    expect(historyCard).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('renders recent history in most-recent-first order and caps it at 20 rows', async () => {
    const alpha = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      Array.from({ length: 11 }, (_, index) => ({
        reviewedAt: `2026-04-${String(index + 1).padStart(2, '0')}T12:00:00.000Z`,
        grade: index % 2 === 0 ? 'Good' : 'Hard',
      })),
    );

    const beta = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      Array.from({ length: 11 }, (_, index) => ({
        reviewedAt: `2026-04-${String(index + 12).padStart(2, '0')}T12:00:00.000Z`,
        grade: index % 2 === 0 ? 'Easy' : 'Again',
      })),
    );

    installChromeStorage({
      [storageKeyFor(alpha.url)]: alpha,
      [storageKeyFor(beta.url)]: beta,
    });

    render(<App />);

    const historySection = await screen.findByTestId('history-card');
    const historyHeading = within(historySection).getByRole('heading', {
      name: 'Recent History',
    });

    expect(historySection).not.toBeNull();
    expect(
      within(historySection).getByRole('columnheader', { name: 'Problem' }),
    ).toBeInTheDocument();
    expect(
      within(historySection).getByRole('columnheader', { name: 'Grade' }),
    ).toBeInTheDocument();
    expect(
      within(historySection).getByRole('columnheader', { name: 'Reviewed' }),
    ).toBeInTheDocument();
    expect(historyHeading.closest('section')).toBe(historySection);

    const rows = within(historySection).getAllByRole('row');
    expect(rows).toHaveLength(21);

    expect(
      within(rows[1] as HTMLElement).getByRole('link', { name: '3Sum' }),
    ).toHaveAttribute('href', normalizeProblemUrl(beta.url));
    expect(within(rows[1] as HTMLElement).getByText('Easy')).toBeInTheDocument();
    expect(
      within(rows[1] as HTMLElement).getByText('2026-04-22T12:00:00.000Z'),
    ).toBeInTheDocument();

    expect(
      within(rows[20] as HTMLElement).getByRole('link', { name: 'Two Sum' }),
    ).toHaveAttribute('href', normalizeProblemUrl(alpha.url));
    expect(
      within(rows[20] as HTMLElement).getByText('Good'),
    ).toBeInTheDocument();
    expect(
      within(rows[20] as HTMLElement).getByText('2026-04-03T12:00:00.000Z'),
    ).toBeInTheDocument();

    expect(
      within(historySection as HTMLElement).queryByText('2026-04-02T12:00:00.000Z'),
    ).not.toBeInTheDocument();
    expect(
      within(historySection as HTMLElement).queryByText('2026-04-01T12:00:00.000Z'),
    ).not.toBeInTheDocument();
  });

  it('removes deleted cards from recent history after confirming removal in the queue', async () => {
    const alpha = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      [{ reviewedAt: '2026-04-15T09:00:00.000Z', grade: 'Good' }],
    );
    alpha.dueAt = '2026-04-16T00:00:00.000Z';

    const beta = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      [{ reviewedAt: '2026-04-15T10:00:00.000Z', grade: 'Easy' }],
    );
    beta.dueAt = '2999-04-18T00:00:00.000Z';

    const { store } = installChromeStorage({
      [storageKeyFor(alpha.url)]: alpha,
      [storageKeyFor(beta.url)]: beta,
    });
    const user = userEvent.setup();

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    const historySection = screen.getByTestId('history-card');

    expect(within(historySection).getByRole('link', { name: 'Two Sum' })).toBeInTheDocument();
    expect(within(historySection).getByRole('link', { name: '3Sum' })).toBeInTheDocument();

    await user.click(
      within(dueSection).getByRole('button', { name: 'Remove Two Sum from queue' }),
    );
    await user.click(within(dueSection).getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(alpha.url))).toBe(false);
    });
    const refreshedHistorySection = screen.getByTestId('history-card');

    expect(
      within(refreshedHistorySection).queryByRole('link', { name: 'Two Sum' }),
    ).not.toBeInTheDocument();
    expect(
      within(refreshedHistorySection).getByRole('link', { name: '3Sum' }),
    ).toBeInTheDocument();
  });

  it('derives recent history from the remaining kept card after duplicate discard', async () => {
    const keptCard = createCardWithHistory(
      'https://example.com/problems/two-sum/',
      'Two Sum',
      [{ reviewedAt: '2026-04-15T10:00:00.000Z', grade: 'Good' }],
    );
    const discardedCard = createCardWithHistory(
      'https://example.com/problems/two-sum/submissions/',
      'Two Sum Attempt',
      [{ reviewedAt: '2026-04-15T09:00:00.000Z', grade: 'Again' }],
    );

    const { getRecentHistoryEntries } = await import('./App');
    const entriesBeforeDiscard = getRecentHistoryEntries([keptCard, discardedCard]);
    const entriesAfterDiscard = getRecentHistoryEntries([keptCard]);

    expect(discardedCard.title).toBe('Two Sum Attempt');
    expect(entriesBeforeDiscard.map((entry) => entry.title)).toEqual([
      'Two Sum',
      'Two Sum Attempt',
    ]);
    expect(entriesAfterDiscard.map((entry) => entry.title)).toEqual(['Two Sum']);
    expect(entriesAfterDiscard.map((entry) => entry.title)).not.toContain('Two Sum Attempt');
  });
});
