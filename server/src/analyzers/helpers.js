/** Shared helpers for analyzer modules. */

export const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));

/** Map a 0-100 score to a traffic-light status. */
export function statusFor(score) {
  if (score >= 80) return 'good';
  if (score >= 55) return 'warning';
  return 'critical';
}

export const PRIORITY = { HIGH: 'high', MEDIUM: 'medium', LOW: 'low' };

/**
 * Build a standard analyzer result object.
 * @param {object} o
 */
export function result({
  key,
  label,
  score,
  weight = 1,
  summary = '',
  signals = {},
  issues = [],
  recommendations = [],
}) {
  const s = clamp(score);
  return {
    key,
    label,
    score: s,
    weight,
    status: statusFor(s),
    summary,
    signals,
    issues,
    recommendations,
  };
}

export function issue(title, detail, priority = PRIORITY.MEDIUM) {
  return { title, detail, priority };
}
