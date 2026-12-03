import { readPhoto } from "@/lib/server/photos";

export async function GET(_: Request, ctx: RouteContext<"/api/photo/[id]">) {
  const buf = readPhoto((await ctx.params).id);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
}
