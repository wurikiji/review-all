const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
]);

const LEETCODE_HOSTS = new Set(['leetcode.com', 'www.leetcode.com']);

export function normalizeProblemUrl(rawUrl: string): string {
  const url = new URL(rawUrl);

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Unsupported URL protocol');
  }

  url.hash = '';

  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.has(key)) {
      url.searchParams.delete(key);
    }
  }

  canonicalizeLeetCodeProblemUrl(url);

  return url.toString();
}

export function isSamePagePrefixCandidate(
  leftRawUrl: string,
  rightRawUrl: string,
): boolean {
  const left = new URL(normalizeProblemUrl(leftRawUrl));
  const right = new URL(normalizeProblemUrl(rightRawUrl));

  if (left.origin !== right.origin) {
    return false;
  }

  if (left.pathname !== right.pathname) {
    return false;
  }

  return left.search === right.search;
}

function canonicalizeLeetCodeProblemUrl(url: URL): void {
  if (!LEETCODE_HOSTS.has(url.hostname)) {
    return;
  }

  const segments = getComparablePathSegments(url.pathname);

  if (segments.length >= 2 && segments[0] === 'problems') {
    url.pathname = `/${segments[0]}/${segments[1]}/`;
  }
}

function getComparablePathSegments(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}
