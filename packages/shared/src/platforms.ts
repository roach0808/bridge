/** Lowercase letters and digits only, so spacing, case and punctuation never decide a match. */
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * Whether a platform's name answers what was typed into a platform picker:
 * "third", "thirdbridge" and "Third-Bridge" all find "Third Bridge", "tegus"
 * finds "AlphaSense / Tegus", "ateam" finds "A.Team". Nothing typed matches all.
 */
export function platformNameMatches(name: string, query: string): boolean {
  const q = squash(query);
  return !q || squash(name).includes(q);
}
