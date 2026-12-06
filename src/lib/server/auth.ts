import "server-only";
import { cookies } from "next/headers";
import { isLang, type Lang } from "@/lib/i18n/languages";
import { db } from "./db";
import { hashToken, newToken } from "./pin";

export const SESSION_COOKIE = "sid";
const MAX_AGE = 60 * 60 * 24 * 90; // 90 days
const DEVICE_COOKIE = "dev"; // random id of this browser, kept 2 years

function rememberDevice(userId: number, device: string | undefined) {
  if (device && /^[a-f0-9]{32,64}$/.test(device)) db().prepare("INSERT OR IGNORE INTO user_devices (user_id, device) VALUES (?, ?)").run(userId, device);
}

export type Role =
  | "visitor" | "family" | "guide" | "photographer" | "storyteller"
  | "delivery" | "host" | "kitchen" | "craft" | "rental";

export const ROLES: Role[] = [
  "visitor", "family", "guide", "photographer", "storyteller",
  "delivery", "host", "kitchen", "craft", "rental",
];

export type User = {
  id: number;
  name: string;
  phone: string;
  lang: Lang;
  roles: Role[];
  approved: boolean;
  country: string;
};

type UserRow = { id: number; name: string; phone: string; lang: string; roles: string; approved: number; country?: string };

export function toUser(r: UserRow): User {
  const roles = (JSON.parse(r.roles) as string[]).filter((x): x is Role => ROLES.includes(x as Role));
  return { id: r.id, name: r.name, phone: r.phone, lang: isLang(r.lang) ? r.lang : "en", roles, approved: r.approved === 1, country: r.country ?? "" };
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare(
      "SELECT u.id, u.name, u.phone, u.lang, u.roles, u.approved, u.country FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.banned = 0",
    )
    .get(hashToken(token)) as UserRow | undefined;
  if (row) rememberDevice(row.id, (await cookies()).get(DEVICE_COOKIE)?.value);
  return row ? toUser(row) : null;
}

/** Call only from a Server Function or Route Handler. */
export async function startSession(userId: number) {
  const token = newToken();
  db().prepare("INSERT INTO sessions (token_hash, user_id) VALUES (?, ?)").run(hashToken(token), userId);
  const store = await cookies();
  let device = store.get(DEVICE_COOKIE)?.value;
  if (!device || !/^[a-f0-9]{32,64}$/.test(device)) {
    device = newToken().replace(/[^a-f0-9]/g, "").padEnd(32, "0").slice(0, 32);
    store.set(DEVICE_COOKIE, device, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 730, path: "/",
      secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1" });
  }
  rememberDevice(userId, device);
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    maxAge: MAX_AGE,
    path: "/",
  });
}

/** This browser's id, if it has one. */
export async function currentDevice() {
  return (await cookies()).get(DEVICE_COOKIE)?.value;
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  store.delete(SESSION_COOKIE);
}
