import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('migration cleanup', () => {
  it('no longer depends on React entrypoint files', () => {
    expect(existsSync('src/popup/App.tsx')).toBe(false);
    expect(existsSync('src/review/App.tsx')).toBe(false);
    expect(existsSync('src/popup/index.html')).toBe(false);
    expect(existsSync('src/review/index.html')).toBe(false);
    expect(existsSync('src/popup/main.ts')).toBe(false);
    expect(existsSync('src/review/main.ts')).toBe(false);
  });
});
