import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

/** Profile photos live next to the database (on the /data volume in Docker). */
export function photoDir() {
  const dbFile = process.env.DB_PATH && process.env.DB_PATH !== ":memory:" ? process.env.DB_PATH : path.join(process.cwd(), "data", "rafeeq.db");
  const dir = path.join(path.dirname(dbFile), "photos");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const MAX_BYTES = 8 * 1024 * 1024;

/** Re-encode the upload (drops hidden data and anything that isn't a real image) as a small square WebP. */
export async function savePhoto(file: File): Promise<string | null> {
  if (!file || file.size === 0 || file.size > MAX_BYTES) return null;
  const sharp = (await import("sharp")).default;
  try {
    const out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(400, 400, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
    const name = `${randomBytes(12).toString("hex")}.webp`;
    fs.writeFileSync(path.join(photoDir(), name), out);
    return name;
  } catch {
    return null;
  }
}

export function readPhoto(name: string): Buffer | null {
  if (!/^[a-f0-9]{24}\.webp$/.test(name)) return null;
  const file = path.join(photoDir(), name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}
