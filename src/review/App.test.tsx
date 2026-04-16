import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../lib/fsrs';
import { normalizeProblemUrl } from '../lib/url';
import App from './App';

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
      },
    },
  } as typeof chrome);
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
      within(dueCardSection).queryByRole('button'),
    ).not.toBeInTheDocument();

    expect(within(upcomingCardSection).getAllByRole('listitem')).toHaveLength(1);
    expect(
      within(upcomingCardSection).getByRole('link', { name: '3Sum' }),
    ).toHaveAttribute('target', '_blank');
    expect(
      within(upcomingCardSection).queryByRole('button'),
    ).not.toBeInTheDocument();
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
