import { PLACE_REPORT_HIDE } from "@/lib/trust";
import { afterNoShow, isBlocked, orderBlocked } from "./trust";
import "server-only";
import { isLang, type Lang } from "@/lib/i18n/languages";
import { canMove, priceOrder, type CartLine, type OrderStatus } from "@/lib/orders";
import { db } from "./db";

export type Place = {
  id: number;
  owner_id: number | null;
  kind: string;
  name: string;
  story: string;
  story_lang: Lang;
  lat: number;
  lng: number;
  hours: string;
  icon: string;
  source: string;
  is_sample: number;
  open_until: number;
};
export type PlaceDetail = Place & { owner_name: string | null; owner_photo: string; owner_verified: boolean };
export type Product = { id: number; place_id: number; name: string; price_aed: number; icon: string };

const PLACE_COLS = "id, owner_id, kind, name, story, story_lang, lat, lng, hours, icon, source, is_sample, open_until";

/** Places visitors can see: no owner, or an owner approved by the team. */
export function listPlaces(): Place[] {
  return db()
    .prepare(
      `SELECT ${PLACE_COLS.split(", ").map((c) => `p.${c}`).join(", ")} FROM places p
       LEFT JOIN users u ON u.id = p.owner_id
       WHERE (p.owner_id IS NULL OR (u.approved = 1 AND u.banned = 0))
         AND (SELECT COUNT(DISTINCT reporter_id) FROM reports r WHERE r.place_id = p.id AND r.status = 'open') < ${PLACE_REPORT_HIDE}
       ORDER BY p.id`,
    )
    .all() as Place[];
}

export function getPlace(id: number): PlaceDetail | null {
  const row = db()
    .prepare(
      `SELECT ${PLACE_COLS.split(", ").map((c) => `p.${c}`).join(", ")}, u.name AS owner_name, COALESCE(u.photo, '') AS owner_photo,
              (COALESCE(u.id_verified, '') != '' OR COALESCE(u.team_verified, 0) = 1) AS idv
       FROM places p LEFT JOIN users u ON u.id = p.owner_id WHERE p.id = ?`,
    )
    .get(id) as (Place & { owner_name: string | null; owner_photo: string; idv: number }) | undefined;
  if (!row) return null;
  const { idv, ...rest } = row;
  return { ...rest, owner_verified: idv === 1 };
}

export function placesOwnedBy(userId: number): Place[] {
  return db().prepare(`SELECT ${PLACE_COLS} FROM places WHERE owner_id = ? ORDER BY id`).all(userId) as Place[];
}

export function productsOf(placeId: number): Product[] {
  return db().prepare("SELECT id, place_id, name, price_aed, icon FROM products WHERE place_id = ? ORDER BY id").all(placeId) as Product[];
}

export function createPlace(ownerId: number, p: { kind: string; name: string; story: string; storyLang: Lang; lat: number; lng: number; hours: string; icon: string }) {
  const r = db()
    .prepare("INSERT INTO places (owner_id, kind, name, story, story_lang, lat, lng, hours, icon) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(ownerId, p.kind, p.name, p.story, p.storyLang, p.lat, p.lng, p.hours, p.icon);
  return Number(r.lastInsertRowid);
}

export function movePlace(ownerId: number, placeId: number, lat: number, lng: number) {
  const r = db().prepare("UPDATE places SET lat = ?, lng = ? WHERE id = ? AND owner_id = ?").run(lat, lng, placeId, ownerId);
  return r.changes === 1;
}

export function addProduct(ownerId: number, placeId: number, name: string, price: number, icon: string) {
  const place = getPlace(placeId);
  if (!place || place.owner_id !== ownerId) return false;
  db().prepare("INSERT INTO products (place_id, name, price_aed, icon) VALUES (?, ?, ?, ?)").run(placeId, name, price, icon);
  return true;
}

// ---------- follows ----------
export function isFollowing(userId: number, placeId: number) {
  return !!db().prepare("SELECT 1 FROM follows WHERE user_id = ? AND place_id = ?").get(userId, placeId);
}
export function setFollow(userId: number, placeId: number, on: boolean) {
  if (on) db().prepare("INSERT OR IGNORE INTO follows (user_id, place_id) VALUES (?, ?)").run(userId, placeId);
  else db().prepare("DELETE FROM follows WHERE user_id = ? AND place_id = ?").run(userId, placeId);
}

// ---------- orders ----------
export type OrderRow = {
  id: number;
  place_id: number;
  owner_id: number;
  place_name: string;
  place_icon: string;
  visitor_id: number;
  visitor_name: string;
  status: OrderStatus;
  note: string;
  lat: number | null;
  lng: number | null;
  total_aed: number;
  created_at: string;
  items: { name: string; qty: number; price_aed: number }[];
};

const ORDER_SELECT = `
  SELECT o.id, o.place_id, p.owner_id, p.name AS place_name, p.icon AS place_icon, o.visitor_id, u.name AS visitor_name,
         o.status, o.note, o.lat, o.lng, o.total_aed, o.created_at
  FROM orders o JOIN places p ON p.id = o.place_id JOIN users u ON u.id = o.visitor_id`;

function withItems(rows: Omit<OrderRow, "items">[]): OrderRow[] {
  const stmt = db().prepare("SELECT name, qty, price_aed FROM order_items WHERE order_id = ?");
  return rows.map((r) => ({ ...r, items: stmt.all(r.id) as OrderRow["items"] }));
}

export function ordersOfVisitor(userId: number): OrderRow[] {
  return withItems(db().prepare(`${ORDER_SELECT} WHERE o.visitor_id = ? ORDER BY o.id DESC`).all(userId) as OrderRow[]);
}

export function ordersForOwner(ownerId: number): OrderRow[] {
  return withItems(db().prepare(`${ORDER_SELECT} WHERE p.owner_id = ? ORDER BY o.id DESC`).all(ownerId) as OrderRow[]);
}

export function createOrder(visitorId: number, placeId: number, lines: CartLine[], note: string, lat: number | null, lng: number | null) {
  const place = getPlace(placeId);
  if (!place || !place.owner_id || place.owner_id === visitorId) return null;
  const priced = priceOrder(lines, productsOf(placeId));
  if (!priced) return null;
  const blocked = orderBlocked(visitorId, place.owner_id, lat !== null && lng !== null);
  if (blocked) return { blocked } as const;
  const d = db();
  return d.transaction(() => {
    const r = d
      .prepare("INSERT INTO orders (place_id, visitor_id, note, lat, lng, total_aed) VALUES (?, ?, ?, ?, ?, ?)")
      .run(placeId, visitorId, note.slice(0, 500), lat, lng, priced.total);
    const id = Number(r.lastInsertRowid);
    const add = d.prepare("INSERT INTO order_items (order_id, product_id, name, qty, price_aed) VALUES (?, ?, ?, ?, ?)");
    for (const i of priced.items) add.run(id, i.productId, i.name, i.qty, i.price_aed);
    return { id, ownerId: place.owner_id!, total: priced.total, blocked: null };
  })();
}

/** Only the shop owner may move an order, and only forward. */
export function moveOrder(ownerId: number, orderId: number, to: OrderStatus) {
  const row = db()
    .prepare("SELECT o.status, p.owner_id, o.visitor_id FROM orders o JOIN places p ON p.id = o.place_id WHERE o.id = ?")
    .get(orderId) as { status: OrderStatus; owner_id: number; visitor_id: number } | undefined;
  if (!row || row.owner_id !== ownerId || !canMove(row.status, to)) return null;
  db().prepare("UPDATE orders SET status = ? WHERE id = ?").run(to, orderId);
  if (to === "noshow") afterNoShow(row.visitor_id);
  return { visitorId: row.visitor_id };
}

// ---------- chats ----------
export type ChatSummary = {
  id: number;
  other_id: number;
  other_name: string;
  place_name: string | null;
  place_icon: string | null;
  last_text: string | null;
  last_at: string | null;
  last_sender: number | null;
  last_lang: string | null;
};

/** Find or create the chat between two people (optionally about one place). */
export function openChat(userId: number, otherId: number, placeId: number | null) {
  if (userId === otherId || isBlocked(userId, otherId)) return null;
  const [a, b] = userId < otherId ? [userId, otherId] : [otherId, userId];
  const d = db();
  const found = d
    .prepare("SELECT id FROM chats WHERE a_id = ? AND b_id = ? AND place_id IS ?")
    .get(a, b, placeId) as { id: number } | undefined;
  if (found) return found.id;
  return Number(d.prepare("INSERT INTO chats (a_id, b_id, place_id) VALUES (?, ?, ?)").run(a, b, placeId).lastInsertRowid);
}

export function chatsOf(userId: number): ChatSummary[] {
  return db()
    .prepare(
      `SELECT c.id,
              CASE WHEN c.a_id = ? THEN c.b_id ELSE c.a_id END AS other_id,
              u.name AS other_name, p.name AS place_name, p.icon AS place_icon,
              m.text AS last_text, m.created_at AS last_at, m.sender_id AS last_sender, m.lang AS last_lang
       FROM chats c
       JOIN users u ON u.id = CASE WHEN c.a_id = ? THEN c.b_id ELSE c.a_id END
       LEFT JOIN places p ON p.id = c.place_id
       LEFT JOIN messages m ON m.id = (SELECT MAX(id) FROM messages WHERE chat_id = c.id)
       WHERE c.a_id = ? OR c.b_id = ?
       ORDER BY COALESCE(m.id, 0) DESC, c.id DESC`,
    )
    .all(userId, userId, userId, userId) as ChatSummary[];
}

/** The chat if this user is in it. */
export function chatFor(userId: number, chatId: number) {
  const c = db()
    .prepare(
      `SELECT c.id, c.a_id, c.b_id, c.place_id, p.name AS place_name, p.icon AS place_icon
       FROM chats c LEFT JOIN places p ON p.id = c.place_id WHERE c.id = ?`,
    )
    .get(chatId) as
    | { id: number; a_id: number; b_id: number; place_id: number | null; place_name: string | null; place_icon: string | null }
    | undefined;
  if (!c || (c.a_id !== userId && c.b_id !== userId)) return null;
  const otherId = c.a_id === userId ? c.b_id : c.a_id;
  const other = db().prepare("SELECT id, name, lang FROM users WHERE id = ?").get(otherId) as { id: number; name: string; lang: string };
  return { ...c, other: { ...other, lang: (isLang(other.lang) ? other.lang : "en") as Lang } };
}

export type MessageRow = { id: number; chat_id: number; sender_id: number; text: string; lang: Lang; created_at: string };

export function messagesOf(chatId: number, afterId = 0): MessageRow[] {
  return db()
    .prepare("SELECT id, chat_id, sender_id, text, lang, created_at FROM messages WHERE chat_id = ? AND id > ? ORDER BY id LIMIT 200")
    .all(chatId, afterId) as MessageRow[];
}

export function addMessage(chatId: number, senderId: number, text: string, lang: Lang): MessageRow {
  const r = db().prepare("INSERT INTO messages (chat_id, sender_id, text, lang) VALUES (?, ?, ?, ?)").run(chatId, senderId, text, lang);
  return db().prepare("SELECT id, chat_id, sender_id, text, lang, created_at FROM messages WHERE id = ?").get(r.lastInsertRowid) as MessageRow;
}

export type PublicUser = { id: number; name: string; roles: string[]; photo: string; bio: string; lang: string; phone_verified: boolean; id_verified: string; is_sample: boolean; created_at: string };

export function publicUser(id: number): PublicUser | null {
  const r = db()
    .prepare("SELECT id, name, roles, photo, bio, lang, phone_verified, CASE WHEN id_verified = '' AND team_verified = 1 THEN 'team' ELSE id_verified END AS id_verified, is_sample, created_at FROM users WHERE id = ?")
    .get(id) as { id: number; name: string; roles: string; photo: string; bio: string; lang: string; phone_verified: number; id_verified: string; is_sample: number; created_at: string } | undefined;
  if (!r) return null;
  return { ...r, roles: JSON.parse(r.roles), phone_verified: r.phone_verified === 1, is_sample: r.is_sample === 1 };
}

export function updateProfile(userId: number, bio: string, photo: string | null, country = "") {
  db().prepare("UPDATE users SET country = ? WHERE id = ?").run(country, userId);
  if (photo) db().prepare("UPDATE users SET bio = ?, photo = ? WHERE id = ?").run(bio, photo, userId);
  else db().prepare("UPDATE users SET bio = ? WHERE id = ?").run(bio, userId);
}

// ---------- unread messages ----------
/** Remember that this person has seen every message in the chat so far. */
export function markRead(chatId: number, userId: number) {
  db()
    .prepare(
      `INSERT INTO chat_reads (chat_id, user_id, last_id) VALUES (?, ?, (SELECT COALESCE(MAX(id), 0) FROM messages WHERE chat_id = ?))
       ON CONFLICT (chat_id, user_id) DO UPDATE SET last_id = excluded.last_id`,
    )
    .run(chatId, userId, chatId);
}

/** Messages from other people this person has not seen yet, in all their chats. */
export function unreadCount(userId: number): number {
  const r = db()
    .prepare(
      `SELECT COUNT(*) AS n FROM messages m JOIN chats c ON c.id = m.chat_id
       LEFT JOIN chat_reads r ON r.chat_id = c.id AND r.user_id = ?
       WHERE (c.a_id = ? OR c.b_id = ?) AND m.sender_id != ? AND m.id > COALESCE(r.last_id, 0)`,
    )
    .get(userId, userId, userId, userId) as { n: number };
  return r.n;
}

/** Unread messages per chat, for the chat list. */
export function unreadByChat(userId: number): Map<number, number> {
  const rows = db()
    .prepare(
      `SELECT m.chat_id AS id, COUNT(*) AS n FROM messages m JOIN chats c ON c.id = m.chat_id
       LEFT JOIN chat_reads r ON r.chat_id = c.id AND r.user_id = ?
       WHERE (c.a_id = ? OR c.b_id = ?) AND m.sender_id != ? AND m.id > COALESCE(r.last_id, 0) GROUP BY m.chat_id`,
    )
    .all(userId, userId, userId, userId) as { id: number; n: number }[];
  return new Map(rows.map((r) => [r.id, r.n]));
}

// ---------- open now ----------
/** End of today in the UAE (UTC+4), when an "Open now" ends by itself. */
export function endOfUaeDay(now = Date.now()) {
  const uae = now + 4 * 3600_000;
  return uae - (uae % 86_400_000) + 86_400_000 - 4 * 3600_000;
}

/** The owner says the place is open now (until midnight) or closed. */
export function setOpenNow(ownerId: number, placeId: number, open: boolean) {
  db().prepare("UPDATE places SET open_until = ? WHERE id = ? AND owner_id = ?").run(open ? endOfUaeDay() : 0, placeId, ownerId);
}

export const isOpenNow = (p: { open_until: number }, now = Date.now()) => p.open_until > now;
