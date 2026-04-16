import { normalizeProblemUrl } from './url';
import type { ReviewCard } from './types';

const STORAGE_KEY = 'reviewCards';

export function createCardStore() {
  async function getAllCards(): Promise<Record<string, ReviewCard>> {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return (result[STORAGE_KEY] as Record<string, ReviewCard> | undefined) ?? {};
  }

  return {
    getAllCards,

    async getCard(url: string): Promise<ReviewCard | null> {
      const allCards = await getAllCards();
      return allCards[normalizeProblemUrl(url)] ?? null;
    },

    async saveCard(card: ReviewCard): Promise<void> {
      const normalizedUrl = normalizeProblemUrl(card.url);
      const initialCards = await getAllCards();
      const latestCards = await getAllCards();
      await chrome.storage.local.set({
        [STORAGE_KEY]: {
          ...initialCards,
          ...latestCards,
          [normalizedUrl]: { ...card, url: normalizedUrl },
        },
      });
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

function compareDueAt(left: string | null, right: string | null): number {
  const leftTime = left ? new Date(left).getTime() : Number.POSITIVE_INFINITY;
  const rightTime = right ? new Date(right).getTime() : Number.POSITIVE_INFINITY;

  return leftTime - rightTime;
}
