import { currentUser } from "@/lib/server/auth";
import { unreadCount } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";

// How many chat messages are waiting for the signed-in person (the red number on "Chat"),
// and the line the phone notification shows, in the person's language.
export async function GET() {
  const [user, { t }] = await Promise.all([currentUser(), locale()]);
  const n = user ? unreadCount(user.id) : 0;
  return Response.json({ n, title: "Rafeeq", body: t.chat.newMessages.replace("{n}", String(n)) }, { headers: { "Cache-Control": "no-store" } });
}
