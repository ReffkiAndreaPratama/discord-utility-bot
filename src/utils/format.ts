/**
 * Parse a duration string like 30s, 10m, 2h, 1d, 1w into milliseconds.
 * Returns null if the format is unrecognised.
 */
export function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(s|m|h|d|w)$/i);
  if (!match) return null;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000,
  };
  return value * multipliers[unit];
}

/** Human-readable duration from milliseconds, e.g. 90 000 → "1m 30s" */
export function formatDuration(ms: number): string {
  const parts: string[] = [];
  const weeks = Math.floor(ms / 604_800_000); if (weeks)  { parts.push(`${weeks}w`);  ms %= 604_800_000; }
  const days  = Math.floor(ms / 86_400_000);  if (days)   { parts.push(`${days}d`);   ms %= 86_400_000; }
  const hours = Math.floor(ms / 3_600_000);   if (hours)  { parts.push(`${hours}h`);  ms %= 3_600_000; }
  const mins  = Math.floor(ms / 60_000);      if (mins)   { parts.push(`${mins}m`);   ms %= 60_000; }
  const secs  = Math.floor(ms / 1_000);       if (secs)   { parts.push(`${secs}s`); }
  return parts.join(' ') || '0s';
}

/** Escape Discord markdown characters in user-supplied text */
export function escapeMarkdown(text: string): string {
  return text.replace(/([\\*_`~|>])/g, '\\$1');
}

/** Clamp a string to maxLen characters */
export function truncate(str: string, maxLen = 1024): string {
  return str.length > maxLen ? str.slice(0, maxLen - 3) + '...' : str;
}
