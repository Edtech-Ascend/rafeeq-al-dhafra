// One "Help" button for everything a visitor may need from a local person.
import type { Role } from "@/lib/server/auth";

export const HELP_KINDS = ["ride", "food", "guide", "translate", "photo", "rental", "other"] as const;
export type HelpKind = (typeof HELP_KINDS)[number];

export const HELP_ICON: Record<HelpKind, string> = {
  ride: "🚗", food: "🍲", guide: "🧭", translate: "🗣️", photo: "📷", rental: "⛺", other: "✍️",
};

/** Which local people see each kind of request. */
export const HELP_ROLES: Record<HelpKind, Role[]> = {
  ride: ["delivery", "guide", "host"],
  food: ["kitchen", "family", "delivery"],
  guide: ["guide"],
  translate: ["guide", "host", "storyteller"],
  photo: ["photographer"],
  rental: ["rental", "host"],
  other: ["family", "guide", "photographer", "storyteller", "delivery", "host", "kitchen", "craft", "rental"],
};

export const HELP_STATUSES = ["open", "accepted", "done", "cancelled"] as const;
export type HelpStatus = (typeof HELP_STATUSES)[number];

export function isHelpKind(v: unknown): v is HelpKind {
  return typeof v === "string" && (HELP_KINDS as readonly string[]).includes(v);
}

export function canHelpWith(roles: readonly string[], kind: HelpKind) {
  return HELP_ROLES[kind].some((r) => roles.includes(r));
}
