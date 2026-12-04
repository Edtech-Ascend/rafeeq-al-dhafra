import "server-only";
import type { RatingStats } from "@/lib/ratings";
import { db } from "./db";

export type ReviewRow = { id: number; author_id: number; author_name: string; author_photo: string; stars: number; text: string; lang: string; created_at: string };
export type ReviewSource = "order" | "help";

const EMPTY: RatingStats = { avg: 0, count: 0, jobs: 0 };

/** Only someone who finished a real order or help request with this person can review them, once. */
export function addReview(authorId: number, source: ReviewSource, sourceId: number, stars: number, text: string, lang: string) {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return false;
  const d = db();
  let target: { target_id: number; place_id: number | null } | undefined;
  if (source === "order") {
    target = d.prepare(
      `SELECT p.owner_id AS target_id, o.place_id FROM orders o JOIN places p ON p.id = o.place_id
       WHERE o.id = ? AND o.visitor_id = ? AND o.status = 'done' AND p.owner_id IS NOT NULL`,
    ).get(sourceId, authorId) as typeof target;
  } else {
    target = d.prepare(
      `SELECT helper_id AS target_id, NULL AS place_id FROM help_requests
       WHERE id = ? AND visitor_id = ? AND status = 'done' AND helper_id IS NOT NULL`,
    ).get(sourceId, authorId) as typeof target;
  }
  if (!target || target.target_id === authorId) return false;
  // Same browser as the person being reviewed: most likely their own second account.
  if (sharesDevice(authorId, target.target_id)) return false;
  const r = d.prepare(
    `INSERT OR IGNORE INTO reviews (author_id, target_id, place_id, source, source_id, stars, text, lang)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(authorId, target.target_id, target.place_id, source, sourceId, stars, text.slice(0, 500), lang);
  return r.changes > 0;
}

export function sharesDevice(a: number, b: number) {
  return !!db().prepare("SELECT 1 FROM user_devices x JOIN user_devices y ON x.device = y.device WHERE x.user_id = ? AND y.user_id = ?").get(a, b);
}

export type AdminReview = { id: number; stars: number; text: string; hidden: number; author_id: number; author_name: string; target_id: number; target_name: string; created_at: string };

/** Latest reviews for the team page, hidden ones included. */
export function latestReviews(limit = 30) {
  return db().prepare(
    `SELECT r.id, r.stars, r.text, r.hidden, r.created_at, a.id AS author_id, a.name AS author_name, t.id AS target_id, t.name AS target_name
     FROM reviews r JOIN users a ON a.id = r.author_id JOIN users t ON t.id = r.target_id ORDER BY r.id DESC LIMIT ?`,
  ).all(limit) as AdminReview[];
}

export function setReviewHidden(id: number, hidden: boolean) {
  return db().prepare("UPDATE reviews SET hidden = ? WHERE id = ?").run(hidden ? 1 : 0, id).changes > 0;
}

export function hasReviewed(authorId: number, source: ReviewSource, sourceId: number) {
  return !!db().prepare("SELECT 1 FROM reviews WHERE author_id = ? AND source = ? AND source_id = ?").get(authorId, source, sourceId);
}

/** Which of these orders/requests the user already reviewed. */
export function reviewedIds(authorId: number, source: ReviewSource): Set<number> {
  const rows = db().prepare("SELECT source_id FROM reviews WHERE author_id = ? AND source = ?").all(authorId, source) as { source_id: number }[];
  return new Set(rows.map((r) => r.source_id));
}

function jobsOf(userId: number) {
  const { n } = db().prepare(
    `SELECT (SELECT COUNT(*) FROM orders o JOIN places p ON p.id = o.place_id WHERE p.owner_id = ? AND o.status = 'done')
          + (SELECT COUNT(*) FROM help_requests WHERE helper_id = ? AND status = 'done') AS n`,
  ).get(userId, userId) as { n: number };
  return n;
}

export function userStats(userId: number): RatingStats {
  const r = db().prepare("SELECT AVG(stars) AS avg, COUNT(*) AS count FROM reviews WHERE target_id = ? AND hidden = 0").get(userId) as { avg: number | null; count: number };
  return { avg: r.avg ?? 0, count: r.count, jobs: jobsOf(userId) };
}

/** Rating of every place, for sorting the map list (one query). */
export function placeStatsAll(): Map<number, RatingStats> {
  const rows = db().prepare(
    `SELECT p.id, AVG(r.stars) AS avg, COUNT(r.id) AS count,
            (SELECT COUNT(*) FROM orders o WHERE o.place_id = p.id AND o.status = 'done') AS jobs
     FROM places p LEFT JOIN reviews r ON r.place_id = p.id GROUP BY p.id`,
  ).all() as { id: number; avg: number | null; count: number; jobs: number }[];
  return new Map(rows.map((r) => [r.id, { avg: r.avg ?? 0, count: r.count, jobs: r.jobs }]));
}

export function placeStats(placeId: number): RatingStats {
  return placeStatsAll().get(placeId) ?? EMPTY;
}

export function reviewsOfPlace(placeId: number, limit = 20) {
  return db().prepare(
    `SELECT r.id, r.author_id, u.name AS author_name, u.photo AS author_photo, r.stars, r.text, r.lang, r.created_at
     FROM reviews r JOIN users u ON u.id = r.author_id WHERE r.place_id = ? AND r.hidden = 0 ORDER BY r.id DESC LIMIT ?`,
  ).all(placeId, limit) as ReviewRow[];
}

export function reviewsOfUser(userId: number, limit = 20) {
  return db().prepare(
    `SELECT r.id, r.author_id, u.name AS author_name, u.photo AS author_photo, r.stars, r.text, r.lang, r.created_at
     FROM reviews r JOIN users u ON u.id = r.author_id WHERE r.target_id = ? AND r.hidden = 0 ORDER BY r.id DESC LIMIT ?`,
  ).all(userId, limit) as ReviewRow[];
}
