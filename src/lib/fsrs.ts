import type { FsrsGrade, ReviewCard, ReviewKind } from './types';

const DEFAULT_PARAMETERS = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722,
  0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425,
  0.0912, 0.0658, 0.1542,
] as const;

const INITIAL_STABILITY_BY_GRADE: Record<FsrsGrade, number> = {
  Again: DEFAULT_PARAMETERS[0],
  Hard: DEFAULT_PARAMETERS[1],
  Good: DEFAULT_PARAMETERS[2],
  Easy: DEFAULT_PARAMETERS[3],
};

const GRADE_VALUE: Record<FsrsGrade, number> = {
  Again: 1,
  Hard: 2,
  Good: 3,
  Easy: 4,
};

export function createEmptyCard(url: string, title: string): ReviewCard {
  const now = new Date(0).toISOString();

  return {
    url,
    title,
    createdAt: now,
    updatedAt: now,
    lastReviewedAt: null,
    dueAt: null,
    stability: null,
    difficulty: null,
    reviewCount: 0,
    lapseCount: 0,
    history: [],
    note: '',
    tags: [],
  };
}

export function applyFsrsReview(
  card: ReviewCard,
  grade: FsrsGrade,
  reviewedAt: Date,
): { card: ReviewCard; metadata: { reviewKind: ReviewKind } } {
  const reviewKind = getReviewKind(card.lastReviewedAt, reviewedAt);
  const reviewState =
    reviewKind === 'first' ? null : requireReviewState(card);
  const stability =
    reviewKind === 'first'
      ? INITIAL_STABILITY_BY_GRADE[grade]
      : nextStability(reviewState.stability, grade, reviewKind);
  const difficulty =
    reviewKind === 'first'
      ? initialDifficulty(grade)
      : nextDifficulty(reviewState.difficulty, grade);
  const dueAt = nextDueAt(reviewedAt, stability, grade, reviewKind);
  const reviewedAtIso = reviewedAt.toISOString();
  const dueAtIso = dueAt.toISOString();

  const nextCard: ReviewCard = {
    ...card,
    createdAt: card.reviewCount === 0 ? reviewedAtIso : card.createdAt,
    updatedAt: reviewedAtIso,
    lastReviewedAt: reviewedAtIso,
    dueAt: dueAtIso,
    stability,
    difficulty,
    reviewCount: card.reviewCount + 1,
    lapseCount: grade === 'Again' ? card.lapseCount + 1 : card.lapseCount,
    history: [
      ...card.history,
      {
        reviewedAt: reviewedAtIso,
        grade,
        dueAt: dueAtIso,
        stability,
        difficulty,
        reviewKind,
      },
    ],
  };

  return { card: nextCard, metadata: { reviewKind } };
}

function getReviewKind(
  lastReviewedAt: string | null,
  reviewedAt: Date,
): ReviewKind {
  if (!lastReviewedAt) {
    return 'first';
  }

  const previous = new Date(lastReviewedAt);
  const elapsedMs = reviewedAt.getTime() - previous.getTime();

  return elapsedMs < 24 * 60 * 60 * 1000 ? 'same-day' : 'inter-day';
}

function requireReviewState(card: ReviewCard): {
  stability: number;
  difficulty: number;
} {
  if (card.stability == null || card.difficulty == null) {
    throw new Error('Reviewed card is missing FSRS stability or difficulty');
  }

  return {
    stability: card.stability,
    difficulty: card.difficulty,
  };
}

function initialDifficulty(grade: FsrsGrade): number {
  const gradeValue = GRADE_VALUE[grade];
  return DEFAULT_PARAMETERS[4] - Math.exp(DEFAULT_PARAMETERS[5] * (gradeValue - 1)) + 1;
}

function nextDifficulty(currentDifficulty: number, grade: FsrsGrade): number {
  const delta = -DEFAULT_PARAMETERS[6] * (GRADE_VALUE[grade] - 3);
  const damped = currentDifficulty + (delta * (10 - currentDifficulty)) / 9;
  const easyBase = initialDifficulty('Easy');

  return DEFAULT_PARAMETERS[7] * easyBase + (1 - DEFAULT_PARAMETERS[7]) * damped;
}

function nextStability(
  currentStability: number,
  grade: FsrsGrade,
  reviewKind: ReviewKind,
): number {
  if (reviewKind === 'same-day') {
    return (
      currentStability *
      Math.exp(DEFAULT_PARAMETERS[17] * (GRADE_VALUE[grade] - 3 + DEFAULT_PARAMETERS[18])) *
      Math.pow(currentStability, -DEFAULT_PARAMETERS[19])
    );
  }

  const multiplier =
    grade === 'Again' ? 0.6 : grade === 'Hard' ? 1.2 : grade === 'Good' ? 2 : 3;

  return Math.max(0.1, currentStability * multiplier);
}

function nextDueAt(
  reviewedAt: Date,
  stability: number,
  grade: FsrsGrade,
  reviewKind: ReviewKind,
): Date {
  if (reviewKind === 'same-day') {
    const hours =
      grade === 'Again' ? 1 : grade === 'Hard' ? 6 : grade === 'Good' ? 12 : 24;

    return new Date(reviewedAt.getTime() + hours * 60 * 60 * 1000);
  }

  const days = grade === 'Again' ? 1 : Math.max(1, Math.round(stability));
  return new Date(reviewedAt.getTime() + days * 24 * 60 * 60 * 1000);
}
