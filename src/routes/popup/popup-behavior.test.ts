import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../../lib/fsrs';
import type { ReviewCard } from '../../lib/types';
import { normalizeProblemUrl } from '../../lib/url';
import PopupPage from './+page.svelte';

const STORAGE_PREFIX = 'reviewCard:';
const ACTIVE_TAB = {
  id: 1,
  url: 'https://leetcode.com/problems/two-sum/?utm_source=test#description',
  title: 'Two Sum - LeetCode',
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('popup route', () => {
  it('shows only compact grading controls and a collapsed note/tag toggle by default', async () => {
    installChrome();

    render(PopupPage);

    expect(await screen.findByRole('button', { name: 'Add note and tags' })).toBeInTheDocument();
    expect(screen.getByTestId('popup-header')).toHaveClass('dashboard-header');
    expect(screen.getByTestId('popup-actions-card')).toHaveClass('surface-card');
    expect(
      screen.getByRole('button', { name: 'Open Review List' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add note and tags' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hell' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeEnabled();
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Tags')).not.toBeInTheDocument();
    expect(screen.queryByText('Grade Recall')).not.toBeInTheDocument();
    expect(screen.queryByText(ACTIVE_TAB.title)).not.toBeInTheDocument();
    expect(screen.queryByText(normalizeProblemUrl(ACTIVE_TAB.url))).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove from queue' })).not.toBeInTheDocument();
  }, 10000);

  it('disables all FSRS grade buttons after the first successful review in the popup session', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(PopupPage);

    await screen.findByRole('button', { name: 'Good' });
    await user.click(screen.getByRole('button', { name: 'Good' }));

    await waitFor(() => {
      expect(store.get(storageKeyFor(ACTIVE_TAB.url))).toMatchObject<Partial<ReviewCard>>({
        reviewCount: 1,
      });
    });
    expect(screen.getByRole('button', { name: 'Hell' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hard' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeDisabled();
  });

  it('creates a card when a review button is clicked', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(PopupPage);

    await screen.findByRole('button', { name: 'Good' });
    await user.click(screen.getByRole('button', { name: 'Good' }));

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

  it('saves note and parsed tags from the popup metadata form', async () => {
    const { store } = installChrome();
    const user = userEvent.setup();

    render(PopupPage);

    await screen.findByRole('button', { name: 'Add note and tags' });
    await user.click(screen.getByRole('button', { name: 'Add note and tags' }));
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

  it('does not show same-page suggestions in the compact popup', async () => {
    const keptCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/',
      title: 'Two Sum',
    });
    const duplicateCard = createSavedPopupCard({
      url: 'https://example.com/problems/two-sum/submissions/',
      title: 'Two Sum Attempt',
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
        [storageKeyFor(duplicateCard.url)]: duplicateCard,
      },
    });
    render(PopupPage);

    expect(await screen.findByRole('button', { name: 'Add note and tags' })).toBeInTheDocument();
    expect(screen.queryByText('Possible same page')).not.toBeInTheDocument();
  });

  it('shows the compact popup for saved LeetCode cards without duplicating the URL', async () => {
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

    render(PopupPage);

    expect(await screen.findByRole('button', { name: 'Good' })).toBeInTheDocument();
    expect(screen.queryByText('https://leetcode.com/problems/two-sum/')).not.toBeInTheDocument();
  });

  it('keeps the review list button available while loading the current page', async () => {
    const tabsQuery = createDeferred<
      Array<Pick<chrome.tabs.Tab, 'id' | 'url' | 'title'>>
    >();
    const { openOptionsPage } = installChrome({
      tabsQueryImpl: vi.fn(() => tabsQuery.promise),
    });
    const user = userEvent.setup();

    render(PopupPage);

    const openButton = screen.getByRole('button', { name: 'Open Review List' });
    expect(openButton).toBeEnabled();

    await user.click(openButton);
    expect(openOptionsPage).toHaveBeenCalledTimes(1);

    tabsQuery.resolve([ACTIVE_TAB]);
    expect(await screen.findByRole('button', { name: 'Add note and tags' })).toBeInTheDocument();
  });

  it('keeps the review list button available while a review submission is in flight', async () => {
    const saveReview = createDeferred<void>();
    const { openOptionsPage } = installChrome({
      storageSetImpl: vi.fn(() => saveReview.promise),
    });
    const user = userEvent.setup();

    render(PopupPage);

    await screen.findByRole('button', { name: 'Good' });
    await user.click(screen.getByRole('button', { name: 'Good' }));

    const openButton = screen.getByRole('button', { name: 'Open Review List' });
    expect(openButton).toBeEnabled();

    await user.click(openButton);

    expect(openOptionsPage).toHaveBeenCalledTimes(1);

    saveReview.resolve();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled();
    });
  });

  it('opens the review list page from the popup', async () => {
    const { openOptionsPage } = installChrome();
    const user = userEvent.setup();

    render(PopupPage);

    await screen.findByRole('button', { name: 'Add note and tags' });
    await user.click(screen.getByRole('button', { name: 'Open Review List' }));

    expect(openOptionsPage).toHaveBeenCalledTimes(1);
  });

  it('still shows the review list button when the active page cannot be reviewed', async () => {
    const { openOptionsPage } = installChrome({
      tabs: [{ id: 1, url: 'chrome://extensions', title: 'Extensions' }],
    });
    const user = userEvent.setup();

    render(PopupPage);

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
