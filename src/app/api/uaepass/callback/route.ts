import { cookies } from "next/headers";
import { currentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { publicOrigin } from "@/lib/server/origin";
import { exchangeCode, whatIsVerified } from "@/lib/server/uaepass";

export async function GET(request: Request) {
  const origin = await publicOrigin();
  const back = (r: string) => Response.redirect(`${origin}/me?verify=${r}`, 303);
  const url = new URL(request.url);
  const jar = await cookies();
  const expected = jar.get("uaepass_state")?.value;
  jar.delete({ name: "uaepass_state", path: "/api/uaepass" });
  const user = await currentUser();
  if (!user) return Response.redirect(`${origin}/signin?next=/me`, 303);
  if (url.searchParams.get("error")) return back("cancelled");
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return back("failed");

  const profile = await exchangeCode(code, `${origin}/api/uaepass/callback`).catch(() => null);
  if (!profile) return back("failed");
  const taken = db().prepare("SELECT id FROM users WHERE uaepass_uuid = ? AND id != ?").get(profile.uuid, user.id);
  if (taken) return back("used");

  const { idVerified, phoneMatches } = whatIsVerified(profile, user.phone);
  db().prepare(
    `UPDATE users SET uaepass_uuid = ?, id_verified = CASE WHEN ? THEN 'uaepass' ELSE id_verified END,
       phone_verified = CASE WHEN ? THEN 1 ELSE phone_verified END WHERE id = ?`,
  ).run(profile.uuid, idVerified ? 1 : 0, phoneMatches ? 1 : 0, user.id);
  return back(idVerified ? "ok" : "basic");
}
