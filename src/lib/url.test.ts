import { describe, expect, it } from 'vitest';
import {
  isSamePagePrefixCandidate,
  normalizeProblemUrl,
} from './url';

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

  it('canonicalizes LeetCode submissions and solutions pages to the base problem URL', () => {
    expect(
      normalizeProblemUrl('https://leetcode.com/problems/two-sum/submissions/'),
    ).toBe('https://leetcode.com/problems/two-sum/');
    expect(
      normalizeProblemUrl(
        'https://leetcode.com/problems/two-sum/solutions/?envType=study-plan-v2',
      ),
    ).toBe('https://leetcode.com/problems/two-sum/?envType=study-plan-v2');
  });

  it('treats a problem page and a deeper same-page subpath as same-page prefix candidates', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/problems/two-sum/',
        'https://example.com/problems/two-sum/submissions/',
      ),
    ).toBe(true);
  });

  it('rejects unrelated paths that only share a string prefix', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/problems/two-sum/',
        'https://example.com/problems/two-sum-ii/',
      ),
    ).toBe(false);
  });

  it('rejects sibling paths that only share a common prefix', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/a/b/c',
        'https://example.com/a/b/d',
      ),
    ).toBe(false);
  });

  it('rejects differing query params on the same path', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/search?q=a',
        'https://example.com/search?q=b',
      ),
    ).toBe(false);
  });

  it('rejects parent-path versus child-path pages', () => {
    expect(
      isSamePagePrefixCandidate(
        'https://example.com/problems/',
        'https://example.com/problems/two-sum/',
      ),
    ).toBe(false);
  });
});
