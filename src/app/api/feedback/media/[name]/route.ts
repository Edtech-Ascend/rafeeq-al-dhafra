import fs from "node:fs";
import { Readable } from "node:stream";
import { currentUser } from "@/lib/server/auth";
import { isAdmin } from "@/lib/server/admin";
import { mediaFile, mediaShown } from "@/lib/server/feedback";

// Testers' photos and videos: public once the team shows the feedback, before that only for the team.
// Videos answer range requests, which iPhone Safari needs to play them.
export async function GET(req: Request, ctx: RouteContext<"/api/feedback/media/[name]">) {
  const name = (await ctx.params).name;
  const found = mediaFile(name);
  if (!found || (!mediaShown(name) && !isAdmin(await currentUser()))) return new Response("Not found", { status: 404 });
  const size = fs.statSync(found.file).size;
  const head = { "Content-Type": found.type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const body = Readable.toWeb(fs.createReadStream(found.file, { start, end })) as ReadableStream;
    return new Response(body, { status: 206, headers: { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const body = Readable.toWeb(fs.createReadStream(found.file)) as ReadableStream;
  return new Response(body, { headers: { ...head, "Content-Length": String(size) } });
}
