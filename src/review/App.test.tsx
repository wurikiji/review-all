import { cleanup, render, screen } from '@testing-library/react';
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

describe('review page', () => {
  it('shows a due card link for a saved review item', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Due' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Two Sum' })).toHaveAttribute(
      'href',
      normalizeProblemUrl(dueCard.url),
    );
  });
});
