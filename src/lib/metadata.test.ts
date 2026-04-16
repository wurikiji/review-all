import { describe, expect, it } from 'vitest';
import { parseTagsInput } from './metadata';

describe('parseTagsInput', () => {
  it('splits tags on hash, trims spaces, and ignores empty segments', () => {
    expect(parseTagsInput('#array# two pointers ## revisit ')).toEqual([
      'array',
      'two pointers',
      'revisit',
    ]);
  });

  it('deduplicates tags case-insensitively while keeping first-entered casing', () => {
    expect(parseTagsInput('#Array#two pointers#array#Two Pointers#Graph')).toEqual([
      'Array',
      'two pointers',
      'Graph',
    ]);
  });
});
