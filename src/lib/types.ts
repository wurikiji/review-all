export type FsrsGrade = 'Again' | 'Hard' | 'Good' | 'Easy';

export type ReviewKind = 'first' | 'same-day' | 'inter-day';

export interface ReviewLogEntry {
  reviewedAt: string;
  grade: FsrsGrade;
  dueAt: string;
  stability: number;
  difficulty: number;
  reviewKind: ReviewKind;
}

export interface ReviewCard {
  url: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastReviewedAt: string | null;
  dueAt: string | null;
  stability: number | null;
  difficulty: number | null;
  reviewCount: number;
  lapseCount: number;
  history: ReviewLogEntry[];
  note: string;
  tags: string[];
}
