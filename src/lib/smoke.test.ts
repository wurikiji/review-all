import { describe, expect, it } from 'vitest';

describe('test environment', () => {
  it('loads the shared domain test environment', () => {
    expect(typeof window).toBe('object');
    expect(typeof document).toBe('object');
  });
});
