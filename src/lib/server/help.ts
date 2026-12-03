import "server-only";
import { canHelpWith, HELP_ROLES, type HelpKind, type HelpStatus } from "@/lib/help";
import type { User } from "./auth";
import { openChat } from "./data";
import { db } from "./db";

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
    .prepare("UPDATE help_requests SET status = 'accepted', helper_id = ?, chat_id = ? WHERE id = ? AND status = 'open'")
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
