import { applyFsrsReview, createEmptyCard } from '../lib/fsrs';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { FsrsGrade, ReviewCard } from '../lib/types';
import { normalizeProblemUrl } from '../lib/url';

export interface ActivePageState {
  url: string;
  normalizedUrl: string;
  title: string;
  status: string;
  lastReviewedAt: string | null;
  dueAt: string | null;
}

const cardStore = createCardStore();

export async function loadActivePageState(): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const card = await cardStore.getCard(activePage.normalizedUrl);

  return toActivePageState(activePage, card);
}

export async function submitReview(
  grade: FsrsGrade,
): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const existingCard = await cardStore.getCard(activePage.normalizedUrl);
  const baseCard = existingCard
    ? { ...existingCard, url: activePage.normalizedUrl, title: activePage.title }
    : createEmptyCard(activePage.normalizedUrl, activePage.title);
  const reviewedAt = new Date();
  const result = applyFsrsReview(baseCard, grade, reviewedAt);

  await cardStore.saveCard(result.card);

  return toActivePageState(activePage, result.card, reviewedAt);
}

async function getActivePage(): Promise<{
  url: string;
  normalizedUrl: string;
  title: string;
}> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url) {
    throw new Error('No active tab URL found');
  }

  const normalizedUrl = normalizeProblemUrl(tab.url);

  return {
    url: tab.url,
    normalizedUrl,
    title: tab.title?.trim() || normalizedUrl,
  };
}

function toActivePageState(
  activePage: { url: string; normalizedUrl: string; title: string },
  card: ReviewCard | null,
  now = new Date(),
): ActivePageState {
  return {
    url: activePage.url,
    normalizedUrl: activePage.normalizedUrl,
    title: card?.title || activePage.title,
    status:
      card?.dueAt == null
        ? 'New'
        : formatDueStatus(new Date(card.dueAt).getTime(), now.getTime()),
    lastReviewedAt: card?.lastReviewedAt ?? null,
    dueAt: card?.dueAt ?? null,
  };
}
