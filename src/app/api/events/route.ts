import { currentUser } from "@/lib/server/auth";
import { bus, userChannel } from "@/lib/server/bus";
import { sseResponse } from "@/lib/server/sse";

// Live "something changed for you" signal (new orders, order updates, new chat messages).
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  return sseResponse(request, (send) => {
    const ch = userChannel(user.id);
    const on = (e: { type: string }) => send("update", e);
    bus.on(ch, on);
    return () => bus.off(ch, on);
  });
}
