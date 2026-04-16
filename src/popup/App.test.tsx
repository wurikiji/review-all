import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeProblemUrl } from '../lib/url';
import type { ReviewCard } from '../lib/types';
import App from './App';

const STORAGE_PREFIX = 'reviewCard:';
const ACTIVE_TAB = {
  id: 1,
  url: 'https://leetcode.com/problems/two-sum/?utm_source=test#description',
  title: 'Two Sum - LeetCode',
};

function storageKeyFor(url: string): string {
  return `${STORAGE_PREFIX}${normalizeProblemUrl(url)}`;
}

function installChrome({
  tabs = [ACTIVE_TAB],
  storageEntries = {},
}: {
  tabs?: Array<Pick<chrome.tabs.Tab, 'id' | 'url' | 'title'>>;
  storageEntries?: Record<string, unknown>;
} = {}) {
  const store = new Map<string, unknown>(Object.entries(storageEntries));
  const openOptionsPage = vi.fn(async () => {});

  vi.stubGlobal('chrome', {
    tabs: {
      query: vi.fn(async () => tabs),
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
          for (const [key, entry] of Object.entries(value)) {
            store.set(key, entry);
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

    expect(await screen.findByTestId('popup-header')).toHaveClass(
      'dashboard-header',
    );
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

  it('opens the review list page from the popup', async () => {
    const { openOptionsPage } = installChrome();
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText(ACTIVE_TAB.title);
    await user.click(screen.getByRole('button', { name: 'Open Review List' }));

    expect(openOptionsPage).toHaveBeenCalledTimes(1);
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
