export type FsrsGrade = 'Again' | 'Hard' | 'Good' | 'Easy';

export interface ReviewLogEntry {
  reviewedAt: string;
  grade: FsrsGrade;
  dueAt: string;
  stability: number;
  difficulty: number;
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
}
