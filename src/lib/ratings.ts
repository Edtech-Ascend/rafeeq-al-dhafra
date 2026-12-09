// Ratings: fair ranking that rewards good, proven service.
export type RatingStats = { avg: number; count: number; jobs: number };

const PRIOR_MEAN = 4; // a new person starts as "good", not "perfect"
const PRIOR_WEIGHT = 3; // ... and needs a few real reviews to move far from it

/**
 * Score used to order lists (higher first). A Bayesian average, so one 5-star review
 * does not beat twenty 4.9-star ones, plus a small bonus for completed jobs.
 */
export function rankScore({ avg, count, jobs }: RatingStats) {
  const bayes = (PRIOR_MEAN * PRIOR_WEIGHT + avg * count) / (PRIOR_WEIGHT + count);
  return bayes + Math.min(jobs, 30) * 0.005;
}

export function isTopRated({ avg, count }: Pick<RatingStats, "avg" | "count">) {
  return count >= 3 && avg >= 4.7;
}

export function roundStars(avg: number) {
  return Math.round(avg * 10) / 10;
}

export const STAR_FACES = ["😞", "😕", "🙂", "😀", "🤩"] as const;
