import { isAdmin } from "@/lib/server/admin";
import { currentUser } from "@/lib/server/auth";
import { feedbackCsv } from "@/lib/server/feedback";
import { publicOrigin } from "@/lib/server/origin";
import { en } from "@/lib/i18n/en";

// Every tester entry as a spreadsheet (opens in Excel), for the team only.
export async function GET() {
  if (!isAdmin(await currentUser())) return new Response("Not found", { status: 404 });
  return new Response(feedbackCsv(await publicOrigin(), (k) => (en.demo as Record<string, string>)[k] ?? k), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="rafeeq-feedback-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
