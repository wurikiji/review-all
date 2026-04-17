import { describe, expect, it } from 'vitest';
import popupPageSource from './+page.svelte?raw';

describe('popup route shell', () => {
  it('defines the popup heading', () => {
    expect(popupPageSource).toContain('LC FSRS');
  });
});
