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
});
