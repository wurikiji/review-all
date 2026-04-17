import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('extension build configuration', () => {
  it('uses a static manifest and no longer depends on CRXJS dev-server wiring', () => {
    const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as {
      devDependencies?: Record<string, string>;
    };

    expect(existsSync('static/manifest.json')).toBe(true);
    expect(existsSync('manifest.config.ts')).toBe(false);
    expect(packageJson.devDependencies?.['@crxjs/vite-plugin']).toBeUndefined();
  });
});
