import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { photoDir } from "./photos";

/** Who the tester is. Shown as a label next to their name. */
export const FEEDBACK_WHO = ["resident", "uae", "provider", "visitor", "judge", "other"] as const;
export type FeedbackWho = (typeof FEEDBACK_WHO)[number];
/** Their link to Al Dhafra, picked from a list (owner, 10 Dec: testers choose, the words of the feedback stay their own). */
export const FEEDBACK_LINKS = ["live", "work", "visited", "plan", "family", "none"] as const;
/** Features they can tick under "What did you try?" (labels are the /demo feature titles). */
export const FEEDBACK_TRIED = ["map", "chat", "talk", "help", "ticket", "sos", "reviews", "directions", "languages", "orders", "shop", "checkin"] as const;

export type Feedback = {
  id: number; name: string; who: FeedbackWho; link: string; about: string; tried: string; stars: number; text: string;
  lang: string; media: string; media_kind: "" | "image" | "video"; status: "new" | "shown" | "hidden"; created_at: string;
};

const SCHEMA = `CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  who TEXT NOT NULL,
  about TEXT NOT NULL DEFAULT '',
  tried TEXT NOT NULL DEFAULT '',
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  text TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  media TEXT NOT NULL DEFAULT '',
  media_kind TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

function table() {
  const d = db();
  d.exec(SCHEMA);
  if (!(d.prepare("PRAGMA table_info(feedback)").all() as { name: string }[]).some((c) => c.name === "link"))
    d.exec("ALTER TABLE feedback ADD COLUMN link TEXT NOT NULL DEFAULT ''");
  return d;
}

/** Tester photos and videos: next to the database, in their own folder. */
export function feedbackDir() {
  const dir = path.join(path.dirname(photoDir()), "feedback");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export const MAX_VIDEO = 60 * 1024 * 1024;
const MAX_IMAGE = 15 * 1024 * 1024;

/** Photos are re-encoded (drops hidden data); videos are kept as sent, but only real MP4/MOV/WebM files. */
export async function saveFeedbackMedia(file: File | null): Promise<{ name: string; kind: "image" | "video" } | null | "bad"> {
  if (!file || file.size === 0) return null;
  const buf = Buffer.from(await file.arrayBuffer());
  const id = randomBytes(12).toString("hex");
  const isMp4 = buf.subarray(4, 8).toString("latin1") === "ftyp";
  const isWebm = buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (isMp4 || isWebm) {
    if (buf.length > MAX_VIDEO) return "bad";
    const name = `${id}.${isWebm ? "webm" : "mp4"}`;
    fs.writeFileSync(path.join(feedbackDir(), name), buf);
    return { name, kind: "video" };
  }
  if (buf.length > MAX_IMAGE) return "bad";
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(buf, { limitInputPixels: 60_000_000 }).rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const name = `${id}.webp`;
    fs.writeFileSync(path.join(feedbackDir(), name), out);
    return { name, kind: "image" };
  } catch {
    return "bad";
  }
}

export function mediaPath(name: string): string | null {
  if (!/^[a-f0-9]{24}\.(webp|mp4|webm)$/.test(name)) return null;
  const file = path.join(feedbackDir(), name);
  return fs.existsSync(file) ? file : null;
}

export const ipHash = (ip: string) => createHash("sha256").update(`rafeeq-feedback:${ip}`).digest("hex").slice(0, 32);

/** At most 5 sends per network per hour, so the page can't be flooded. */
export function tooMany(hash: string) {
  const { n } = table().prepare("SELECT COUNT(*) AS n FROM feedback WHERE ip_hash = ? AND created_at > datetime('now', '-1 hour')").get(hash) as { n: number };
  return n >= 5;
}

export function addFeedback(f: Omit<Feedback, "id" | "status" | "created_at"> & { ip_hash: string }) {
  return table().prepare(
    `INSERT INTO feedback (name, who, link, about, tried, stars, text, lang, media, media_kind, ip_hash)
     VALUES (@name, @who, @link, @about, @tried, @stars, @text, @lang, @media, @media_kind, @ip_hash)`,
  ).run(f).lastInsertRowid as number;
}

const COLS = "id, name, who, link, about, tried, stars, text, lang, media, media_kind, status, created_at";
/** What the public page shows: only what the team approved. */
export const shownFeedback = () => table().prepare(`SELECT ${COLS} FROM feedback WHERE status = 'shown' ORDER BY id DESC`).all() as Feedback[];
export const allFeedback = () => table().prepare(`SELECT ${COLS} FROM feedback ORDER BY id DESC`).all() as Feedback[];

export function isShownMedia(name: string) {
  return !!table().prepare("SELECT 1 FROM feedback WHERE media = ? AND status = 'shown'").get(name);
}

export function setFeedbackStatus(id: number, status: "shown" | "hidden" | "delete") {
  const d = table();
  if (status !== "delete") return d.prepare("UPDATE feedback SET status = ? WHERE id = ?").run(status, id).changes > 0;
  const row = d.prepare("SELECT media FROM feedback WHERE id = ?").get(id) as { media: string } | undefined;
  if (row?.media) { const p = mediaPath(row.media); if (p) fs.rmSync(p, { force: true }); }
  return d.prepare("DELETE FROM feedback WHERE id = ?").run(id).changes > 0;
}

/** Spreadsheet of every entry (for the hackathon form and the team). */
export function feedbackCsv(origin: string, label: (key: string) => string = (k) => k) {
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
  const head = ["id", "date_utc", "status", "name", "who", "link_to_al_dhafra", "details", "tried", "stars", "feedback", "language", "media_url"];
  const rows = allFeedback().map((f) => [f.id, f.created_at, f.status, f.name, label(`who_${f.who}`), f.link ? label(`link_${f.link}`) : "", f.about,
    f.tried.split(",").filter(Boolean).map((k) => label(`f_${k}T`)).join("; "), f.stars, f.text, f.lang,
    f.media ? `${origin}/api/feedback/media/${f.media}` : ""].map(q).join(","));
  return "﻿" + [head.join(","), ...rows].join("\r\n");
}
