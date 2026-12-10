import "server-only";
import type { User } from "./auth";
import { db } from "./db";
import { normalizePhone } from "./pin";

/** Team members who approve new local providers. Set ADMIN_PHONES in the hosting panel (comma separated). */
export function adminPhones(): string[] {
  return (process.env.ADMIN_PHONES ?? (process.env.NODE_ENV === "production" ? "" : "0500000002"))
    .split(",")
    .map((p) => normalizePhone(p))
    .filter((p): p is string => !!p);
}

export function isAdmin(user: Pick<User, "phone"> | null) {
  if (!user) return false;
  return adminPhones().includes(normalizePhone(user.phone) ?? "");
}

export type AdminRow = { phone: string; id: number | null; name: string | null; photo: string | null };
/** Every team phone, with its account if one exists. */
export function adminAccounts(): AdminRow[] {
  const q = db().prepare("SELECT id, name, photo FROM users WHERE phone = ?");
  return adminPhones().map((phone) => {
    const u = q.get(phone) as { id: number; name: string; photo: string } | undefined;
    return { phone, id: u?.id ?? null, name: u?.name ?? null, photo: u?.photo ?? null };
  });
}

export type PendingUser = { id: number; name: string; phone: string; roles: string; photo: string; bio: string; phone_verified: number; id_verified: string; team_verified: number; created_at: string; places: number };

export function pendingProviders(): PendingUser[] {
  return db()
    .prepare(
      `SELECT u.id, u.name, u.phone, u.roles, u.photo, u.bio, u.phone_verified, u.id_verified, u.team_verified, u.created_at,
              (SELECT COUNT(*) FROM places p WHERE p.owner_id = u.id) AS places
       FROM users u WHERE u.approved = 0 ORDER BY u.id`,
    )
    .all() as PendingUser[];
}

export function approvedProviders(): PendingUser[] {
  return db()
    .prepare(
      `SELECT u.id, u.name, u.phone, u.roles, u.photo, u.bio, u.phone_verified, u.id_verified, u.team_verified, u.created_at,
              (SELECT COUNT(*) FROM places p WHERE p.owner_id = u.id) AS places
       FROM users u WHERE u.approved = 1 AND u.banned = 0 AND u.roles != '["visitor"]' ORDER BY u.id DESC LIMIT 100`,
    )
    .all() as PendingUser[];
}

/** Newest visitor-only accounts. They need no approval, so the team only checks them. */
export function newVisitors(): PendingUser[] {
  return db()
    .prepare(
      `SELECT u.id, u.name, u.phone, u.roles, u.photo, u.bio, u.phone_verified, u.id_verified, u.team_verified, u.created_at,
              0 AS places
       FROM users u WHERE u.roles = '["visitor"]' AND u.banned = 0 ORDER BY u.id DESC LIMIT 50`,
    )
    .all() as PendingUser[];
}

export function setApproved(userId: number, approved: boolean) {
  return db().prepare("UPDATE users SET approved = ? WHERE id = ?").run(approved ? 1 : 0, userId).changes > 0;
}
