import { z } from "zod";
import { cookies } from "next/headers";
import { isLang, LANG_COOKIE } from "@/lib/i18n/languages";
import { addFeedback, recentFrom, saveMedia, TRIED } from "@/lib/server/feedback";

const Form = z.object({
  name: z.string().trim().min(1).max(80),
  who: z.string().trim().min(3).max(400),
  stars: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().min(3).max(3000),
  contact: z.string().trim().max(120),
  agree: z.literal("1"),
});

// A plain form post (works without JavaScript), so phone videos are not held to the small server-action size limit.
export async function POST(req: Request) {
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/demo?fb=${q}#feedback` } });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return back("bad");
  }
  if (form.get("website")) return back("sent"); // hidden field only bots fill in
  const s = (k: string) => String(form.get(k) ?? "");
  const parsed = Form.safeParse({ name: s("name"), who: s("who"), stars: s("stars"), text: s("text"), contact: s("contact"), agree: s("agree") });
  if (!parsed.success) return back("missing");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (recentFrom(ip) >= 6) return back("slow");
  const file = form.get("media");
  const saved = file instanceof File ? await saveMedia(file) : null;
  if (saved === "too-big") return back("big");
  if (saved === "bad") return back("badfile");
  const tried = form.getAll("tried").map(String).filter((t) => (TRIED as readonly string[]).includes(t)).join(",");
  const lang = (await cookies()).get(LANG_COOKIE)?.value;
  addFeedback({
    ...parsed.data, tried, ip, lang: isLang(lang) ? lang : "",
    media: saved?.media ?? "", media_kind: saved?.media_kind ?? "",
  });
  return back("sent");
}
