import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../../lib/fsrs';
import type { FsrsGrade, ReviewCard, ReviewKind } from '../../lib/types';
import { normalizeProblemUrl } from '../../lib/url';
import ReviewPage from './+page.svelte';

const STORAGE_PREFIX = 'reviewCard:';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('review route', () => {
  it('shows a due card link for a saved review item that opens in a new tab', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    let resolveGet: ((value: Record<string, unknown>) => void) | undefined;

    installChromeStorage(
      {},
      {
        get: async () =>
          new Promise((resolve) => {
            resolveGet = resolve;
          }),
      },
    );

    render(ReviewPage);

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

    expect(dueLink).toHaveAttribute('href', normalizeProblemUrl(dueCard.url));
    expect(dueLink).toHaveAttribute('target', '_blank');
    expect(dueLink).toHaveAttribute('rel', 'noreferrer');
  }, 10000);

  it('renders due/upcoming/history sections with navigation-only rows', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test',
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

    render(ReviewPage);

    const dueSection = await screen.findByTestId('due-card');
    const upcomingSection = screen.getByTestId('upcoming-card');
    const historySection = screen.getByTestId('history-card');

    expect(within(dueSection).getByRole('link', { name: 'Two Sum' })).toHaveAttribute(
      'href',
      normalizeProblemUrl(dueCard.url),
    );
    expect(within(dueSection).queryByRole('button', { name: 'Again' })).not.toBeInTheDocument();
    expect(within(dueSection).queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
    expect(
      within(upcomingSection).getByRole('link', { name: '3Sum' }),
    ).toHaveAttribute('target', '_blank');
    expect(
      within(historySection).getByRole('heading', { name: 'Recent History' }),
    ).toBeInTheDocument();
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

    render(ReviewPage);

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

    render(ReviewPage);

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

    render(ReviewPage);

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

    render(ReviewPage);

    const dueSection = await screen.findByTestId('due-card');
    await user.click(
      within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }),
    );
    const noteField = await screen.findByLabelText('Note for Two Sum');
    const tagsField = screen.getByLabelText('Tags for Two Sum');
    await user.type(noteField, 'Review prefix sums');
    await user.type(tagsField, '#Prefix Sum#Array');
    await user.click(
      screen.getByRole('button', { name: 'Save metadata for Two Sum' }),
    );

    await waitFor(() => {
      expect(store.get(storageKeyFor(dueCard.url))).toMatchObject({
        note: 'Review prefix sums',
        tags: ['Prefix Sum', 'Array'],
      });
    });
    expect(within(dueSection).getByText('Prefix Sum')).toBeInTheDocument();
    expect(within(dueSection).getByText('Array')).toBeInTheDocument();
  });

  it('shows a page-level error when saving metadata fails', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    const set = vi.fn(async () => {
      throw new Error('Storage unavailable');
    });
    const user = userEvent.setup();

    installChromeStorage(
      {
        [storageKeyFor(dueCard.url)]: dueCard,
      },
      { set },
    );

    render(ReviewPage);

    const dueSection = await screen.findByTestId('due-card');
    await user.click(
      within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }),
    );
    const noteField = await screen.findByLabelText('Note for Two Sum');
    await user.type(noteField, 'Review prefix sums');
    await user.click(
      screen.getByRole('button', { name: 'Save metadata for Two Sum' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage unavailable');
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('deletes a due card after inline confirmation and keeps upcoming and history synced', async () => {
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

    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });
    const user = userEvent.setup();

    render(ReviewPage);

    const dueSection = await screen.findByTestId('due-card');
    const upcomingSection = screen.getByTestId('upcoming-card');
    const historySection = screen.getByTestId('history-card');

    await user.click(
      within(dueSection).getByRole('button', { name: 'Remove Two Sum from queue' }),
    );
    expect(within(dueSection).getByText('Remove this page permanently?')).toBeInTheDocument();
    await user.click(within(dueSection).getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(dueCard.url))).toBe(false);
    });
    expect(within(dueSection).queryByRole('link', { name: 'Two Sum' })).not.toBeInTheDocument();
    expect(within(dueSection).getByText('No cards.')).toBeInTheDocument();
    expect(within(upcomingSection).getByRole('link', { name: '3Sum' })).toBeInTheDocument();
    expect(within(historySection).queryByRole('link', { name: 'Two Sum' })).not.toBeInTheDocument();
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

    render(ReviewPage);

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

    render(ReviewPage);

    const historySection = await screen.findByTestId('history-card');
    const rows = within(historySection).getAllByRole('row');

    expect(rows).toHaveLength(21);
    expect(within(rows[1] as HTMLElement).getByRole('link', { name: '3Sum' })).toBeInTheDocument();
    expect(
      within(rows[20] as HTMLElement).getByText('2026-04-03T12:00:00.000Z'),
    ).toBeInTheDocument();
    expect(
      within(historySection).queryByText('2026-04-02T12:00:00.000Z'),
    ).not.toBeInTheDocument();
  });
});

function storageKeyFor(url: string) {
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
