import "server-only";
import { levelOf, NO_SHOW_FREEZE, OPEN_LIMIT, type Level, type ReportKind } from "@/lib/trust";
import { db } from "./db";

export type TrustInfo = { level: Level; done: number; noShows: number; frozen: boolean; verified: boolean };

/** Sample people count as checked by the team. */
const VERIFIED_SQL = "(u.phone_verified = 1 OR u.id_verified != '' OR u.team_verified = 1 OR u.is_sample = 1)";

export function trustOf(userId: number): TrustInfo {
  const r = db().prepare(
    `SELECT ${VERIFIED_SQL} AS verified, u.frozen,
       (SELECT COUNT(*) FROM orders WHERE visitor_id = u.id AND status = 'done')
       + (SELECT COUNT(*) FROM help_requests WHERE visitor_id = u.id AND status = 'done') AS done,
       (SELECT COUNT(*) FROM orders WHERE visitor_id = u.id AND status = 'noshow') AS no_shows,
       (SELECT COUNT(*) FROM reports WHERE target_id = u.id AND status = 'open') AS open_reports
     FROM users u WHERE u.id = ?`,
  ).get(userId) as { verified: number; frozen: number; done: number; no_shows: number; open_reports: number } | undefined;
  if (!r) return { level: "new", done: 0, noShows: 0, frozen: false, verified: false };
  return {
    level: levelOf({ verified: r.verified === 1, done: r.done, openReports: r.open_reports }),
    done: r.done, noShows: r.no_shows, frozen: r.frozen === 1, verified: r.verified === 1,
  };
}

/** Why this visitor may not place this order now, or null when they may. */
export function orderBlocked(visitorId: number, ownerId: number, delivery: boolean): "frozen" | "limit" | "delivery" | "verifiedOnly" | "blocked" | null {
  const t = trustOf(visitorId);
  if (t.frozen) return "frozen";
  if (isBlocked(visitorId, ownerId)) return "blocked";
  const owner = db().prepare("SELECT verified_only FROM users WHERE id = ?").get(ownerId) as { verified_only: number } | undefined;
  if (owner?.verified_only && !t.verified) return "verifiedOnly";
  if (delivery && !t.verified) return "delivery";
  const open = (db().prepare("SELECT COUNT(*) AS n FROM orders WHERE visitor_id = ? AND status IN ('new','accepted')").get(visitorId) as { n: number }).n;
  return open >= OPEN_LIMIT[t.level] ? "limit" : null;
}

/** After a no-show: freeze the visitor at the second one. */
export function afterNoShow(visitorId: number) {
  if (trustOf(visitorId).noShows >= NO_SHOW_FREEZE) db().prepare("UPDATE users SET frozen = 1 WHERE id = ?").run(visitorId);
}

// ---------- block ----------
export function isBlocked(a: number, b: number) {
  return !!db().prepare("SELECT 1 FROM blocks WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)").get(a, b, b, a);
}
export function iBlocked(userId: number, otherId: number) {
  return !!db().prepare("SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?").get(userId, otherId);
}
export function setBlock(userId: number, otherId: number, on: boolean) {
  if (userId === otherId) return;
  if (on) db().prepare("INSERT OR IGNORE INTO blocks (user_id, blocked_id) VALUES (?, ?)").run(userId, otherId);
  else db().prepare("DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?").run(userId, otherId);
}

// ---------- reports ----------
export function addReport(reporterId: number, r: { kind: ReportKind; targetId: number | null; placeId: number | null; chatId: number | null; note: string }) {
  if (r.targetId === reporterId) return false;
  // One open report per person about the same thing.
  const dup = db().prepare(
    "SELECT 1 FROM reports WHERE reporter_id = ? AND kind = ? AND target_id IS ? AND place_id IS ? AND status = 'open'",
  ).get(reporterId, r.kind, r.targetId, r.placeId);
  if (dup) return true;
  db().prepare("INSERT INTO reports (reporter_id, target_id, place_id, chat_id, kind, note) VALUES (?, ?, ?, ?, ?, ?)")
    .run(reporterId, r.targetId, r.placeId, r.chatId, r.kind, r.note.slice(0, 500));
  return true;
}

export type ReportRow = { id: number; kind: string; note: string; created_at: string; chat_id: number | null;
  reporter_id: number; reporter_name: string; target_id: number | null; target_name: string | null; place_id: number | null; place_name: string | null };

export function openReports(): ReportRow[] {
  return db().prepare(
    `SELECT r.id, r.kind, r.note, r.created_at, r.chat_id, r.reporter_id, a.name AS reporter_name,
            COALESCE(r.target_id, p.owner_id) AS target_id, t.name AS target_name, r.place_id, p.name AS place_name
     FROM reports r JOIN users a ON a.id = r.reporter_id LEFT JOIN places p ON p.id = r.place_id
     LEFT JOIN users t ON t.id = COALESCE(r.target_id, p.owner_id)
     WHERE r.status = 'open' ORDER BY r.id DESC LIMIT 100`,
  ).all() as ReportRow[];
}

export function closeReport(id: number) {
  db().prepare("UPDATE reports SET status = 'closed' WHERE id = ?").run(id);
}

// ---------- team ----------
export function setTeamVerified(userId: number, on: boolean) {
  db().prepare("UPDATE users SET team_verified = ? WHERE id = ?").run(on ? 1 : 0, userId);
}
export function setFrozen(userId: number, on: boolean) {
  db().prepare("UPDATE users SET frozen = ? WHERE id = ?").run(on ? 1 : 0, userId);
}
export function setVerifiedOnly(userId: number, on: boolean) {
  db().prepare("UPDATE users SET verified_only = ? WHERE id = ?").run(on ? 1 : 0, userId);
}

/** Ban the person: their phone number and every browser they used. Sessions end at once. */
export function ban(userId: number) {
  const d = db();
  d.transaction(() => {
    const u = d.prepare("SELECT phone FROM users WHERE id = ?").get(userId) as { phone: string } | undefined;
    if (!u) return;
    d.prepare("UPDATE users SET banned = 1, frozen = 1 WHERE id = ?").run(userId);
    d.prepare("INSERT OR IGNORE INTO bans (kind, value) VALUES ('phone', ?)").run(u.phone);
    d.prepare("INSERT OR IGNORE INTO bans (kind, value) SELECT 'device', device FROM user_devices WHERE user_id = ?").run(userId);
    d.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
    // Other accounts on a banned browser are frozen until the team checks them.
    d.prepare(`UPDATE users SET frozen = 1 WHERE id IN (SELECT x.user_id FROM user_devices x JOIN user_devices y ON x.device = y.device WHERE y.user_id = ?)`).run(userId);
  })();
}
/** Undo a ban: lift the phone and browser bans and unpause the account. */
export function unban(userId: number) {
  const d = db();
  d.transaction(() => {
    const u = d.prepare("SELECT phone FROM users WHERE id = ?").get(userId) as { phone: string } | undefined;
    if (!u) return;
    d.prepare("UPDATE users SET banned = 0, frozen = 0 WHERE id = ?").run(userId);
    d.prepare("DELETE FROM bans WHERE kind = 'phone' AND value = ?").run(u.phone);
    d.prepare("DELETE FROM bans WHERE kind = 'device' AND value IN (SELECT device FROM user_devices WHERE user_id = ?)").run(userId);
  })();
}
export function isBanned(kind: "phone" | "device", value: string | null | undefined) {
  return !!value && !!db().prepare("SELECT 1 FROM bans WHERE kind = ? AND value = ?").get(kind, value);
}

export type SharedDevice = { device: string; names: string; ids: string; n: number };
/** Browsers used by more than 2 accounts. */
export function sharedDevices(): SharedDevice[] {
  return db().prepare(
    `SELECT d.device, GROUP_CONCAT(u.name, ' · ') AS names, GROUP_CONCAT(u.id) AS ids, COUNT(*) AS n
     FROM user_devices d JOIN users u ON u.id = d.user_id GROUP BY d.device HAVING n > 2 ORDER BY n DESC LIMIT 30`,
  ).all() as SharedDevice[];
}

export type FrozenUser = { id: number; name: string; banned: number; no_shows: number };
export function frozenUsers(): FrozenUser[] {
  return db().prepare(
    `SELECT u.id, u.name, u.banned, (SELECT COUNT(*) FROM orders WHERE visitor_id = u.id AND status = 'noshow') AS no_shows
     FROM users u WHERE u.frozen = 1 ORDER BY u.id DESC LIMIT 50`,
  ).all() as FrozenUser[];
}
