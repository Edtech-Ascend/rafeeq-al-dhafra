// Trust levels and simple abuse rules, shared by server code and tests.

export type Level = "new" | "verified" | "trusted";

export type TrustFacts = { verified: boolean; done: number; openReports: number };

/** New = just signed up. Verified = phone, ID or team check. Trusted = verified + 3 finished jobs without reports. */
export function levelOf(f: TrustFacts): Level {
  if (!f.verified) return "new";
  return f.done >= 3 && f.openReports === 0 ? "trusted" : "verified";
}

/** How many orders a visitor may have open (new or accepted) at the same time. */
export const OPEN_LIMIT: Record<Level, number> = { new: 1, verified: 3, trusted: 10 };

/** Help kinds that send a person to the visitor: only for verified visitors. */
export const NEEDS_VERIFIED = ["ride", "guide"] as const;

/** No-shows before the account is frozen until the team checks it. */
export const NO_SHOW_FREEZE = 2;

/** Distinct reports on a place before it is hidden until the team checks it. */
export const PLACE_REPORT_HIDE = 2;

export const REPORT_KINDS = ["chat", "noshow_provider", "not_here", "price", "fake", "other"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export function isReportKind(v: unknown): v is ReportKind {
  return typeof v === "string" && (REPORT_KINDS as readonly string[]).includes(v);
}

/** Links, bank numbers (IBAN) or long digit runs in a chat message: warn the other person. */
export function riskyMessage(text: string) {
  const s = text.replace(/[\s-]/g, "");
  return /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|ae|me|ly|link)\b)/i.test(text) || /AE\d{21}/i.test(s) || /\d{12,}/.test(s);
}

/**
 * A review looks bought or fake when a brand-new account (under 7 days) reviews the only shop it ever used with 5 stars,
 * or 3+ new accounts review the same person within one day.
 */
export function looksSuspicious(r: { authorAgeDays: number; authorTargets: number; stars: number; newReviewsSameTargetToday: number }) {
  if (r.authorAgeDays < 7 && r.authorTargets <= 1 && r.stars === 5) return true;
  return r.authorAgeDays < 7 && r.newReviewsSameTargetToday >= 2; // this one makes 3
}
