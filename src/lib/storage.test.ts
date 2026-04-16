import { describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from './fsrs';
import { normalizeProblemUrl } from './url';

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
        async set(value: Record<string, unknown>) {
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

  return store;
}

describe('card store', () => {
  it('saves and retrieves a card by normalized URL', async () => {
    const store = installChromeStorage();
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
    expect(store.has(storageKeyFor(card.url))).toBe(true);
  });

  it('defaults missing note and tags when reading legacy cards', async () => {
    const legacyCard = {
      ...createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      url: 'https://example.com/problem/1',
    };
    delete (legacyCard as { note?: string }).note;
    delete (legacyCard as { tags?: string[] }).tags;

    installChromeStorage({
      [storageKeyFor(legacyCard.url)]: legacyCard,
    });

    const { createCardStore } = await import('./storage');
    const card = await createCardStore().getCard(legacyCard.url);

    expect(card?.note).toBe('');
    expect(card?.tags).toEqual([]);
  });

  it('finds a LeetCode card saved under a subpage URL through the canonical base problem URL', async () => {
    const storedCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/submissions/',
      'Two Sum',
    );
    installChromeStorage({
      'reviewCard:https://leetcode.com/problems/two-sum/submissions/':
        storedCard,
    });

    const { createCardStore } = await import('./storage');
    const card = await createCardStore().getCard(
      'https://leetcode.com/problems/two-sum/',
    );

    expect(card?.url).toBe('https://leetcode.com/problems/two-sum/');
  });

  it('prefers the canonical storage key when both canonical and legacy LeetCode entries exist', async () => {
    const canonicalCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/',
      'Canonical Two Sum',
    );
    canonicalCard.note = 'canonical note';
    canonicalCard.reviewCount = 3;

    const legacyCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/submissions/',
      'Legacy Two Sum',
    );
    legacyCard.note = 'legacy note';
    legacyCard.reviewCount = 1;

    installChromeStorage({
      'reviewCard:https://leetcode.com/problems/two-sum/': canonicalCard,
      'reviewCard:https://leetcode.com/problems/two-sum/submissions/':
        legacyCard,
    });

    const { createCardStore } = await import('./storage');
    const cards = await createCardStore().getAllCards();

    expect(cards['https://leetcode.com/problems/two-sum/']).toMatchObject({
      url: 'https://leetcode.com/problems/two-sum/',
      title: 'Canonical Two Sum',
      note: 'canonical note',
      reviewCount: 3,
    });
  });

  it('deletes a legacy LeetCode subpage card when deleting by the canonical URL', async () => {
    const storedCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/submissions/',
      'Two Sum',
    );
    const store = installChromeStorage({
      'reviewCard:https://leetcode.com/problems/two-sum/submissions/':
        storedCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();

    await cardStore.deleteCard('https://leetcode.com/problems/two-sum/');

    expect(store.has('reviewCard:https://leetcode.com/problems/two-sum/submissions/')).toBe(false);
    await expect(
      cardStore.getCard('https://leetcode.com/problems/two-sum/'),
    ).resolves.toBeNull();
  });

  it('returns same-prefix candidates for non-LeetCode pages only from the same origin', async () => {
    const baseCard = createEmptyCard('https://example.com/problems/two-sum/', 'Two Sum');
    const subpageCard = createEmptyCard(
      'https://example.com/problems/two-sum/submissions/',
      'Two Sum Submissions',
    );
    const unrelatedCard = createEmptyCard(
      'https://other.example.com/problems/two-sum/submissions/',
      'Wrong Origin',
    );

    installChromeStorage({
      [storageKeyFor(baseCard.url)]: baseCard,
      [storageKeyFor(subpageCard.url)]: subpageCard,
      [storageKeyFor(unrelatedCard.url)]: unrelatedCard,
    });

    const { createCardStore } = await import('./storage');
    const candidates = await createCardStore().findSamePageCandidates(
      'https://example.com/problems/two-sum/submissions/',
    );

    expect(candidates.map((card) => card.url)).toEqual([
      'https://example.com/problems/two-sum/',
    ]);
  });

  it('persists note and tags when saving card metadata', async () => {
    const store = installChromeStorage();
    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const card = createEmptyCard('https://example.com/problem/1', 'Two Sum');

    await cardStore.saveCard({
      ...card,
      note: 'Revisit binary-search edge cases',
      tags: ['Array', 'Binary Search'],
    });

    expect(store.get(storageKeyFor(card.url))).toMatchObject({
      note: 'Revisit binary-search edge cases',
      tags: ['Array', 'Binary Search'],
    });
  });

  it('re-saves a legacy LeetCode subpage card as a single canonical entry', async () => {
    const legacyCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/submissions/',
      'Old Two Sum Title',
    );
    legacyCard.note = 'old note';
    legacyCard.reviewCount = 2;

    const store = installChromeStorage({
      'reviewCard:https://leetcode.com/problems/two-sum/submissions/':
        legacyCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const card = await cardStore.getCard('https://leetcode.com/problems/two-sum/');

    await cardStore.saveCard({
      ...card!,
      title: 'Canonical Two Sum',
      note: 'new note',
    });

    expect(store.has('reviewCard:https://leetcode.com/problems/two-sum/submissions/')).toBe(false);
    expect(store.get('reviewCard:https://leetcode.com/problems/two-sum/')).toMatchObject({
      url: 'https://leetcode.com/problems/two-sum/',
      title: 'Canonical Two Sum',
      note: 'new note',
      reviewCount: 2,
    });
    expect(
      [...store.keys()].filter((key) => key.startsWith(STORAGE_PREFIX)),
    ).toEqual(['reviewCard:https://leetcode.com/problems/two-sum/']);
  });

  it('preserves unrelated cards stored under separate keys', async () => {
    const unrelatedCard = createEmptyCard(
      'https://example.com/problem/2',
      'Three Sum',
    );
    const store = installChromeStorage({
      [storageKeyFor(unrelatedCard.url)]: unrelatedCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const savedCard = createEmptyCard(
      'https://example.com/problem/1',
      'Two Sum',
    );

    await cardStore.saveCard(savedCard);

    expect(store.get(storageKeyFor(savedCard.url))).toEqual(savedCard);
    expect(store.get(storageKeyFor(unrelatedCard.url))).toEqual(unrelatedCard);
  });

  it('returns due cards filtered and sorted by dueAt ascending', async () => {
    const dueEarly = createEmptyCard('https://example.com/problem/1', 'One');
    dueEarly.dueAt = '2026-04-16T09:00:00.000Z';
    const dueLate = createEmptyCard('https://example.com/problem/2', 'Two');
    dueLate.dueAt = '2026-04-16T11:00:00.000Z';
    const dueMiddle = createEmptyCard('https://example.com/problem/3', 'Three');
    dueMiddle.dueAt = '2026-04-16T10:00:00.000Z';
    const upcoming = createEmptyCard('https://example.com/problem/4', 'Four');
    upcoming.dueAt = '2026-04-16T13:00:00.000Z';
    const unscheduled = createEmptyCard(
      'https://example.com/problem/5',
      'Five',
    );

    installChromeStorage({
      [storageKeyFor(dueLate.url)]: dueLate,
      [storageKeyFor(upcoming.url)]: upcoming,
      [storageKeyFor(dueEarly.url)]: dueEarly,
      [storageKeyFor(dueMiddle.url)]: dueMiddle,
      [storageKeyFor(unscheduled.url)]: unscheduled,
      legacyEntry: { notACard: true },
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const dueCards = await cardStore.getDueCards(
      new Date('2026-04-16T12:00:00.000Z'),
    );

    expect(dueCards.map((card) => card.url)).toEqual([
      dueEarly.url,
      dueMiddle.url,
      dueLate.url,
    ]);
  });

  it('returns upcoming cards filtered and sorted by dueAt ascending', async () => {
    const upcomingSoon = createEmptyCard(
      'https://example.com/problem/1',
      'One',
    );
    upcomingSoon.dueAt = '2026-04-16T13:00:00.000Z';
    const upcomingLater = createEmptyCard(
      'https://example.com/problem/2',
      'Two',
    );
    upcomingLater.dueAt = '2026-04-16T15:00:00.000Z';
    const upcomingMiddle = createEmptyCard(
      'https://example.com/problem/3',
      'Three',
    );
    upcomingMiddle.dueAt = '2026-04-16T14:00:00.000Z';
    const due = createEmptyCard('https://example.com/problem/4', 'Four');
    due.dueAt = '2026-04-16T11:00:00.000Z';
    const unscheduled = createEmptyCard(
      'https://example.com/problem/5',
      'Five',
    );

    installChromeStorage({
      [storageKeyFor(upcomingLater.url)]: upcomingLater,
      [storageKeyFor(due.url)]: due,
      [storageKeyFor(upcomingSoon.url)]: upcomingSoon,
      [storageKeyFor(upcomingMiddle.url)]: upcomingMiddle,
      [storageKeyFor(unscheduled.url)]: unscheduled,
      legacyEntry: { notACard: true },
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();
    const upcomingCards = await cardStore.getUpcomingCards(
      new Date('2026-04-16T12:00:00.000Z'),
    );

    expect(upcomingCards.map((card) => card.url)).toEqual([
      upcomingSoon.url,
      upcomingMiddle.url,
      upcomingLater.url,
    ]);
  });

  it('deletes a saved card by normalized URL', async () => {
    const savedCard = createEmptyCard(
      'https://example.com/problem/1?utm_source=test#editorial',
      'Two Sum',
    );
    const store = installChromeStorage({
      [storageKeyFor(savedCard.url)]: savedCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();

    await cardStore.deleteCard(
      'https://example.com/problem/1?utm_medium=email#solutions',
    );

    expect(store.has(storageKeyFor(savedCard.url))).toBe(false);
    await expect(cardStore.getCard(savedCard.url)).resolves.toBeNull();
  });

  it('removes deleted cards from due and upcoming queries', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'One');
    dueCard.dueAt = '2026-04-16T09:00:00.000Z';
    const upcomingCard = createEmptyCard('https://example.com/problem/2', 'Two');
    upcomingCard.dueAt = '2026-04-16T14:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();

    await cardStore.deleteCard(dueCard.url);

    await expect(
      cardStore.getDueCards(new Date('2026-04-16T12:00:00.000Z')),
    ).resolves.toEqual([]);
    await expect(
      cardStore.getUpcomingCards(new Date('2026-04-16T12:00:00.000Z')),
    ).resolves.toEqual([upcomingCard]);
  });

  it('removes a deleted upcoming card from upcoming queries', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'One');
    dueCard.dueAt = '2026-04-16T09:00:00.000Z';
    const upcomingCard = createEmptyCard('https://example.com/problem/2', 'Two');
    upcomingCard.dueAt = '2026-04-16T14:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    const { createCardStore } = await import('./storage');
    const cardStore = createCardStore();

    await cardStore.deleteCard(upcomingCard.url);

    await expect(
      cardStore.getUpcomingCards(new Date('2026-04-16T12:00:00.000Z')),
    ).resolves.toEqual([]);
    await expect(
      cardStore.getDueCards(new Date('2026-04-16T12:00:00.000Z')),
    ).resolves.toEqual([dueCard]);
  });
});
