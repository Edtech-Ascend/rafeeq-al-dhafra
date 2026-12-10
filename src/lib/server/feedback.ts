import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { photoDir } from "./photos";

/** What a tester can tick under "What did you try?". */
export const TRIED = ["map", "talk", "chat", "help", "sos", "shop", "booking", "install", "other"] as const;
export type Tried = (typeof TRIED)[number];

export type FeedbackStatus = "pending" | "shown" | "hidden";
export type Feedback = {
  id: number; name: string; who: string; tried: string; stars: number; text: string; contact: string;
  media: string; media_kind: "" | "photo" | "video"; lang: string; status: FeedbackStatus; created_at: string;
};

let ready = false;
function table() {
  if (!ready) {
    db().exec(`CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, name TEXT NOT NULL, who TEXT NOT NULL,
      tried TEXT NOT NULL DEFAULT '', stars INTEGER NOT NULL, text TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '',
      media TEXT NOT NULL DEFAULT '', media_kind TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending', ip TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
    ready = true;
  }
  return db();
}

export type NewFeedback = Omit<Feedback, "id" | "status" | "created_at"> & { ip: string };
export function addFeedback(f: NewFeedback): number {
  return Number(
    table().prepare(`INSERT INTO feedback (name, who, tried, stars, text, contact, media, media_kind, lang, ip)
      VALUES (@name, @who, @tried, @stars, @text, @contact, @media, @media_kind, @lang, @ip)`).run(f).lastInsertRowid,
  );
}

/** How many a browser address sent in the last hour, to stop floods. */
export function recentFrom(ip: string): number {
  return (table().prepare("SELECT COUNT(*) AS n FROM feedback WHERE ip = ? AND created_at > datetime('now', '-1 hour')").get(ip) as { n: number }).n;
}

export function listFeedback(status?: FeedbackStatus): Feedback[] {
  const cols = "id, name, who, tried, stars, text, contact, media, media_kind, lang, status, created_at";
  return (status
    ? table().prepare(`SELECT ${cols} FROM feedback WHERE status = ? ORDER BY id DESC`).all(status)
    : table().prepare(`SELECT ${cols} FROM feedback ORDER BY id DESC`).all()) as Feedback[];
}

export function setFeedbackStatus(id: number, status: FeedbackStatus) {
  table().prepare("UPDATE feedback SET status = ? WHERE id = ?").run(status, id);
}

export function mediaShown(name: string): boolean {
  return !!table().prepare("SELECT 1 FROM feedback WHERE media = ? AND status = 'shown'").get(name);
}

// ---------- photos and videos ----------
function mediaDir() {
  const dir = path.join(path.dirname(photoDir()), "feedback");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export const MAX_PHOTO = 15 * 1024 * 1024;
export const MAX_VIDEO = 80 * 1024 * 1024;

/** Video container from the first bytes: MP4/MOV/3GP have "ftyp" at byte 4, WebM starts with the EBML mark. */
export function videoType(head: Uint8Array): "mp4" | "mov" | "webm" | null {
  if (head.length >= 12 && String.fromCharCode(...head.slice(4, 8)) === "ftyp") {
    return String.fromCharCode(...head.slice(8, 10)) === "qt" ? "mov" : "mp4";
  }
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return "webm";
  return null;
}

/** Store a tester's photo (re-encoded, hidden data dropped) or video (kept as sent, checked by its first bytes). */
export async function saveMedia(file: File): Promise<{ media: string; media_kind: "photo" | "video" } | "too-big" | "bad" | null> {
  if (!file || file.size === 0) return null;
  const buf = Buffer.from(await file.arrayBuffer());
  const id = randomBytes(12).toString("hex");
  const video = videoType(buf.subarray(0, 12));
  if (video) {
    if (buf.length > MAX_VIDEO) return "too-big";
    const name = `${id}.${video}`;
    fs.writeFileSync(path.join(mediaDir(), name), buf);
    return { media: name, media_kind: "video" };
  }
  if (buf.length > MAX_PHOTO) return "too-big";
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(buf, { limitInputPixels: 60_000_000 }).rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const name = `${id}.webp`;
    fs.writeFileSync(path.join(mediaDir(), name), out);
    return { media: name, media_kind: "photo" };
  } catch {
    return "bad";
  }
}

const TYPES: Record<string, string> = { webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
export function mediaFile(name: string): { file: string; type: string } | null {
  const m = /^[a-f0-9]{24}\.(webp|mp4|mov|webm)$/.exec(name);
  if (!m) return null;
  const file = path.join(mediaDir(), name);
  return fs.existsSync(file) ? { file, type: TYPES[m[1]] } : null;
}

/** Spreadsheet export (opens in Excel with Arabic intact thanks to the BOM). */
export function feedbackCsv(rows: Feedback[], origin: string): string {
  const head = ["id", "date_utc", "status", "name", "who", "tried", "stars", "feedback", "contact", "language", "media"];
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = rows.map((r) => [r.id, r.created_at, r.status, r.name, r.who, r.tried, r.stars, r.text, r.contact, r.lang,
    r.media ? `${origin}/api/feedback/media/${r.media}` : ""].map(esc).join(","));
  return "﻿" + [head.join(","), ...lines].join("\r\n") + "\r\n";
}
