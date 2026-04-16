import { describe, expect, it } from 'vitest';
import { normalizeProblemUrl } from './url';

describe('normalizeProblemUrl', () => {
  it('removes fragments and tracking params', () => {
    expect(
      normalizeProblemUrl(
        'https://example.com/problem/1?utm_source=test&id=7#editor',
      ),
    ).toBe('https://example.com/problem/1?id=7');
  });

  it('rejects unsupported protocols', () => {
    expect(() => normalizeProblemUrl('chrome://extensions')).toThrow(
      'Unsupported URL protocol',
    );
  });
});
