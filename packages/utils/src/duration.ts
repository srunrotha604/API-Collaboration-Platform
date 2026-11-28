export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) {
    return "N/A";
  }

  if (ms < 1000) {
    return `${Math.round(ms)} ms`;
  }

  if (ms < 60_000) {
    return `${(ms / 1000).toFixed(2)} s`;
  }

  const minutes = Math.floor(ms / 60_000);
  const seconds = ((ms % 60_000) / 1000).toFixed(1);

  return `${minutes}m ${seconds}s`;
}
