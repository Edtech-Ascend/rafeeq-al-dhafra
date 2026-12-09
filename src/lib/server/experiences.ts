import type Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { orderBlocked } from "./trust";
import { rememberTranslation } from "./translate";
import type { Lang } from "@/lib/i18n/languages";
import SAMPLE_I18N from "./sample-i18n.json";

// Experiences: a place offers something to do (a farm visit, a cooking class) at set times.
// A visitor books seats in one time and gets a ticket with a QR code; the owner scans it to check them in.
// Payment stays cash on the day, like orders.

export const EXP_SCHEMA = `
CREATE TABLE IF NOT EXISTS experiences (
  id INTEGER PRIMARY KEY,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'ar',
  price_aed INTEGER NOT NULL,
  minutes INTEGER NOT NULL,
  seats INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS experience_slots (
  id INTEGER PRIMARY KEY,
  experience_id INTEGER NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  starts_at INTEGER NOT NULL,
  UNIQUE (experience_id, starts_at)
);
CREATE TABLE IF NOT EXISTS exp_bookings (
  id INTEGER PRIMARY KEY,
  slot_id INTEGER NOT NULL REFERENCES experience_slots(id) ON DELETE CASCADE,
  visitor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  people INTEGER NOT NULL,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'booked',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS exp_bookings_slot ON exp_bookings(slot_id);
`;

export type Slot = { id: number; starts_at: number; left: number; booked: number };
export type Experience = { id: number; place_id: number; title: string; details: string; lang: Lang; price_aed: number; minutes: number; seats: number; slots: Slot[] };
export type Ticket = {
  id: number; code: string; status: "booked" | "checkedin" | "cancelled"; people: number; visitor_id: number; visitor_name: string;
  starts_at: number; title: string; lang: Lang; price_aed: number; minutes: number;
  place_id: number; place_name: string; place_icon: string; owner_id: number; lat: number; lng: number;
};

const UAE_OFFSET_MS = 4 * 3600_000; // Gulf Standard Time, no daylight saving

/** "2026-12-10T16:00" typed in a datetime-local box means UAE time. */
export function uaeLocalToMs(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - UAE_OFFSET_MS;
}

export function experiencesOf(placeId: number, now = Date.now()): Experience[] {
  const exps = db().prepare("SELECT * FROM experiences WHERE place_id = ? ORDER BY id").all(placeId) as Omit<Experience, "slots">[];
  const slots = db().prepare(
    `SELECT s.id, s.starts_at, e.seats - COALESCE(SUM(CASE WHEN b.status != 'cancelled' THEN b.people END), 0) AS left,
            COALESCE(SUM(CASE WHEN b.status != 'cancelled' THEN b.people END), 0) AS booked
       FROM experience_slots s JOIN experiences e ON e.id = s.experience_id
       LEFT JOIN exp_bookings b ON b.slot_id = s.id
      WHERE s.experience_id = ? AND s.starts_at > ? GROUP BY s.id ORDER BY s.starts_at LIMIT 12`,
  );
  return exps.map((e) => ({ ...e, slots: slots.all(e.id, now) as Slot[] }));
}

function ownsPlace(ownerId: number, placeId: number) {
  return !!db().prepare("SELECT 1 FROM places WHERE id = ? AND owner_id = ?").get(placeId, ownerId);
}

export function addExperience(ownerId: number, placeId: number, e: { title: string; details: string; lang: string; price: number; minutes: number; seats: number }) {
  if (!ownsPlace(ownerId, placeId)) return null;
  const r = db()
    .prepare("INSERT INTO experiences (place_id, title, details, lang, price_aed, minutes, seats) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(placeId, e.title.slice(0, 80), e.details.slice(0, 600), e.lang, e.price, e.minutes, e.seats);
  return Number(r.lastInsertRowid);
}

export function addSlot(ownerId: number, experienceId: number, startsAt: number, now = Date.now()) {
  const e = db().prepare("SELECT place_id FROM experiences WHERE id = ?").get(experienceId) as { place_id: number } | undefined;
  if (!e || !ownsPlace(ownerId, e.place_id) || startsAt <= now) return false;
  db().prepare("INSERT OR IGNORE INTO experience_slots (experience_id, starts_at) VALUES (?, ?)").run(experienceId, startsAt);
  return true;
}

export type BookRefusal = "invalid" | "full" | "frozen" | "limit" | "verifiedOnly" | "blocked";

/** Book seats in one time. Returns the ticket code, or why not. */
export function book(visitorId: number, slotId: number, people: number, now = Date.now()): { code: string; ownerId: number; placeId: number } | { refused: BookRefusal } {
  const d = db();
  return d.transaction(() => {
    const s = d.prepare(
      `SELECT s.starts_at, e.seats, p.owner_id, p.id AS place_id,
              COALESCE((SELECT SUM(people) FROM exp_bookings WHERE slot_id = s.id AND status != 'cancelled'), 0) AS taken
         FROM experience_slots s JOIN experiences e ON e.id = s.experience_id JOIN places p ON p.id = e.place_id WHERE s.id = ?`,
    ).get(slotId) as { starts_at: number; seats: number; owner_id: number | null; place_id: number; taken: number } | undefined;
    if (!s || !s.owner_id || s.owner_id === visitorId || s.starts_at <= now || !(people >= 1 && people <= 20)) return { refused: "invalid" as const };
    const blocked = orderBlocked(visitorId, s.owner_id, false);
    if (blocked && blocked !== "delivery") return { refused: blocked };
    if (s.taken + people > s.seats) return { refused: "full" as const };
    const code = randomBytes(9).toString("base64url");
    d.prepare("INSERT INTO exp_bookings (slot_id, visitor_id, people, code) VALUES (?, ?, ?, ?)").run(slotId, visitorId, people, code);
    return { code, ownerId: s.owner_id, placeId: s.place_id };
  })();
}

const TICKET_SQL = `SELECT b.id, b.code, b.status, b.people, b.visitor_id, u.name AS visitor_name, s.starts_at,
    e.title, e.lang, e.price_aed, e.minutes, p.id AS place_id, p.name AS place_name, p.icon AS place_icon, p.owner_id, p.lat, p.lng
  FROM exp_bookings b JOIN experience_slots s ON s.id = b.slot_id JOIN experiences e ON e.id = s.experience_id
  JOIN places p ON p.id = e.place_id JOIN users u ON u.id = b.visitor_id`;

export function ticketByCode(code: string) {
  return (db().prepare(`${TICKET_SQL} WHERE b.code = ?`).get(code) as Ticket | undefined) ?? null;
}
export function ticketsOfVisitor(visitorId: number) {
  return db().prepare(`${TICKET_SQL} WHERE b.visitor_id = ? ORDER BY s.starts_at DESC LIMIT 30`).all(visitorId) as Ticket[];
}
export function ticketsForOwner(ownerId: number, now = Date.now()) {
  return db()
    .prepare(`${TICKET_SQL} WHERE p.owner_id = ? AND s.starts_at > ? ORDER BY s.starts_at LIMIT 50`)
    .all(ownerId, now - 12 * 3600_000) as Ticket[];
}

/** The place owner checks a visitor in (after scanning the ticket's QR). */
export function checkIn(ownerId: number, code: string) {
  const t = ticketByCode(code);
  if (!t || t.owner_id !== ownerId || t.status !== "booked") return null;
  db().prepare("UPDATE exp_bookings SET status = 'checkedin' WHERE id = ?").run(t.id);
  return t;
}

/** The visitor cancels before the start. */
export function cancel(visitorId: number, code: string, now = Date.now()) {
  const t = ticketByCode(code);
  if (!t || t.visitor_id !== visitorId || t.status !== "booked" || t.starts_at <= now) return null;
  db().prepare("UPDATE exp_bookings SET status = 'cancelled' WHERE id = ?").run(t.id);
  return t;
}

// ---------- sample data (demo only) ----------
// [place name, title, details, price, minutes, seats, UAE hour of the daily time, English title, English details]
const SAMPLE_EXPERIENCES: [string, string, string, number, number, number, number, string, string][] = [
  ["Al Ghuwair Palm Farm", "جولة في مزرعة النخيل وتذوّق الرطب", "نمشي بين النخيل، نشرح أنواع التمر، وتتذوّق الرطب والقهوة العربية.", 40, 60, 10, 16,
    "Palm farm tour and fresh date tasting", "Walk among the palms, learn the kinds of dates, and taste fresh rutab dates with Arabic coffee."],
  ["Aisha's Home Kitchen", "درس طبخ اللقيمات", "تعلّمي وتعلّم عمل اللقيمات بالدبس في مطبخ بيت إماراتي، وخذ وصفتك معك.", 75, 90, 6, 17,
    "Luqaimat cooking class", "Learn to make luqaimat with date syrup in an Emirati home kitchen, and take the recipe with you."],
  ["Sadu Weaving Stall", "ورشة نسيج السدو", "تنسج بيدك سوارًا صغيرًا بنقش السدو وتأخذه معك.", 50, 60, 8, 18,
    "Sadu weaving workshop", "Weave a small bracelet with a Sadu pattern by hand, and keep it."],
  ["Hamad's Camel Milk", "صباح مع الإبل", "تشاهد حلب الإبل وتشرب الحليب الطازج وتلتقط الصور مع الإبل.", 30, 45, 12, 7,
    "Morning with the camels", "Watch the camels being milked, drink fresh camel milk, and take photos with the camels."],
];

/** Demo only: add the sample experiences once, and keep their daily times filled for the next 7 days. */
export function seedSampleExperiences(d: Database.Database, now = Date.now()) {
  const placeOf = d.prepare("SELECT id FROM places WHERE name = ? AND is_sample = 1 AND owner_id IS NOT NULL");
  const find = d.prepare("SELECT id FROM experiences WHERE place_id = ? AND title = ?");
  const add = d.prepare("INSERT INTO experiences (place_id, title, details, lang, price_aed, minutes, seats) VALUES (?, ?, ?, 'ar', ?, ?, ?)");
  const slot = d.prepare("INSERT OR IGNORE INTO experience_slots (experience_id, starts_at) VALUES (?, ?)");
  const today = new Date(now + UAE_OFFSET_MS);
  d.transaction(() => {
    for (const [placeName, title, details, price, minutes, seats, hour, titleEn, detailsEn] of SAMPLE_EXPERIENCES) {
      const place = placeOf.get(placeName) as { id: number } | undefined;
      if (!place) continue;
      const row = find.get(place.id, title) as { id: number } | undefined;
      const id = row ? row.id : Number(add.run(place.id, title, details, price, minutes, seats).lastInsertRowid);
      rememberTranslation(title, "ar", "en", titleEn, d);
      rememberTranslation(details, "ar", "en", detailsEn, d);
      for (let day = 0; day < 7; day++) {
        const at = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + day, hour) - UAE_OFFSET_MS;
        if (at > now) slot.run(id, at);
      }
    }
    // Hand-written translations of the sample stories, reviews and experiences, so demo pages never show machine errors.
    for (const [text, v] of Object.entries(SAMPLE_I18N as Record<string, Record<string, string>>)) {
      for (const [to, out] of Object.entries(v)) if (to !== "from" && to !== v.from) rememberTranslation(text, v.from as Lang, to as Lang, out, d);
    }
  })();
}

export function canCancel(t: Ticket, now = Date.now()) {
  return t.status === "booked" && t.starts_at > now;
}
