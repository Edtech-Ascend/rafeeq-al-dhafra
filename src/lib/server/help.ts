import "server-only";
import { canHelpWith, HELP_ROLES, type HelpKind, type HelpStatus } from "@/lib/help";
import type { User } from "./auth";
import { openChat } from "./data";
import { db } from "./db";
import { notify } from "./push";

export type HelpRow = {
  id: number; visitor_id: number; visitor_name: string; kind: HelpKind; note: string; lang: string;
  lat: number | null; lng: number | null; status: HelpStatus; helper_id: number | null; helper_name: string | null;
  chat_id: number | null; created_at: string;
};

const SELECT = `SELECT h.*, v.name AS visitor_name, u.name AS helper_name
  FROM help_requests h JOIN users v ON v.id = h.visitor_id LEFT JOIN users u ON u.id = h.helper_id`;

export function createHelp(visitorId: number, kind: HelpKind, note: string, lang: string, lat: number | null, lng: number | null) {
  const r = db()
    .prepare("INSERT INTO help_requests (visitor_id, kind, note, lang, lat, lng) VALUES (?, ?, ?, ?, ?, ?)")
    .run(visitorId, kind, note, lang, lat, lng);
  return Number(r.lastInsertRowid);
}

export function getHelp(id: number) {
  return db().prepare(`${SELECT} WHERE h.id = ?`).get(id) as HelpRow | undefined;
}

export function helpOfVisitor(visitorId: number) {
  return db().prepare(`${SELECT} WHERE h.visitor_id = ? ORDER BY h.id DESC LIMIT 30`).all(visitorId) as HelpRow[];
}

/** Open requests this local person can take, plus the ones they already took. */
export function helpForHelper(user: Pick<User, "id" | "roles" | "approved">) {
  if (!user.approved) return { open: [], mine: [] };
  const open = (db().prepare(`${SELECT} WHERE h.status = 'open' AND h.visitor_id != ? ORDER BY h.id DESC LIMIT 50`).all(user.id) as HelpRow[])
    .filter((h) => canHelpWith(user.roles, h.kind));
  const mine = db().prepare(`${SELECT} WHERE h.helper_id = ? AND h.status = 'accepted' ORDER BY h.id DESC`).all(user.id) as HelpRow[];
  return { open, mine };
}

export function isHelper(roles: readonly string[]) {
  return Object.values(HELP_ROLES).some((rs) => rs.some((r) => roles.includes(r)));
}

/** First helper to accept wins. Opens a chat between the two. */
export function acceptHelp(helper: Pick<User, "id" | "roles" | "approved">, id: number) {
  const h = getHelp(id);
  if (!h || h.status !== "open" || h.visitor_id === helper.id || !helper.approved || !canHelpWith(helper.roles, h.kind)) return null;
  const chatId = openChat(helper.id, h.visitor_id, null);
  const r = db()
    .prepare("UPDATE help_requests SET status = 'accepted', helper_id = ?, chat_id = ?, visitor_seen = 0 WHERE id = ? AND status = 'open'")
    .run(helper.id, chatId, id);
  return r.changes ? { ...h, chat_id: chatId } : null;
}

/** The visitor can cancel or close; the helper can mark it done. */
export function moveHelp(userId: number, id: number, to: "cancelled" | "done") {
  const h = getHelp(id);
  if (!h) return null;
  const isVisitor = h.visitor_id === userId;
  const isHelperOf = h.helper_id === userId;
  const ok =
    (to === "cancelled" && isVisitor && (h.status === "open" || h.status === "accepted")) ||
    (to === "done" && (isVisitor || isHelperOf) && h.status === "accepted");
  if (!ok) return null;
  db().prepare("UPDATE help_requests SET status = ? WHERE id = ?").run(to, id);
  return h;
}

/** Approved local people, not paused or banned, whose services match this kind of request. */
export function matchingHelpers(visitorId: number, kind: HelpKind) {
  const rows = db()
    .prepare("SELECT id, roles FROM users WHERE approved = 1 AND banned = 0 AND frozen = 0 AND id != ?")
    .all(visitorId) as { id: number; roles: string }[];
  return rows.filter((u) => canHelpWith(JSON.parse(u.roles) as string[], kind)).map((u) => u.id);
}

/**
 * Record who a new request goes to, then alert their phones.
 * The list is saved at once (the sender sees "sent to N"); the phone alerts finish in the background.
 */
export function sendHelp(id: number) {
  const h = getHelp(id);
  if (!h) return { recipients: 0, done: Promise.resolve() };
  const ids = matchingHelpers(h.visitor_id, h.kind);
  const add = db().prepare("INSERT OR IGNORE INTO help_recipients (help_id, user_id) VALUES (?, ?)");
  for (const u of ids) add.run(id, u);
  const save = db().prepare("UPDATE help_recipients SET phones = ?, delivered = ? WHERE help_id = ? AND user_id = ?");
  const done = Promise.all(ids.map(async (u) => {
    const r = await notify(u);
    save.run(r.phones, r.delivered, id, u);
  })).then(() => undefined);
  return { recipients: ids.length, done };
}

/** The local person opened the Help page and saw these requests. */
export function markSeenByHelper(userId: number, ids: number[]) {
  const q = db().prepare(
    `INSERT INTO help_recipients (help_id, user_id, seen_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(help_id, user_id) DO UPDATE SET seen_at = COALESCE(seen_at, excluded.seen_at)`,
  );
  for (const id of ids) q.run(id, userId);
}

/** The visitor opened the Help page: accepted requests are no longer news. */
export function markSeenByVisitor(userId: number) {
  db().prepare("UPDATE help_requests SET visitor_seen = 1 WHERE visitor_id = ? AND visitor_seen = 0").run(userId);
}

export type Reach = { sent: number; phones: number; seen: number };
/** For each request: how many people it went to, how many of them have phone alerts, how many opened it. */
export function reachOf(ids: number[]): Map<number, Reach> {
  const out = new Map<number, Reach>();
  if (!ids.length) return out;
  const rows = db()
    .prepare(
      `SELECT help_id, COUNT(*) AS sent, SUM(phones > 0) AS phones, SUM(seen_at IS NOT NULL) AS seen
       FROM help_recipients WHERE help_id IN (${ids.map(() => "?").join(",")}) GROUP BY help_id`,
    )
    .all(...ids) as ({ help_id: number } & Reach)[];
  for (const r of rows) out.set(r.help_id, { sent: r.sent, phones: r.phones ?? 0, seen: r.seen ?? 0 });
  return out;
}

export type Recipient = { help_id: number; user_id: number; name: string; phones: number; delivered: number; seen_at: string | null };
/** The latest requests for the team page, with every person each one reached. */
export function helpForTeam(limit = 30) {
  const rows = db().prepare(`${SELECT} ORDER BY h.id DESC LIMIT ?`).all(limit) as HelpRow[];
  const people = rows.length
    ? (db()
        .prepare(
          `SELECT r.help_id, r.user_id, u.name, r.phones, r.delivered, r.seen_at FROM help_recipients r JOIN users u ON u.id = r.user_id
           WHERE r.help_id IN (${rows.map(() => "?").join(",")}) ORDER BY r.seen_at IS NULL, u.name`,
        )
        .all(...rows.map((r) => r.id)) as Recipient[])
    : [];
  return rows.map((h) => ({ ...h, recipients: people.filter((p) => p.help_id === h.id) }));
}

/** What is waiting for this person: new requests for them, and their own requests someone accepted. */
export function helpNews(userId: number) {
  const r = db()
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM help_recipients r JOIN help_requests h ON h.id = r.help_id
          WHERE r.user_id = ? AND r.seen_at IS NULL AND h.status = 'open') AS asks,
        (SELECT COUNT(*) FROM help_requests WHERE visitor_id = ? AND visitor_seen = 0 AND status = 'accepted') AS accepted`,
    )
    .get(userId, userId) as { asks: number; accepted: number };
  return r;
}
