/** Relative Flux range like `-24h`, `-30m`, `-7d`. */
const TIME_RANGE_RE = /^-(\d+)([mhd])$/;

const UNIT_MS: Record<string, number> = {
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

/** Duration in ms, or null if not a valid relative range (safe to interpolate into Flux when non-null). */
export function parseTimeRangeMs(timeRange: string): number | null {
  const match = TIME_RANGE_RE.exec(timeRange);
  if (!match) return null;
  return Number(match[1]) * UNIT_MS[match[2]];
}
