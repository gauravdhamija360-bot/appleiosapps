// First-touch marketing attribution sent by the browser with leads (UTM tags, referrer).
const FIELDS = ['source', 'medium', 'campaign', 'term', 'content', 'referrer', 'landing', 'gclid', 'first_seen'];

/** Keep only known short string fields; returns null when there is nothing useful. */
export function cleanAttribution(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out = {};
  for (const key of FIELDS) {
    const v = input[key];
    if (typeof v === 'string' && v.trim()) out[key] = v.trim().slice(0, 200);
  }
  return Object.keys(out).length ? out : null;
}
