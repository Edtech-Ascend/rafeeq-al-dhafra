import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "./db";

// Free phone check: the user sends us a WhatsApp message with a one-time code.
// Messages people send to a WhatsApp Business (Cloud API) number cost nothing to receive.
// Settings (hosting panel only): WHATSAPP_NUMBER, WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET.

const TTL_MS = 15 * 60 * 1000;

export function whatsappEnabled() {
  return !!(process.env.WHATSAPP_NUMBER && process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_APP_SECRET);
}

export function newPhoneCheck(userId: number) {
  const code = `RFQ-${randomInt(100000, 1000000)}`;
  db().prepare("DELETE FROM phone_checks WHERE user_id = ? OR created_at < ?").run(userId, Date.now() - TTL_MS);
  db().prepare("INSERT INTO phone_checks (code, user_id, created_at) VALUES (?, ?, ?)").run(code, userId, Date.now());
  const number = (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  return { code, link: `https://wa.me/${number}?text=${encodeURIComponent(`Rafeeq ${code}`)}` };
}

/** Same number? Compare the last 9 digits, so "0501234567" matches "971501234567". */
export function samePhone(a: string, b: string) {
  const x = a.replace(/\D/g, "").slice(-9);
  const y = b.replace(/\D/g, "").slice(-9);
  return x.length === 9 && x === y;
}

export function validSignature(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const want = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const got = Buffer.from(header.slice(7));
  return want.length === got.length && timingSafeEqual(want, got);
}

/** A message arrived from `from` (international digits) with `body`. Returns the verified user id, if any. */
export function handleIncoming(from: string, body: string): number | null {
  const code = body.match(/RFQ-\d{6}/)?.[0];
  if (!code) return null;
  const row = db()
    .prepare("SELECT c.user_id, u.phone FROM phone_checks c JOIN users u ON u.id = c.user_id WHERE c.code = ? AND c.created_at > ?")
    .get(code, Date.now() - TTL_MS) as { user_id: number; phone: string } | undefined;
  if (!row || !samePhone(row.phone, from)) return null;
  db().prepare("UPDATE users SET phone_verified = 1 WHERE id = ?").run(row.user_id);
  db().prepare("DELETE FROM phone_checks WHERE code = ?").run(code);
  return row.user_id;
}
