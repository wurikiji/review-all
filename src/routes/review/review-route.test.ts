import { describe, expect, it } from 'vitest';
import reviewPageSource from './+page.svelte?raw';

describe('review route shell', () => {
  it('defines the review queue heading', () => {
    expect(reviewPageSource).toContain('Review Queue');
  });
});
