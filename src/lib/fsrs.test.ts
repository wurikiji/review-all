import { describe, expect, it } from 'vitest';
import { applyFsrsReview, createEmptyCard } from './fsrs';

describe('FSRS scheduler', () => {
  it('creates a first review result from a new card', () => {
    const result = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T10:00:00.000Z'),
    );

    expect(result.card.reviewCount).toBe(1);
    expect(result.card.difficulty).not.toBeNull();
    expect(result.card.stability).not.toBeNull();
    expect(result.card.dueAt).not.toBeNull();
  });

  it('applies the same-day rule when reviewing twice on the same day', () => {
    const first = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T10:00:00.000Z'),
    );

    const second = applyFsrsReview(
      first.card,
      'Hard',
      new Date('2026-04-16T18:00:00.000Z'),
    );

    expect(second.metadata.reviewKind).toBe('same-day');
    expect(second.card.reviewCount).toBe(2);
  });
});
