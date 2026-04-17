import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import PopupPage from './+page.svelte';

describe('popup route shell', () => {
  it('renders the popup heading', () => {
    render(PopupPage);

    expect(screen.getByText('LC FSRS')).toBeInTheDocument();
  });
});
