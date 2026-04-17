import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ReviewPage from './+page.svelte';

describe('review route shell', () => {
  it('renders the review queue heading', () => {
    render(ReviewPage);

    expect(screen.getByText('Review Queue')).toBeInTheDocument();
  });
});
