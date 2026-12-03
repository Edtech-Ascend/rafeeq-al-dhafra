import { bus, userChannel } from "@/lib/server/bus";
import { handleIncoming, validSignature, whatsappEnabled } from "@/lib/server/whatsapp";

// Meta checks the webhook once with a GET.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (whatsappEnabled() && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

type Payload = { entry?: { changes?: { value?: { messages?: { from?: string; type?: string; text?: { body?: string } }[] } }[] }[] };

export async function POST(request: Request) {
  const raw = await request.text();
  if (!whatsappEnabled() || !validSignature(raw, request.headers.get("x-hub-signature-256"))) return new Response("Forbidden", { status: 403 });
  const data = JSON.parse(raw) as Payload;
  for (const e of data.entry ?? [])
    for (const c of e.changes ?? [])
      for (const m of c.value?.messages ?? []) {
        if (m.type !== "text" || !m.from || !m.text?.body) continue;
        const userId = handleIncoming(m.from, m.text.body);
        if (userId) bus.emit(userChannel(userId), { type: "verified" });
      }
  return new Response("OK"); // always 200 quickly so Meta doesn't retry
}
