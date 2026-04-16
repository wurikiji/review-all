import { describe, expect, it } from 'vitest';
import { formatDueStatus } from './time';

describe('formatDueStatus', () => {
  it('returns Due now when the timestamp is in the past', () => {
    expect(
      formatDueStatus(
        Date.UTC(2026, 3, 16, 9, 0, 0),
        Date.UTC(2026, 3, 16, 10, 0, 0),
      ),
    ).toBe('Due now');
  });

  it('returns hour text for near-future timestamps', () => {
    expect(
      formatDueStatus(
        Date.UTC(2026, 3, 16, 13, 0, 0),
        Date.UTC(2026, 3, 16, 10, 0, 0),
      ),
    ).toBe('Due in 3h');
  });
});
