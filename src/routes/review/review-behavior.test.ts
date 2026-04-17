import { readFile, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { compile } from 'svelte/compiler';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from '../../lib/fsrs';
import { normalizeProblemUrl } from '../../lib/url';
import type { FsrsGrade, ReviewCard, ReviewKind } from '../../lib/types';

const STORAGE_PREFIX = 'reviewCard:';

let mountedComponent: object | undefined;
let mountTarget: HTMLDivElement | undefined;

afterEach(async () => {
  if (mountedComponent) {
    const { flushSync, unmount } = await loadSvelteClientRuntime();

    flushSync(() => unmount(mountedComponent!));
    mountedComponent = undefined;
  }

  mountTarget?.remove();
  mountTarget = undefined;
  vi.unstubAllGlobals();
});

describe('review route', () => {
  it('renders due/upcoming/history sections with navigation-only rows', async () => {
    const dueCard = createEmptyCard(
      'https://leetcode.com/problems/two-sum/?envType=test',
      'Two Sum',
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createEmptyCard(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });

    await renderReviewPage();

    const dueSection = await screen.findByTestId('due-card');
    const upcomingSection = screen.getByTestId('upcoming-card');
    const historySection = screen.getByTestId('history-card');

    expect(within(dueSection).getByRole('link', { name: 'Two Sum' })).toHaveAttribute(
      'href',
      normalizeProblemUrl(dueCard.url),
    );
    expect(within(dueSection).queryByRole('button', { name: 'Again' })).not.toBeInTheDocument();
    expect(within(dueSection).queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
    expect(
      within(upcomingSection).getByRole('link', { name: '3Sum' }),
    ).toHaveAttribute('target', '_blank');
    expect(
      within(historySection).getByRole('heading', { name: 'Recent History' }),
    ).toBeInTheDocument();
  });

  it('shows tags on queue rows when metadata exists', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    dueCard.tags = ['Array', 'Hash Map'];

    installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });

    await renderReviewPage();

    const dueSection = await screen.findByTestId('due-card');
    expect(within(dueSection).getByText('Array')).toBeInTheDocument();
    expect(within(dueSection).getByText('Hash Map')).toBeInTheDocument();
  });

  it('edits note and tags from a queue row metadata form', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
    });
    const user = userEvent.setup();

    await renderReviewPage();

    const dueSection = await screen.findByTestId('due-card');
    await user.click(
      within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }),
    );
    const noteField = await screen.findByLabelText('Note for Two Sum');
    const tagsField = screen.getByLabelText('Tags for Two Sum');
    await user.type(
      noteField,
      'Review prefix sums',
    );
    await user.type(
      tagsField,
      '#Prefix Sum#Array',
    );
    await user.click(
      screen.getByRole('button', { name: 'Save metadata for Two Sum' }),
    );

    await waitFor(() => {
      expect(store.get(storageKeyFor(dueCard.url))).toMatchObject({
        note: 'Review prefix sums',
        tags: ['Prefix Sum', 'Array'],
      });
    });
    expect(within(dueSection).getByText('Prefix Sum')).toBeInTheDocument();
    expect(within(dueSection).getByText('Array')).toBeInTheDocument();
  });

  it('shows a page-level error when saving metadata fails', async () => {
    const dueCard = createEmptyCard('https://example.com/problem/1', 'Two Sum');
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';
    const set = vi.fn(async () => {
      throw new Error('Storage unavailable');
    });
    const user = userEvent.setup();

    installChromeStorage(
      {
        [storageKeyFor(dueCard.url)]: dueCard,
      },
      { set },
    );

    await renderReviewPage();

    const dueSection = await screen.findByTestId('due-card');
    await user.click(
      within(dueSection).getByRole('button', { name: 'Edit metadata for Two Sum' }),
    );
    const noteField = await screen.findByLabelText('Note for Two Sum');
    await user.type(
      noteField,
      'Review prefix sums',
    );
    await user.click(
      screen.getByRole('button', { name: 'Save metadata for Two Sum' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage unavailable');
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('deletes a due card after inline confirmation and keeps upcoming and history synced', async () => {
    const dueCard = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      [{ reviewedAt: '2026-04-15T09:00:00.000Z', grade: 'Good' }],
    );
    dueCard.dueAt = '2026-04-16T00:00:00.000Z';

    const upcomingCard = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      [{ reviewedAt: '2026-04-15T10:00:00.000Z', grade: 'Easy' }],
    );
    upcomingCard.dueAt = '2999-04-18T00:00:00.000Z';

    const { store } = installChromeStorage({
      [storageKeyFor(dueCard.url)]: dueCard,
      [storageKeyFor(upcomingCard.url)]: upcomingCard,
    });
    const user = userEvent.setup();

    await renderReviewPage();

    const dueSection = await screen.findByTestId('due-card');
    const upcomingSection = screen.getByTestId('upcoming-card');
    const historySection = screen.getByTestId('history-card');

    await user.click(
      within(dueSection).getByRole('button', { name: 'Remove Two Sum from queue' }),
    );
    expect(within(dueSection).getByText('Remove this page permanently?')).toBeInTheDocument();
    await user.click(within(dueSection).getByRole('button', { name: 'Confirm remove' }));

    await waitFor(() => {
      expect(store.has(storageKeyFor(dueCard.url))).toBe(false);
    });
    expect(within(dueSection).queryByRole('link', { name: 'Two Sum' })).not.toBeInTheDocument();
    expect(within(dueSection).getByText('No cards.')).toBeInTheDocument();
    expect(within(upcomingSection).getByRole('link', { name: '3Sum' })).toBeInTheDocument();
    expect(within(historySection).queryByRole('link', { name: 'Two Sum' })).not.toBeInTheDocument();
  });

  it('renders recent history in most-recent-first order and caps it at 20 rows', async () => {
    const alpha = createCardWithHistory(
      'https://leetcode.com/problems/two-sum/',
      'Two Sum',
      Array.from({ length: 11 }, (_, index) => ({
        reviewedAt: `2026-04-${String(index + 1).padStart(2, '0')}T12:00:00.000Z`,
        grade: index % 2 === 0 ? 'Good' : 'Hard',
      })),
    );

    const beta = createCardWithHistory(
      'https://leetcode.com/problems/3sum/',
      '3Sum',
      Array.from({ length: 11 }, (_, index) => ({
        reviewedAt: `2026-04-${String(index + 12).padStart(2, '0')}T12:00:00.000Z`,
        grade: index % 2 === 0 ? 'Easy' : 'Again',
      })),
    );

    installChromeStorage({
      [storageKeyFor(alpha.url)]: alpha,
      [storageKeyFor(beta.url)]: beta,
    });

    await renderReviewPage();

    const historySection = await screen.findByTestId('history-card');
    const rows = within(historySection).getAllByRole('row');

    expect(rows).toHaveLength(21);
    expect(within(rows[1] as HTMLElement).getByRole('link', { name: '3Sum' })).toBeInTheDocument();
    expect(
      within(rows[20] as HTMLElement).getByText('2026-04-03T12:00:00.000Z'),
    ).toBeInTheDocument();
    expect(
      within(historySection).queryByText('2026-04-02T12:00:00.000Z'),
    ).not.toBeInTheDocument();
  });
});

async function renderReviewPage() {
  const ReviewPage = await loadCompiledComponent('src/routes/review/+page.svelte');
  const { flushSync, mount } = await loadSvelteClientRuntime();

  mountTarget = document.createElement('div');
  document.body.appendChild(mountTarget);
  mountedComponent = mount(ReviewPage, { target: mountTarget });
  flushSync();
}

async function loadSvelteClientRuntime() {
  const runtimeUrl = pathToFileURL(
    resolve(process.cwd(), 'node_modules/svelte/src/index-client.js'),
  ).href;

  return import(runtimeUrl);
}

async function loadCompiledComponent(sourcePath: string) {
  const absolutePath = resolve(process.cwd(), sourcePath);
  const source = await readFile(absolutePath, 'utf8');
  const compiled = compile(source, {
    filename: absolutePath,
    generate: 'client',
  });
  const tempModulePath = join(
    dirname(absolutePath),
    `.vitest-svelte-review-${randomUUID()}.mjs`,
  );

  await writeFile(tempModulePath, compiled.js.code, 'utf8');

  try {
    const moduleUrl = `${pathToFileURL(tempModulePath).href}?t=${Date.now()}`;
    const componentModule = await import(moduleUrl);

    return componentModule.default;
  } finally {
    await rm(tempModulePath, { force: true });
  }
}

function storageKeyFor(url: string) {
  return `${STORAGE_PREFIX}${normalizeProblemUrl(url)}`;
}

function installChromeStorage(
  initialEntries: Record<string, unknown> = {},
  {
    get,
    set,
  }: {
    get?: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
    set?: (entries: Record<string, unknown>) => Promise<void>;
  } = {},
) {
  const store = new Map<string, unknown>(Object.entries(initialEntries));

  vi.stubGlobal('chrome', {
    storage: {
      local: {
        async get(keys: string | string[] | null) {
          if (get) {
            return get(keys);
          }

          if (keys === null) {
            return Object.fromEntries(store.entries());
          }

          if (typeof keys === 'string') {
            return { [keys]: store.get(keys) };
          }

          return Object.fromEntries(keys.map((key) => [key, store.get(key)]));
        },
        async remove(keys: string | string[]) {
          const allKeys = Array.isArray(keys) ? keys : [keys];

          for (const key of allKeys) {
            store.delete(key);
          }
        },
        async set(entries: Record<string, unknown>) {
          if (set) {
            return set(entries);
          }

          for (const [key, value] of Object.entries(entries)) {
            store.set(key, value);
          }
        },
      },
    },
  } as typeof chrome);

  return { store };
}

function createCardWithHistory(
  url: string,
  title: string,
  history: Array<{
    reviewedAt: string;
    grade: FsrsGrade;
    reviewKind?: ReviewKind;
  }>,
): ReviewCard {
  const card = createEmptyCard(url, title);
  card.history = history.map((entry) => ({
    reviewedAt: entry.reviewedAt,
    grade: entry.grade,
    dueAt: '2026-04-18T00:00:00.000Z',
    stability: 2.3,
    difficulty: 5.4,
    reviewKind: entry.reviewKind ?? 'inter-day',
  }));
  return card;
}
