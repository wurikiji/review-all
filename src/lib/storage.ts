import { isSamePagePrefixCandidate, normalizeProblemUrl } from './url';
import type { ReviewCard } from './types';

const STORAGE_PREFIX = 'reviewCard:';

export function createCardStore() {
  async function getAllCards(): Promise<Record<string, ReviewCard>> {
    const result = await chrome.storage.local.get(null);
    const cards: Record<string, ReviewCard> = {};
    const selectedKeys: Record<string, string> = {};

    for (const [key, value] of Object.entries(result)) {
      if (!key.startsWith(STORAGE_PREFIX) || !isReviewCard(value)) {
        continue;
      }

      const normalizedUrl = normalizeProblemUrl(value.url);
      const canonicalKey = storageKeyFor(normalizedUrl);
      const existingKey = selectedKeys[normalizedUrl];

      if (existingKey === canonicalKey && key !== canonicalKey) {
        continue;
      }

      cards[normalizedUrl] = withMetadataDefaults({
        ...value,
        url: normalizedUrl,
      });
      selectedKeys[normalizedUrl] = key;
    }

    return cards;
  }

  return {
    getAllCards,

    async getCard(url: string): Promise<ReviewCard | null> {
      const normalizedUrl = normalizeProblemUrl(url);
      const result = await chrome.storage.local.get(storageKeyFor(normalizedUrl));
      const card = result[storageKeyFor(normalizedUrl)];

      if (isReviewCard(card)) {
        return withMetadataDefaults({ ...card, url: normalizedUrl });
      }

      const allCards = await getAllCards();
      const legacyCard = allCards[normalizedUrl];

      if (legacyCard) {
        return legacyCard;
      }

      return null;
    },

    async saveCard(card: ReviewCard): Promise<void> {
      const normalizedUrl = normalizeProblemUrl(card.url);
      const canonicalKey = storageKeyFor(normalizedUrl);
      const result = await chrome.storage.local.get(null);
      const duplicateKeys = Object.entries(result)
        .filter(
          ([key, value]) =>
            key !== canonicalKey &&
            key.startsWith(STORAGE_PREFIX) &&
            isReviewCard(value) &&
            normalizeProblemUrl(value.url) === normalizedUrl,
        )
        .map(([key]) => key);

      await chrome.storage.local.set({
        [canonicalKey]: withMetadataDefaults({
          ...card,
          url: normalizedUrl,
        }),
      });

      if (duplicateKeys.length) {
        await chrome.storage.local.remove(duplicateKeys);
      }
    },

    async deleteCard(url: string): Promise<void> {
      const normalizedUrl = normalizeProblemUrl(url);
      const result = await chrome.storage.local.get(null);
      const keysToRemove = Object.entries(result)
        .filter(
          ([key, value]) =>
            key.startsWith(STORAGE_PREFIX) &&
            isReviewCard(value) &&
            normalizeProblemUrl(value.url) === normalizedUrl,
        )
        .map(([key]) => key);

      if (!keysToRemove.length) {
        keysToRemove.push(storageKeyFor(normalizedUrl));
      }

      await chrome.storage.local.remove(keysToRemove);
    },

    async getDueCards(now = new Date()): Promise<ReviewCard[]> {
      const allCards = await getAllCards();
      return Object.values(allCards)
        .filter((card) => card.dueAt !== null && new Date(card.dueAt) <= now)
        .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
    },

    async getUpcomingCards(now = new Date()): Promise<ReviewCard[]> {
      const allCards = await getAllCards();
      return Object.values(allCards)
        .filter((card) => card.dueAt !== null && new Date(card.dueAt) > now)
        .sort((left, right) => compareDueAt(left.dueAt, right.dueAt));
    },

    async findSamePageCandidates(url: string): Promise<ReviewCard[]> {
      const normalizedUrl = normalizeProblemUrl(url);
      const allCards = Object.values(await getAllCards());

      return allCards.filter(
        (card) =>
          card.url !== normalizedUrl &&
          isSamePagePrefixCandidate(card.url, normalizedUrl),
      );
    },
  };
}

function storageKeyFor(normalizedUrl: string): string {
  return `${STORAGE_PREFIX}${normalizedUrl}`;
}

function withMetadataDefaults(card: ReviewCard): ReviewCard {
  return {
    ...card,
    note: card.note ?? '',
    tags: card.tags ?? [],
  };
}

function isReviewCard(value: unknown): value is ReviewCard {
  return (
    typeof value === 'object' &&
    value !== null &&
    'url' in value &&
    typeof (value as { url?: unknown }).url === 'string'
  );
}

function compareDueAt(left: string | null, right: string | null): number {
  const leftTime = left ? new Date(left).getTime() : Number.POSITIVE_INFINITY;
  const rightTime = right ? new Date(right).getTime() : Number.POSITIVE_INFINITY;

  return leftTime - rightTime;
}
