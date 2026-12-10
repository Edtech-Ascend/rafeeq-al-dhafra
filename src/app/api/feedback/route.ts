import { z } from "zod";
import { addFeedback, FEEDBACK_WHO, ipHash, saveFeedbackMedia, tooMany } from "@/lib/server/feedback";
import { chosenLang } from "@/lib/server/locale";
import { publicOrigin } from "@/lib/server/origin";

const Input = z.object({
  name: z.string().trim().min(2).max(80),
  who: z.enum(FEEDBACK_WHO),
  about: z.string().trim().max(300),
  tried: z.string().trim().max(500),
  stars: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().min(10).max(3000),
});

// A plain form post (works without JavaScript), so testers on any phone can send photos and videos.
// Everything waits for the team on /admin before it shows on /demo.
export async function POST(req: Request) {
  const origin = await publicOrigin();
  const back = (r: string) => Response.redirect(`${origin}/demo?fb=${r}#feedback`, 303);
  let form: FormData;
  try { form = await req.formData(); } catch { return back("error"); }
  if (String(form.get("website") ?? "")) return back("sent"); // bots fill the hidden field
  const parsed = Input.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success || form.get("agree") !== "1") return back("error");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const hash = ipHash(ip);
  if (tooMany(hash)) return back("busy");
  const file = form.get("media");
  const media = await saveFeedbackMedia(file instanceof File ? file : null);
  if (media === "bad") return back("file");
  addFeedback({ ...parsed.data, lang: (await chosenLang()) ?? "en", media: media?.name ?? "", media_kind: media?.kind ?? "", ip_hash: hash });
  return back("sent");
}
