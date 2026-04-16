import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../lib/fsrs';
import { normalizeProblemUrl } from '../lib/url';
import App from './App';
import type { ReviewCard } from '../lib/types';

const STORAGE_PREFIX = 'reviewCard:';

function storageKeyFor(url: string): string {
  return `${STORAGE_PREFIX}${normalizeProblemUrl(url)}`;
}

function installChromeStorage(
  initialEntries: Record<string, unknown> = {},
  {
    get,
    set,
  }: {
    get?: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
    set?: (entries: Record<string, unknown>) => Promise<void>;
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
        async set(entries: Record<string, unknown>) {
          if (set) {
            return set(entries);
          }

          for (const [key, value] of Object.entries(entries)) {
            store.set(key, value);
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
  reviewedAt: string,
): ReviewCard {
  const card = createEmptyCard(url, title);
  card.lastReviewedAt = reviewedAt;
  card.reviewCount = 1;
  card.history = [
    {
      reviewedAt,
      grade: 'Good',
      dueAt: '2026-04-18T00:00:00.000Z',
      stability: 2.3,
      difficulty: 5.4,
      reviewKind: 'inter-day',
    },
  ];

  return card;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('review page', () => {
  it('shows a due card link for a saved review item that opens in a new tab', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    let resolveGet: ((value: Record<string, unknown>) => void) | undefined;

    installChromeStorage({}, {
      get: async () =>
        new Promise((resolve) => {
          resolveGet = resolve;
        }),
    });

    render(<App />);

    expect(await screen.findByTestId('review-header')).toBeInTheDocument();
    resolveGet?.({
      [storageKeyFor(dueCard.url)]: dueCard,
    });
    const historyCard = await screen.findByTestId('history-card');

    expect(screen.getByTestId('due-card')).toBeInTheDocument();
    expect(screen.getByTestId('upcoming-card')).toBeInTheDocument();
    expect(historyCard).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Due' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Again' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hard' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Easy' })).not.toBeInTheDocument();

    const dueLink = screen.getByRole('link', { name: 'Two Sum' });

    expect(dueLink).toHaveAttribute(
      'href',
      normalizeProblemUrl(dueCard.url),
    );
    expect(dueLink).toHaveAttribute('target', '_blank');
    expect(dueLink).toHaveAttribute('rel', 'noreferrer');
  });

  it('renders upcoming cards in the Upcoming section', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createEmptyCard(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    render(<App />);

    const upcomingHeading = await screen.findByRole('heading', { name: 'Upcoming' });
    const upcomingSection = upcomingHeading.closest('section');

    expect(upcomingSection).not.toBeNull();
    expect(
      within(upcomingSection as HTMLElement).getByRole('link', { name: '3Sum' }),
    ).toHaveAttribute('href', normalizeProblemUrl(upcomingCard.url));
    expect(
      within(upcomingSection as HTMLElement).queryByRole('link', { name: 'Two Sum' }),
    ).not.toBeInTheDocument();
  });

  it('renders navigation-only queue rows inside the dashboard cards', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createEmptyCard(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    render(<App />);

    const dueCardSection = await screen.findByTestId('due-card');
    const upcomingCardSection = screen.getByTestId('upcoming-card');

    expect(within(dueCardSection).getAllByRole('listitem')).toHaveLength(1);
    expect(
      within(dueCardSection).getByRole('link', { name: 'Two Sum' }),
    ).toHaveAttribute('target', '_blank');
    expect(
      within(dueCardSection).queryByRole('button', { name: 'Again' }),
    ).not.toBeInTheDocument();
    expect(
      within(dueCardSection).queryByRole('button', { name: 'Hard' }),
    ).not.toBeInTheDocument();
    expect(
      within(dueCardSection).queryByRole('button', { name: 'Good' }),
    ).not.toBeInTheDocument();
    expect(
      within(dueCardSection).queryByRole('button', { name: 'Easy' }),
    ).not.toBeInTheDocument();

    expect(within(upcomingCardSection).getAllByRole('listitem')).toHaveLength(1);
    expect(
      within(upcomingCardSection).getByRole('link', { name: '3Sum' }),
    ).toHaveAttribute('target', '_blank');
    expect(
      within(upcomingCardSection).queryByRole('button', { name: 'Again' }),
    ).not.toBeInTheDocument();
    expect(
      within(upcomingCardSection).queryByRole('button', { name: 'Hard' }),
    ).not.toBeInTheDocument();
    expect(
      within(upcomingCardSection).queryByRole('button', { name: 'Good' }),
    ).not.toBeInTheDocument();
    expect(
      within(upcomingCardSection).queryByRole('button', { name: 'Easy' }),
    ).not.toBeInTheDocument();
  });

  it('shows normalized addresses and remove controls for due and upcoming rows', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test#notes',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createEmptyCard(
      'https://leetcode.com/problems/3sum/?envType=test#notes',
      '3Sum',
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    const upcomingSection = screen.getByTestId('upcoming-card');

    expect(
      within(dueSection).getByText(normalizeProblemUrl(dueCard.url)),
    ).toBeInTheDocument();
    expect(
      within(dueSection).getByRole('button', { name: 'Remove Two Sum from queue' }),
    ).toBeInTheDocument();
    expect(
      within(upcomingSection).getByText(normalizeProblemUrl(upcomingCard.url)),
    ).toBeInTheDocument();
    expect(
      within(upcomingSection).getByRole('button', { name: 'Remove 3Sum from queue' }),
    ).toBeInTheDocument();
  });

  it('shows tags on queue rows when metadata exists', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    dueCard.tags = ['Array', 'Hash Map'];

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    expect(within(dueSection).getByText('Array')).toBeInTheDocument();
    expect(within(dueSection).getByText('Hash Map')).toBeInTheDocument();
  });

  it('edits note and tags from a queue row metadata form', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });
    const user = userEvent.setup();

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    await user.click(within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }));
    await user.type(within(dueSection).getByLabelText('Note for Two Sum'), 'Review prefix sums');
    await user.type(within(dueSection).getByLabelText('Tags for Two Sum'), '#Prefix Sum#Array');
    await user.click(within(dueSection).getByRole('button', { name: 'Save metadata for Two Sum' }));

    await waitFor(() => {
      expect(store.get(storageKeyFor(dueCard.url))).toMatchObject({
        note: 'Review prefix sums',
        tags: ['Prefix Sum', 'Array'],
      });
    });
    await waitFor(() => {
      expect(within(dueSection).getByText('Prefix Sum')).toBeInTheDocument();
      expect(within(dueSection).getByText('Array')).toBeInTheDocument();
    });
    expect(
      within(dueSection).queryByRole('button', { name: 'Save metadata for Two Sum' }),
    ).not.toBeInTheDocument();
  });

  it('shows a page-level error when saving metadata fails', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    const set = vi.fn(async () => {
      throw new Error('Storage unavailable');
    });
    const user = userEvent.setup();

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    }, { set });

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    await user.click(within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }));
    await user.type(within(dueSection).getByLabelText('Note for Two Sum'), 'Review prefix sums');
    await user.click(within(dueSection).getByRole('button', { name: 'Save metadata for Two Sum' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage unavailable');
    expect(within(dueSection).queryByRole('listitem')).not.toBeInTheDocument();
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('deletes a due card after inline confirmation and keeps upcoming and history synced', async () => {
    const dueCard = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      '2026-04-15T09:00:00.000Z',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      '2026-04-15T10:00:00.000Z',
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';

    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });
    const user = userEvent.setup();

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');
    const upcomingSection = screen.getByTestId('upcoming-card');
    const historySection = screen.getByTestId('history-card');

    await user.click(
      within(dueSection).getByRole('button', { name: 'Remove Two Sum from queue' }),
    );
    expect(
      within(dueSection).getByText('Remove this page permanently?'),
    ).toBeInTheDocument();

    await user.click(within(dueSection).getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(dueCard.url))).toBe(false);
    });
    const refreshedHistorySection = screen.getByTestId('history-card');

    expect(
      within(dueSection).queryByRole('link', { name: 'Two Sum' }),
    ).not.toBeInTheDocument();
    expect(within(dueSection).getByText('No cards.')).toBeInTheDocument();
    expect(within(upcomingSection).getByRole('link', { name: '3Sum' })).toBeInTheDocument();
    expect(
      within(refreshedHistorySection).queryByRole('link', { name: 'Two Sum' }),
    ).not.toBeInTheDocument();
    expect(
      within(refreshedHistorySection).getByRole('link', { name: '3Sum' }),
    ).toBeInTheDocument();
  });

  it('cancels row-local removal without deleting the due card', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });
    const user = userEvent.setup();

    render(<App />);

    const dueSection = await screen.findByTestId('due-card');

    await user.click(
      within(dueSection).getByRole('button', { name: 'Remove Two Sum from queue' }),
    );
    await user.click(within(dueSection).getByRole('button', { name: 'Cancel remove' }));

    expect(
      within(dueSection).queryByText('Remove this page permanently?'),
    ).not.toBeInTheDocument();
    expect(within(dueSection).getByRole('link', { name: 'Two Sum' })).toBeInTheDocument();
    expect(store.has(storageKeyFor(dueCard.url))).toBe(true);
  });

  it('does not show empty-state text while the queue is loading', () => {
    installChromeStorage({}, { get: () => new Promise(() => undefined) });

    render(<App />);

    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('No cards.')).not.toBeInTheDocument();
  });

  it('does not show empty-state text when loading the queue fails', async () => {
    installChromeStorage({}, { get: async () => {
      throw new Error('Storage unavailable');
    } });

    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage unavailable');
    expect(screen.queryByText('No cards.')).not.toBeInTheDocument();
  });
});
