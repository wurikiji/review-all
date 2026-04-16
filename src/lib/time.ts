export function formatDueStatus(dueAtMs: number, nowMs = Date.now()): string {
  const diff = dueAtMs - nowMs;

  if (diff <= 0) {
    return 'Due now';
  }

  const hours = Math.ceil(diff / (60 * 60 * 1000));
  if (hours < 24) {
    return `Due in ${hours}h`;
  }

  const days = Math.ceil(hours / 24);
  return `Due in ${days}d`;
}
