import { currentUser } from "@/lib/server/auth";
import { publicKey, subscribe, unsubscribe, validEndpoint } from "@/lib/server/push";

// The key a browser needs to subscribe to phone notifications.
export function GET() {
  return Response.json({ key: publicKey() });
}

// Save (POST) or forget (DELETE) this browser's subscription.
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (!validEndpoint(body?.endpoint)) return Response.json({ error: "invalid" }, { status: 400 });
  subscribe(user.id, body.endpoint);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (validEndpoint(body?.endpoint)) unsubscribe(body.endpoint);
  return Response.json({ ok: true });
}
