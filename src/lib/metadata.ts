export function parseTagsInput(input: string): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();

  for (const segment of input.split('#')) {
    const tag = segment.trim();

    if (!tag) {
      continue;
    }

    const normalizedTag = tag.toLowerCase();

    if (seen.has(normalizedTag)) {
      continue;
    }

    seen.add(normalizedTag);
    tags.push(tag);
  }

  return tags;
}
