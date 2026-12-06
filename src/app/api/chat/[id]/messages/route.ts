import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { bus, chatChannel, userChannel } from "@/lib/server/bus";
import { viewMessage } from "@/lib/server/chat-view";
import { dialectOf } from "@/lib/dialects";
import { addMessage, chatFor } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { notify } from "@/lib/server/push";
import { isBlocked } from "@/lib/server/trust";

const Body = z.object({ text: z.string().trim().min(1).max(1000) });

// Simple per-user flood guard: at most 20 messages per minute.
const recent = new Map<number, number[]>();
function tooMany(userId: number) {
  const now = Date.now();
  const list = (recent.get(userId) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  recent.set(userId, list);
  return list.length > 20;
}

export async function POST(request: Request, ctx: RouteContext<"/api/chat/[id]/messages">) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  const chat = chatFor(user.id, Number((await ctx.params).id));
  if (!chat) return Response.json({ error: "not_found" }, { status: 404 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  if (isBlocked(user.id, chat.other.id)) return Response.json({ error: "blocked" }, { status: 403 });
  if (tooMany(user.id)) return Response.json({ error: "slow_down" }, { status: 429 });
  const { lang } = await locale();
  const msg = addMessage(chat.id, user.id, parsed.data.text, lang);
  bus.emit(chatChannel(chat.id), msg);
  bus.emit(userChannel(chat.other.id), { type: "chat" });
  void notify(chat.other.id);
  return Response.json(await viewMessage(msg, user.id, lang, dialectOf(user.country)));
}
