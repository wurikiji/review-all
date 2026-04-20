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

  it('treats repeated reviews on the same day as inter-day reviews', () => {
    const first = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T10:00:00.000Z'),
    );

    const second = applyFsrsReview(
      first.card,
      'Easy',
      new Date('2026-04-16T18:00:00.000Z'),
    );

    expect(second.metadata.reviewKind).toBe('inter-day');
    expect(second.card.reviewCount).toBe(2);
    expect(second.card.dueAt).toBe('2026-04-23T18:00:00.000Z');
  });

  it('treats short-gap reviews across midnight UTC as inter-day reviews', () => {
    const first = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T23:50:00.000Z'),
    );

    const second = applyFsrsReview(
      first.card,
      'Hard',
      new Date('2026-04-17T00:10:00.000Z'),
    );

    expect(second.metadata.reviewKind).toBe('inter-day');
    expect(second.card.dueAt).toBe('2026-04-20T00:10:00.000Z');
  });

  it('uses the inter-day path after a full day has elapsed', () => {
    const first = applyFsrsReview(
      createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      'Good',
      new Date('2026-04-16T10:00:00.000Z'),
    );

    const second = applyFsrsReview(
      first.card,
      'Good',
      new Date('2026-04-17T10:01:00.000Z'),
    );

    expect(second.metadata.reviewKind).toBe('inter-day');
    expect(second.card.reviewCount).toBe(2);
    expect(second.card.history.at(-1)?.reviewKind).toBe('inter-day');
  });

  it('rejects corrupted reviewed cards that are missing scheduler values', () => {
    const card = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    card.lastReviewedAt = '2026-04-16T10:00:00.000Z';
    card.reviewCount = 1;

    expect(() =>
      applyFsrsReview(card, 'Good', new Date('2026-04-17T10:01:00.000Z')),
    ).toThrow('Reviewed card is missing FSRS stability or difficulty');
  });

  it('rejects reviewed cards with undefined or absent scheduler values', () => {
    const malformedCard = {
      ...createEmptyCard('https://example.com/problem/1', 'Two Sum'),
      lastReviewedAt: '2026-04-16T10:00:00.000Z',
      reviewCount: 1,
      difficulty: undefined,
    } as unknown as Parameters<typeof applyFsrsReview>[0];

    delete (malformedCard as Record<string, unknown>).stability;

    expect(() =>
      applyFsrsReview(
        malformedCard,
        'Good',
        new Date('2026-04-17T10:01:00.000Z'),
      ),
    ).toThrow('Reviewed card is missing FSRS stability or difficulty');
  });
});
