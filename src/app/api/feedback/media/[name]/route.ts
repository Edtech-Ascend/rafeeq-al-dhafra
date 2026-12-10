import fs from "node:fs";
import { isAdmin } from "@/lib/server/admin";
import { currentUser } from "@/lib/server/auth";
import { isShownMedia, mediaPath } from "@/lib/server/feedback";

const TYPES: Record<string, string> = { webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };

// Tester photos and videos. Public only once the team shows the entry; the team sees everything.
export async function GET(req: Request, ctx: RouteContext<"/api/feedback/media/[name]">) {
  const name = (await ctx.params).name;
  const file = mediaPath(name);
  if (!file || (!isShownMedia(name) && !isAdmin(await currentUser()))) return new Response("Not found", { status: 404 });
  const size = fs.statSync(file).size;
  const type = TYPES[name.split(".").pop()!];
  const head = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" };
  // Phones (Safari) only play video when they can ask for parts of the file.
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const buf = Buffer.alloc(end - start + 1);
    const fd = fs.openSync(file, "r");
    try { fs.readSync(fd, buf, 0, buf.length, start); } finally { fs.closeSync(fd); }
    return new Response(new Uint8Array(buf), { status: 206, headers: { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(buf.length) } });
  }
  return new Response(new Uint8Array(fs.readFileSync(file)), { headers: { ...head, "Content-Length": String(size) } });
}
