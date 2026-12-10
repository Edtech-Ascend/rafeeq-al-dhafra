import { currentUser } from "@/lib/server/auth";
import { isAdmin } from "@/lib/server/admin";
import { feedbackCsv, listFeedback } from "@/lib/server/feedback";
import { publicOrigin } from "@/lib/server/origin";

// Team only: every tester's feedback as a spreadsheet (CSV) or JSON, with links to their photos and videos.
export async function GET(req: Request) {
  if (!isAdmin(await currentUser())) return new Response("Not allowed", { status: 403 });
  const rows = listFeedback();
  const day = new Date().toISOString().slice(0, 10);
  if (new URL(req.url).searchParams.get("format") === "json") {
    return new Response(JSON.stringify(rows, null, 2), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="rafeeq-feedback-${day}.json"` },
    });
  }
  return new Response(feedbackCsv(rows, await publicOrigin()), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="rafeeq-feedback-${day}.csv"` },
  });
}
