import { currentUser } from "@/lib/server/auth";
import { unreadCount } from "@/lib/server/data";

// How many chat messages are waiting for the signed-in person (the red number on "Chat").
export async function GET() {
  const user = await currentUser();
  return Response.json({ n: user ? unreadCount(user.id) : 0 }, { headers: { "Cache-Control": "no-store" } });
}
