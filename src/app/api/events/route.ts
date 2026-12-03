import { currentUser } from "@/lib/server/auth";
import { bus, HELP_CHANNEL, userChannel } from "@/lib/server/bus";
import { isHelper } from "@/lib/server/help";
import { sseResponse } from "@/lib/server/sse";

// Live "something changed for you" signal (new orders, order updates, new chat messages).
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  return sseResponse(request, (send) => {
    const ch = userChannel(user.id);
    const on = (e: { type: string }) => send("update", e);
    bus.on(ch, on);
    const helper = user.approved && isHelper(user.roles);
    if (helper) bus.on(HELP_CHANNEL, on);
    return () => {
      bus.off(ch, on);
      if (helper) bus.off(HELP_CHANNEL, on);
    };
  });
}
