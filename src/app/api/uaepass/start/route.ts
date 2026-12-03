import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/server/auth";
import { chosenLang } from "@/lib/server/locale";
import { publicOrigin } from "@/lib/server/origin";
import { authorizeUrl, uaepassConfig } from "@/lib/server/uaepass";

const secure = process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1";

export async function GET() {
  const origin = await publicOrigin();
  if (!(await currentUser())) return Response.redirect(`${origin}/signin?next=/me`, 303);
  if (!uaepassConfig().enabled) return Response.redirect(`${origin}/me?verify=off`, 303);
  const state = randomBytes(16).toString("hex");
  (await cookies()).set("uaepass_state", state, { httpOnly: true, sameSite: "lax", secure, path: "/api/uaepass", maxAge: 600 });
  return Response.redirect(authorizeUrl(`${origin}/api/uaepass/callback`, state, (await chosenLang()) ?? "en"), 303);
}
