import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../lib/fsrs';
import { normalizeProblemUrl } from '../lib/url';
import type { ReviewCard } from '../lib/types';
import App from './App';

const STORAGE_PREFIX = 'reviewCard:';
const ACTIVE_TAB = {
  id: 1,
  url: 'https://leetcode.com/problems/two-sum/?utm_source=test#description',
  title: 'Two Sum - LeetCode',
};

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function createSavedPopupCard(
  overrides: Partial<ReviewCard> = {},
): ReviewCard {
  const card = createEmptyCard(
    overrides.url ?? ACTIVE_TAB.url,
    overrides.title ?? ACTIVE_TAB.title,
  );

  card.dueAt = '2026-04-18T00:00:00.000Z';
  card.lastReviewedAt = '2026-04-17T00:00:00.000Z';
  card.reviewCount = 1;
  card.stability = 3.1;
  card.difficulty = 5.6;

  return { ...card, ...overrides };
}

function storageKeyFor(url: string): string {
  return `${STORAGE_PREFIX}${normalizeProblemUrl(url)}`;
}

function installChrome({
  tabs = [ACTIVE_TAB],
  storageEntries = {},
  tabsQueryImpl,
  storageSetImpl,
}: {
  tabs?: Array<Pick<chrome.tabs.Tab, 'id' | 'url' | 'title'>>;
  storageEntries?: Record<string, unknown>;
  tabsQueryImpl?: () => Promise<Array<Pick<chrome.tabs.Tab, 'id' | 'url' | 'title'>>>;
  storageSetImpl?: (value: Record<string, unknown>) => Promise<void>;
} = {}) {
  const store = new Map<string, unknown>(Object.entries(storageEntries));
  const openOptionsPage = vi.fn(async () => {});

  vi.stubGlobal('chrome', {
    tabs: {
      query: vi.fn(tabsQueryImpl ?? (async () => tabs)),
    },
    runtime: {
      openOptionsPage,
    },
    storage: {
      local: {
        async get(keys: string | string[] | null) {
          if (keys === null) {
            return Object.fromEntries(store.entries());
          }

          if (typeof keys === 'string') {
            return { [keys]: store.get(keys) };
          }

          return Object.fromEntries(keys.map((key) => [key, store.get(key)]));
        },
        async set(value: Record<string, unknown>) {
          if (storageSetImpl) {
            await storageSetImpl(value);
          }

          for (const [key, entry] of Object.entries(value)) {
            store.set(key, entry);
          }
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

  return { store, openOptionsPage };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('popup app', () => {
  it('defines stack as a layout utility in shared styles', () => {
    const styles = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

    expect(styles).toMatch(/\.stack\s*\{[^}]*display:\s*grid;/s);
  });

  it('shows New state and all four FSRS buttons', async () => {
    installChrome();

    render(<App />);

    expect(await screen.findByText(ACTIVE_TAB.title)).toBeInTheDocument();
    expect(screen.getByTestId('popup-header')).toHaveClass('dashboard-header');
    expect(screen.getByTestId('popup-summary-card')).toHaveClass('surface-card');
    expect(screen.getByTestId('popup-summary-card')).toHaveTextContent(
      ACTIVE_TAB.title,
    );
    expect(screen.getByTestId('popup-status-chip')).toHaveTextContent('New');
    expect(screen.getByTestId('popup-actions-card')).toHaveClass('surface-card');
    expect(
      screen.getByRole('button', { name: 'Open Review List' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Again' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Remove from queue' }),
    ).not.toBeInTheDocument();
  });

  it('keeps the review list button available while loading the current page', async () => {
    const tabsQuery = createDeferred<
      Array<Pick<chrome.tabs.Tab, 'id' | 'url' | 'title'>>
    >();
    const { openOptionsPage } = installChrome({
      tabsQueryImpl: vi.fn(() => tabsQuery.promise),
    });
    const user = userEvent.setup();

    render(<App />);

    const openButton = screen.getByRole('button', { name: 'Open Review List' });
    expect(openButton).toBeEnabled();

    await user.click(openButton);

    expect(openOptionsPage).toHaveBeenCalledTimes(1);

    tabsQuery.resolve([ACTIVE_TAB]);
    expect(await screen.findByText(ACTIVE_TAB.title)).toBeInTheDocument();
  });

  it('creates a card when a review button is clicked and then shows a due status', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByTestId('popup-status-chip');
    await user.click(screen.getByRole('button', { name: 'Good' }));

    await screen.findByText(/^Due (in|now)/);
    expect(screen.getByText(/^Last reviewed:/)).toBeInTheDocument();

    await waitFor(() => {
      expect(store.get(storageKeyFor(ACTIVE_TAB.url))).toMatchObject<
        Partial<ReviewCard>
      >({
        title: ACTIVE_TAB.title,
        reviewCount: 1,
        lastReviewedAt: expect.any(String),
      });
    });
  });

  it('disables all FSRS grade buttons after the first successful review in the popup session', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByTestId('popup-status-chip');
    await user.click(screen.getByRole('button', { name: 'Good' }));

    await screen.findByText(/^Due (in|now)/);
    expect(screen.getByRole('button', { name: 'Again' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeDisabled();
    expect(store.get(storageKeyFor(ACTIVE_TAB.url))).toMatchObject<
      Partial<ReviewCard>
    >({
      reviewCount: 1,
    });
  });

  it('saves note and parsed tags from the popup metadata form', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.type(screen.getByLabelText('Note'), 'Revisit overflow edge cases');
    await user.type(screen.getByLabelText('Tags'), '#Array#Two Pointers#array');
    await user.click(screen.getByRole('button', { name: 'Save metadata' }));

    await waitFor(() => {
      expect(store.get(storageKeyFor(ACTIVE_TAB.url))).toMatchObject({
        note: 'Revisit overflow edge cases',
        tags: ['Array', 'Two Pointers'],
      });
    });
  });

  it('shows LeetCode submissions pages as the same canonical card', async () => {
    const canonicalCard = createSavedPopupCard({
      url: 'https://leetcode.com/problems/two-sum/',
      title: 'Two Sum',
    });

    installChrome({
      tabs: [
        {
          id: 1,
          url: 'https://leetcode.com/problems/two-sum/submissions/',
          title: 'Two Sum - LeetCode',
        },
      ],
      storageEntries: {
        'reviewCard:https://leetcode.com/problems/two-sum/': canonicalCard,
      },
    });

    render(<App />);

    expect(await screen.findByTestId('popup-status-chip')).not.toHaveTextContent(
      'New',
    );
    expect(
      screen.getByText('https://leetcode.com/problems/two-sum/'),
    ).toBeInTheDocument();
  });

  it('shows same-page suggestions for non-LeetCode prefix matches and keeps the selected card', async () => {
    const keptCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/',
      title: 'Two Sum',
    });
    const duplicateCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/submissions/',
      title: 'Two Sum Attempt',
    });
    const { store } = installChrome({
      tabs: [
        {
          id: 1,
          url: 'https://example.com/problems/two-sum/submissions/',
          title: 'Two Sum Attempt',
        },
      ],
      storageEntries: {
        [storageKeyFor(keptCard.url)]: keptCard,
        [storageKeyFor(duplicateCard.url)]: duplicateCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    expect(await screen.findByText('Possible same page')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Use same card for Two Sum' }),
    );

    await waitFor(() => {
      expect(store.has(storageKeyFor(duplicateCard.url))).toBe(false);
    });
    expect(store.get(storageKeyFor(keptCard.url))).toMatchObject({
      title: 'Two Sum',
    });
  });

  it('keeps same-page suggestions available after saving metadata and submitting a review', async () => {
    const keptCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/',
      title: 'Two Sum',
    });
    installChrome({
      tabs: [
        {
          id: 1,
          url: 'https://example.com/problems/two-sum/submissions/',
          title: 'Two Sum Attempt',
        },
      ],
      storageEntries: {
        [storageKeyFor(keptCard.url)]: keptCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    expect(await screen.findByText('Possible same page')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Note'), 'Needs another pass');
    await user.click(screen.getByRole('button', { name: 'Save metadata' }));
    expect(await screen.findByText('Possible same page')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Good' }));

    expect(await screen.findByText('Possible same page')).toBeInTheDocument();
  });

  it('shows remove controls for metadata-only saved cards', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.type(screen.getByLabelText('Note'), 'Keep an eye on edge cases');
    await user.click(screen.getByRole('button', { name: 'Save metadata' }));

    expect(await screen.findByRole('button', { name: 'Remove from queue' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove from queue' }));
    await user.click(screen.getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(ACTIVE_TAB.url))).toBe(false);
    });
    expect(screen.getByTestId('popup-status-chip')).toHaveTextContent('New');
  });

  it('keeps the review list button available while a review submission is in flight', async () => {
    const saveReview = createDeferred<void>();
    const { openOptionsPage } = installChrome({
      storageSetImpl: vi.fn(() => saveReview.promise),
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Good' }));

    const openButton = screen.getByRole('button', { name: 'Open Review List' });
    expect(openButton).toBeEnabled();

    await user.click(openButton);

    expect(openOptionsPage).toHaveBeenCalledTimes(1);

    saveReview.resolve();
    await screen.findByText(/^Due (in|now)/);
  });

  it('opens the review list page from the popup', async () => {
    const { openOptionsPage } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Open Review List' }));

    expect(openOptionsPage).toHaveBeenCalledTimes(1);
  });

  it('shows a remove action for a saved page and deletes it after confirmation', async () => {
    const savedCard = createSavedPopupCard();
    const { store } = installChrome({
      storageEntries: {
        [storageKeyFor(savedCard.url)]: savedCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Remove from queue' }));

    expect(
      screen.getByText('Remove this page permanently?'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Confirm remove' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancel remove' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(savedCard.url))).toBe(false);
    });
    expect(screen.getByTestId('popup-status-chip')).toHaveTextContent('New');
  });

  it('cancels popup removal without deleting the saved page', async () => {
    const savedCard = createSavedPopupCard();
    const { store } = installChrome({
      storageEntries: {
        [storageKeyFor(savedCard.url)]: savedCard,
      },
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Remove from queue' }));
    await user.click(screen.getByRole('button', { name: 'Cancel remove' }));

    expect(
      screen.queryByText('Remove this page permanently?'),
    ).not.toBeInTheDocument();
    expect(store.has(storageKeyFor(savedCard.url))).toBe(true);
  });

  it('still shows the review list button when the active page cannot be reviewed', async () => {
    const { openOptionsPage } = installChrome({
      tabs: [{ id: 1, url: 'chrome://extensions', title: 'Extensions' }],
    });
    const user = userEvent.setup();

    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unsupported URL protocol',
    );
    expect(await screen.findByTestId('popup-header')).toHaveClass(
      'dashboard-header',
    );
    expect(
      screen.getByRole('button', { name: 'Open Review List' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open Review List' }));

    expect(openOptionsPage).toHaveBeenCalledTimes(1);
  });
});
