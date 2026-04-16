import { applyFsrsReview, createEmptyCard } from '../lib/fsrs';
import { parseTagsInput } from '../lib/metadata';
import { createCardStore } from '../lib/storage';
import { formatDueStatus } from '../lib/time';
import type { FsrsGrade, ReviewCard } from '../lib/types';
import { normalizeProblemUrl } from '../lib/url';

export interface ActivePageState {
  url: string;
  normalizedUrl: string;
  title: string;
  status: string;
  isStored: boolean;
  lastReviewedAt: string | null;
  dueAt: string | null;
  note: string;
  tags: string[];
  samePageCandidates: ReviewCard[];
}

const cardStore = createCardStore();

export async function loadActivePageState(): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const card = await cardStore.getCard(activePage.normalizedUrl);
  const samePageCandidates = await getSamePageCandidates(
    activePage,
    activePage.normalizedUrl,
  );

  return toActivePageState(activePage, card, undefined, samePageCandidates);
}

export async function submitReview(
  grade: FsrsGrade,
  targetUrl?: string,
): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const selectedUrl = targetUrl ?? activePage.normalizedUrl;
  const existingCard = await cardStore.getCard(selectedUrl);
  const baseCard = existingCard
    ? { ...existingCard, url: selectedUrl }
    : createEmptyCard(selectedUrl, activePage.title);
  const reviewedAt = new Date();
  const result = applyFsrsReview(baseCard, grade, reviewedAt);

  await cardStore.saveCard(result.card);

  return toActivePageState(
    { ...activePage, normalizedUrl: selectedUrl },
    result.card,
    reviewedAt,
    await getSamePageCandidates(activePage, selectedUrl),
  );
}

export async function saveActivePageMetadata(
  note: string,
  tagsInput: string,
  targetUrl?: string,
): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const selectedUrl = targetUrl ?? activePage.normalizedUrl;
  const existingCard = await cardStore.getCard(selectedUrl);
  const updatedCard = {
    ...(existingCard ?? createEmptyCard(selectedUrl, activePage.title)),
    url: selectedUrl,
    note,
    tags: parseTagsInput(tagsInput),
    updatedAt: new Date().toISOString(),
  };

  await cardStore.saveCard(updatedCard);

  return toActivePageState(
    { ...activePage, normalizedUrl: selectedUrl },
    updatedCard,
    undefined,
    await getSamePageCandidates(activePage, selectedUrl),
  );
}

export async function useSamePageCandidate(
  selectedUrl: string,
): Promise<ActivePageState> {
  const activePage = await getActivePage();
  const currentCard = await cardStore.getCard(activePage.normalizedUrl);

  if (currentCard && currentCard.url !== selectedUrl) {
    await cardStore.deleteCard(currentCard.url);
  }

  const selectedCard = await cardStore.getCard(selectedUrl);

  if (!selectedCard) {
    throw new Error('Selected same-page card not found');
  }

  return toActivePageState(
    { ...activePage, normalizedUrl: selectedCard.url },
    selectedCard,
    undefined,
    [],
  );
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
  samePageCandidates: ReviewCard[] = [],
): ActivePageState {
  return {
    url: activePage.url,
    normalizedUrl: activePage.normalizedUrl,
    title: card?.title || activePage.title,
    status:
      card?.dueAt == null
        ? 'New'
        : formatDueStatus(new Date(card.dueAt).getTime(), now.getTime()),
    isStored: card !== null,
    lastReviewedAt: card?.lastReviewedAt ?? null,
    dueAt: card?.dueAt ?? null,
    note: card?.note ?? '',
    tags: card?.tags ?? [],
    samePageCandidates,
  };
}

async function getSamePageCandidates(
  activePage: { url: string; normalizedUrl: string },
  selectedUrl: string,
): Promise<ReviewCard[]> {
  if (isLeetCodeProblemUrl(activePage.url)) {
    return [];
  }

  const candidates = await cardStore.findSamePageCandidates(activePage.normalizedUrl);

  return candidates.filter((candidate) => candidate.url !== selectedUrl);
}

function isLeetCodeProblemUrl(rawUrl: string): boolean {
  const url = new URL(rawUrl);

  return (
    (url.hostname === 'leetcode.com' || url.hostname === 'www.leetcode.com') &&
    url.pathname.startsWith('/problems/')
  );
}
