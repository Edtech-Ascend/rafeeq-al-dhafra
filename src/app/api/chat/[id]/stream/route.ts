import { currentUser } from "@/lib/server/auth";
import { bus, chatChannel } from "@/lib/server/bus";
import { viewMessage } from "@/lib/server/chat-view";
import { dialectOf } from "@/lib/dialects";
import { chatFor, markRead, messagesOf, type MessageRow } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { sseResponse } from "@/lib/server/sse";

// Live messages for one chat, each translated into the reader's language.
export async function GET(request: Request, ctx: RouteContext<"/api/chat/[id]/stream">) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const chat = chatFor(user.id, Number((await ctx.params).id));
  if (!chat) return new Response("Not found", { status: 404 });
  const { lang } = await locale();
  const url = new URL(request.url);
  const after = Number(request.headers.get("last-event-id") ?? url.searchParams.get("after") ?? 0) || 0;

  return sseResponse(request, async (send) => {
    // Translate in order: queue each message behind the previous one.
    let queue = Promise.resolve();
    const push = (m: MessageRow) => {
      queue = queue.then(async () => {
        send("message", await viewMessage(m, user.id, lang, dialectOf(user.country)), m.id);
        markRead(chat.id, user.id); // the reader has this chat open
      });
    };
    const ch = chatChannel(chat.id);
    bus.on(ch, push);
    for (const m of messagesOf(chat.id, after)) push(m);
    return () => bus.off(ch, push);
  });
}
