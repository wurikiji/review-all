import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('migration cleanup', () => {
  it('no longer depends on React entrypoint files', () => {
    expect(existsSync('src/popup/App.tsx')).toBe(false);
    expect(existsSync('src/review/App.tsx')).toBe(false);
  });
});
