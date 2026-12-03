import type { Messages } from "@/lib/i18n";

export function rateLabels(t: Messages) {
  const r = t.rating;
  return { rateTitle: r.rateTitle, rateHint: r.rateHint, ratePlaceholder: r.ratePlaceholder, rateSend: r.rateSend, thanks: r.thanks, stars: [r.s1, r.s2, r.s3, r.s4, r.s5] };
}
