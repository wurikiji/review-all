import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../lib/fsrs';
import { normalizeProblemUrl } from '../lib/url';
import App from './App';

const STORAGE_PREFIX = 'reviewCard:';

function storageKeyFor(url: string): string {
  return `${STORAGE_PREFIX}${normalizeProblemUrl(url)}`;
}

function installChromeStorage(initialEntries: Record<string, unknown> = {}) {
  const store = new Map<string, unknown>(Object.entries(initialEntries));

  vi.stubGlobal('chrome', {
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
      },
    },
  } as typeof chrome);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('review history', () => {
  it('renders recent history when saved cards have history entries', async () => {
    const reviewedCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
    );
    reviewedCard.history = [
      {
        reviewedAt: '2026-04-15T12:30:00.000Z',
        grade: 'Good',
        dueAt: '2026-04-18T12:30:00.000Z',
        stability: 2.3,
        difficulty: 5.4,
        reviewKind: 'inter-day',
      },
    ];

    installChromeStorage({
      [storageKeyFor(reviewedCard.url)]: reviewedCard,
    });

    render(<App />);

    const historyHeading = await screen.findByRole('heading', {
      name: 'Recent History',
    });
    const historySection = historyHeading.closest('section');

    expect(historySection).not.toBeNull();
    expect(
      within(historySection as HTMLElement).getByRole('link', { name: 'Two Sum' }),
    ).toHaveAttribute('href', normalizeProblemUrl(reviewedCard.url));
    expect(
      within(historySection as HTMLElement).getByText('Good'),
    ).toBeInTheDocument();
    expect(
      within(historySection as HTMLElement).getByText('2026-04-15T12:30:00.000Z'),
    ).toBeInTheDocument();
  });
});
