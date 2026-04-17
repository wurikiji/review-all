import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { screen } from '@testing-library/svelte';
import { compile } from 'svelte/compiler';
import { afterEach, describe, expect, it } from 'vitest';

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
});

describe('review route shell', () => {
  it('renders the review queue heading', async () => {
    const ReviewPage = await loadCompiledComponent('src/routes/review/+page.svelte');
    const { flushSync, mount } = await loadSvelteClientRuntime();

    mountTarget = document.createElement('div');
    document.body.appendChild(mountTarget);
    mountedComponent = mount(ReviewPage, { target: mountTarget });
    flushSync();

    expect(screen.getByText('Review Queue')).toBeInTheDocument();
  });
});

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
  const tempDir = await mkdtemp(resolve(process.cwd(), '.vitest-svelte-review-'));
  const tempModulePath = join(tempDir, 'component.mjs');

  await writeFile(tempModulePath, compiled.js.code, 'utf8');

  try {
    const moduleUrl = `${pathToFileURL(tempModulePath).href}?t=${Date.now()}`;
    const componentModule = await import(moduleUrl);

    return componentModule.default;
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}
