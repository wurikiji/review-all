import { normalizeProblemUrl } from './url';
import type { ReviewCard } from './types';

const STORAGE_PREFIX = 'reviewCard:';

export function createCardStore() {
  async function getAllCards(): Promise<Record<string, ReviewCard>> {
    const result = await chrome.storage.local.get(null);
    const cards: Record<string, ReviewCard> = {};

    for (const [key, value] of Object.entries(result)) {
      if (!key.startsWith(STORAGE_PREFIX) || !isReviewCard(value)) {
        continue;
      }

      const normalizedUrl = normalizeProblemUrl(value.url);
      cards[normalizedUrl] = { ...value, url: normalizedUrl };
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
        return { ...card, url: normalizedUrl };
      }

      return null;
    },

    async saveCard(card: ReviewCard): Promise<void> {
      const normalizedUrl = normalizeProblemUrl(card.url);
      await chrome.storage.local.set({
        [storageKeyFor(normalizedUrl)]: { ...card, url: normalizedUrl },
      });
    },

    async deleteCard(url: string): Promise<void> {
      const normalizedUrl = normalizeProblemUrl(url);
      await chrome.storage.local.remove(storageKeyFor(normalizedUrl));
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
  };
}

function storageKeyFor(normalizedUrl: string): string {
  return `${STORAGE_PREFIX}${normalizedUrl}`;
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
