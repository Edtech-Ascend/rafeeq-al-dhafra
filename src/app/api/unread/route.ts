import { fmt } from "@/lib/i18n";
import { currentUser } from "@/lib/server/auth";
import { unreadCount } from "@/lib/server/data";
import { db } from "@/lib/server/db";
import { helpNews } from "@/lib/server/help";
import { locale } from "@/lib/server/locale";

// What is waiting for the signed-in person, and the line the phone notification shows, in their language.
// n = unread chat messages (the red number on "Chat"); help = new help requests for them or answers to theirs.
export async function GET() {
  const [user, { t }] = await Promise.all([currentUser(), locale()]);
  const headers = { "Cache-Control": "no-store" };
  if (!user) return Response.json({ n: 0, help: 0, title: "Rafeeq", body: t.alerts.fallback, url: "/" }, { headers });
  const n = unreadCount(user.id);
  const { asks, accepted } = helpNews(user.id);
  const orders = (db().prepare("SELECT COUNT(*) AS n FROM orders o JOIN places p ON p.id = o.place_id WHERE p.owner_id = ? AND o.status = 'new'")
    .get(user.id) as { n: number }).n;
  // The most urgent news decides what the notification says and where a tap goes.
  const [body, url] = asks
    ? [fmt(t.alerts.newRequests, { n: asks }), "/help"]
    : accepted
      ? [t.alerts.accepted, "/help"]
      : n
        ? [fmt(t.chat.newMessages, { n }), "/chat"]
        : orders
          ? [fmt(t.alerts.newOrders, { n: orders }), "/bookings"]
          : [t.alerts.fallback, "/"];
  return Response.json({ n, help: asks + accepted, total: n + asks + accepted + orders, title: "Rafeeq", body, url }, { headers });
}
