"use server";

import { isCountry } from "@/lib/dialects";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isHelpKind } from "@/lib/help";
import { inUae, isShortMapsLink, parseLocation, type LatLng } from "@/lib/geo";
import { isLang, LANG_COOKIE } from "@/lib/i18n/languages";
import type { OrderStatus } from "@/lib/orders";
import { currentDevice, currentUser, endSession, ROLES, startSession, type Role } from "@/lib/server/auth";
import * as trust from "@/lib/server/trust";
import { isReportKind, NEEDS_VERIFIED } from "@/lib/trust";
import { bus, HELP_CHANNEL, userChannel } from "@/lib/server/bus";
import * as data from "@/lib/server/data";
import * as exp from "@/lib/server/experiences";
import { db } from "@/lib/server/db";
import * as help from "@/lib/server/help";
import * as reviews from "@/lib/server/reviews";
import { savePhoto } from "@/lib/server/photos";
import { setFeedbackStatus } from "@/lib/server/feedback";
import { notify } from "@/lib/server/push";
import { translate } from "@/lib/server/translate";
import { adminPhones, isAdmin, setApproved } from "@/lib/server/admin";
import { newPhoneCheck, whatsappEnabled } from "@/lib/server/whatsapp";
import { locale } from "@/lib/server/locale";
import { hashPin, normalizePhone, PIN_RE, verifyPin } from "@/lib/server/pin";

/** Only allow same-site relative paths as a "go back to" target. */
function safeNext(v: FormDataEntryValue | null, fallback = "/") {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : fallback;
}

// ---------- language ----------
export async function setLanguage(formData: FormData) {
  const lang = formData.get("lang");
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
  const user = await currentUser();
  if (user) db().prepare("UPDATE users SET lang = ? WHERE id = ?").run(lang, user.id);
  redirect(safeNext(formData.get("next")));
}

// ---------- accounts ----------
const countryOf = (f: FormData) => { const c = String(f.get("country") ?? ""); return isCountry(c) ? c : ""; };
export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const { lang, t } = await locale();
  const name = String(formData.get("name") ?? "").trim().slice(0, 40);
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const pin = String(formData.get("pin") ?? "");
  const roles = formData.getAll("roles").filter((r): r is Role => ROLES.includes(r as Role));
  const country = countryOf(formData);
  const fields = { name, phone: String(formData.get("phone") ?? ""), country };
  if (!name) return { error: t.auth.nameRequired, fields };
  if (!phone) return { error: t.auth.phoneInvalid, fields };
  if (!PIN_RE.test(pin)) return { error: t.auth.pinInvalid, fields };
  if (roles.length === 0) return { error: t.auth.rolesRequired, fields };
  const exists = db().prepare("SELECT 1 FROM users WHERE phone = ?").get(phone);
  if (exists) return { error: t.auth.phoneTaken, fields };
  if (trust.isBanned("phone", phone)) return { error: t.trust.banned, fields };
  if (await tooManySignUps()) return { error: t.trust.slowDown, fields };
  // A new account on a banned browser starts frozen until the team checks it.
  const frozen = trust.isBanned("device", await currentDevice()) ? 1 : 0;
  // Visitors need no approval; providers wait for the team (ID is checked offline).
  const approved = roles.every((r) => r === "visitor") ? 1 : 0;
  const r = db()
    .prepare("INSERT INTO users (name, phone, pin_hash, lang, roles, approved, frozen, country) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(name, phone, hashPin(pin), lang, JSON.stringify(roles), approved, frozen, country);
  await startSession(Number(r.lastInsertRowid));
  redirect(safeNext(formData.get("next"), "/me"));
}

// At most 5 new accounts an hour from one network.
const signUpHits = new Map<string, number[]>();
async function tooManySignUps() {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const list = (signUpHits.get(ip) ?? []).filter((x) => now - x < 3_600_000);
  signUpHits.set(ip, [...list, now]);
  return list.length >= 5;
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const { t } = await locale();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const pin = String(formData.get("pin") ?? "");
  const fields = { phone: String(formData.get("phone") ?? "") };
  const row = phone
    ? (db().prepare("SELECT id, pin_hash FROM users WHERE phone = ?").get(phone) as { id: number; pin_hash: string } | undefined)
    : undefined;
  if (!row || !PIN_RE.test(pin) || !verifyPin(pin, row.pin_hash)) return { error: t.auth.wrongPin, fields };
  if (trust.isBanned("phone", phone)) return { error: t.trust.banned, fields };
  await startSession(row.id);
  redirect(safeNext(formData.get("next"), "/"));
}

export async function signOut() {
  await endSession();
  redirect("/");
}

async function requireUser(next: string) {
  const user = await currentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

// ---------- orders ----------
const OrderInput = z.object({
  placeId: z.number().int().positive(),
  lines: z.array(z.object({ productId: z.number().int().positive(), qty: z.number().int().min(1).max(99) })).min(1).max(30),
  note: z.string().max(500),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
});

export type OrderRefusal = "auth" | "invalid" | "frozen" | "limit" | "delivery" | "verifiedOnly" | "blocked";
export async function placeOrder(input: z.infer<typeof OrderInput>): Promise<{ ok: true; id: number } | { ok: false; reason: OrderRefusal }> {
  const user = await currentUser();
  if (!user) return { ok: false, reason: "auth" };
  const parsed = OrderInput.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const { placeId, lines, note, lat, lng } = parsed.data;
  const order = data.createOrder(user.id, placeId, lines, note, lat, lng);
  if (!order) return { ok: false, reason: "invalid" };
  if (order.blocked) return { ok: false, reason: order.blocked };
  bus.emit(userChannel(order.ownerId), { type: "order" });
  void notify(order.ownerId);
  revalidatePath("/bookings");
  return { ok: true, id: order.id };
}

export async function moveOrder(formData: FormData) {
  const user = await requireUser("/bookings");
  const id = Number(formData.get("id"));
  const to = String(formData.get("to")) as OrderStatus;
  const moved = data.moveOrder(user.id, id, to);
  if (moved) bus.emit(userChannel(moved.visitorId), { type: "order" });
  revalidatePath("/bookings");
}

// ---------- follows ----------
export async function toggleFollow(formData: FormData) {
  const placeId = Number(formData.get("placeId"));
  const user = await requireUser(`/places/${placeId}`);
  data.setFollow(user.id, placeId, formData.get("on") === "1");
  revalidatePath(`/places/${placeId}`);
}

export async function setOpenNow(formData: FormData) {
  const placeId = Number(formData.get("placeId"));
  const user = await requireUser(`/places/${placeId}`);
  data.setOpenNow(user.id, placeId, formData.get("open") === "1");
  revalidatePath(`/places/${placeId}`);
  revalidatePath("/map");
}

// ---------- chat ----------
export async function startChat(formData: FormData) {
  const placeId = Number(formData.get("placeId")) || null;
  const otherId = Number(formData.get("otherId"));
  const user = await requireUser(placeId ? `/places/${placeId}` : "/chat");
  const chatId = data.openChat(user.id, otherId, placeId);
  redirect(chatId ? `/chat/${chatId}` : "/chat");
}

// ---------- my shop ----------
const KINDS = ["shop", "farm", "kitchen", "stall", "camp", "viewpoint"] as const;

export async function createShop(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/me");
  const { lang, t } = await locale();
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const story = String(formData.get("story") ?? "").trim().slice(0, 600);
  const kind = String(formData.get("kind"));
  const pos = readPos(formData);
  if (!name || !(KINDS as readonly string[]).includes(kind)) return { error: t.auth.invalid };
  if (!pos) return { error: t.loc.required };
  const icons: Record<string, string> = { shop: "🛍️", farm: "🌴", kitchen: "🍲", stall: "🧺", camp: "⛺", viewpoint: "📸" };
  data.createPlace(user.id, { kind, name, story, storyLang: lang, lat: pos.lat, lng: pos.lng, hours: "", icon: icons[kind] });
  revalidatePath("/me");
  return undefined;
}

export async function addProduct(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/me");
  const { t } = await locale();
  const placeId = Number(formData.get("placeId"));
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const price = Math.round(Number(formData.get("price")));
  if (!name || !Number.isFinite(price) || price < 1 || price > 100000) return { error: t.auth.invalid };
  if (!data.addProduct(user.id, placeId, name, price, "🛍️")) return { error: t.app.error };
  revalidatePath("/me");
  revalidatePath(`/places/${placeId}`);
  return undefined;
}

// ---------- locations ----------
function readPos(formData: FormData): LatLng | null {
  const lat = Number(formData.get("lat"));
  const lng = Number(formData.get("lng"));
  if (!formData.get("lat") || !formData.get("lng") || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const pos = { lat, lng };
  return inUae(pos) ? pos : null;
}

export async function updatePlaceLocation(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/me");
  const { t } = await locale();
  const placeId = Number(formData.get("placeId"));
  const pos = readPos(formData);
  if (!pos) return { error: t.loc.required };
  if (!data.movePlace(user.id, placeId, pos.lat, pos.lng)) return { error: t.app.error };
  revalidatePath("/me");
  revalidatePath(`/places/${placeId}`);
  revalidatePath("/map");
  return { fields: { saved: "1" } };
}

const MAPS_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "www.google.com", "google.com", "maps.google.com", "www.google.ae", "consent.google.com"]);

/** Open a short Google Maps share link (only on Google hosts) and read the position it points to. */
export async function resolveMapsLink(link: string): Promise<LatLng | null> {
  if (!(await currentUser())) return null;
  if (!isShortMapsLink(link)) return null;
  let url = link.trim();
  for (let hop = 0; hop < 5; hop++) {
    const u = new URL(url);
    if (u.protocol !== "https:" || !MAPS_HOSTS.has(u.hostname)) return null;
    const found = parseLocation(url);
    if (found) return found;
    try {
      const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } });
      const next = res.headers.get("location");
      if (!next) {
        const html = res.status === 200 ? (await res.text()).slice(0, 200_000) : "";
        const m = html.match(/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/);
        return m ? parseLocation(`@${m[1]},${m[2]}`) : null;
      }
      url = new URL(next, url).toString();
    } catch {
      return null;
    }
  }
  return null;
}

// ---------- help ----------
export async function askHelp(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/help");
  const { lang, t } = await locale();
  const kind = formData.get("kind");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  if (!isHelpKind(kind)) return { error: t.auth.invalid };
  if (kind === "other" && !note) return { error: t.help.noteRequired };
  const tr = trust.trustOf(user.id);
  if (tr.frozen) return { error: t.trust.frozen };
  if ((NEEDS_VERIFIED as readonly string[]).includes(kind) && !tr.verified) return { error: t.trust.needVerified };
  const pos = readPos(formData);
  const id = help.createHelp(user.id, kind, note, lang, pos?.lat ?? null, pos?.lng ?? null);
  void help.sendHelp(id).done; // phone alerts go out in the background
  bus.emit(HELP_CHANNEL, { type: "help" });
  revalidatePath("/help");
  redirect("/help?sent=1");
}

export async function acceptHelpRequest(formData: FormData) {
  const user = await requireUser("/help");
  const h = help.acceptHelp(user, Number(formData.get("id")));
  if (!h) {
    revalidatePath("/help");
    return;
  }
  bus.emit(userChannel(h.visitor_id), { type: "help" });
  bus.emit(HELP_CHANNEL, { type: "help" });
  void notify(h.visitor_id);
  redirect(`/chat/${h.chat_id}`);
}

export async function moveHelpRequest(formData: FormData) {
  const user = await requireUser("/help");
  const to = formData.get("to") === "done" ? "done" : "cancelled";
  const h = help.moveHelp(user.id, Number(formData.get("id")), to);
  if (h) {
    for (const id of [h.visitor_id, h.helper_id]) if (id) bus.emit(userChannel(id), { type: "help" });
    bus.emit(HELP_CHANNEL, { type: "help" });
  }
  revalidatePath("/help");
}

// ---------- ratings ----------
export async function rate(input: { source: "order" | "help"; id: number; stars: number; text: string }) {
  const user = await currentUser();
  if (!user) return false;
  const { lang } = await locale();
  const source = input.source === "help" ? "help" : "order";
  const ok = reviews.addReview(user.id, source, Number(input.id), Math.round(Number(input.stars)), String(input.text ?? "").trim(), lang);
  // Lists elsewhere pick up the new rating on their next load; this screen keeps showing the thank-you.
  if (ok) revalidatePath("/map");
  return ok;
}

// ---------- profile ----------
export async function saveProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/me");
  const { t } = await locale();
  const bio = String(formData.get("bio") ?? "").trim().slice(0, 400);
  const file = formData.get("photo");
  let photo: string | null = null;
  if (file instanceof File && file.size > 0) {
    photo = await savePhoto(file);
    if (!photo) return { error: t.profile.photoBad };
  }
  data.updateProfile(user.id, bio, photo, countryOf(formData));
  revalidatePath("/me");
  revalidatePath(`/u/${user.id}`);
  return { fields: { saved: "1" } };
}

// ---------- phone check (WhatsApp) ----------
export async function startPhoneCheck(): Promise<{ link: string } | null> {
  const user = await currentUser();
  if (!user || !whatsappEnabled()) return null;
  return { link: newPhoneCheck(user.id).link };
}

// ---------- safety: block, report, provider options ----------
export async function blockUser(formData: FormData) {
  const user = await requireUser("/chat");
  const other = Number(formData.get("otherId"));
  trust.setBlock(user.id, other, formData.get("on") === "1");
  const back = safeNext(formData.get("next"), "/chat");
  revalidatePath(back);
  redirect(back);
}

export async function report(_: FormState, formData: FormData): Promise<FormState> {
  const back = safeNext(formData.get("next"), "/");
  const user = await requireUser(back);
  const { t } = await locale();
  const kind = formData.get("kind");
  if (!isReportKind(kind)) return { error: t.auth.invalid };
  const num = (k: string) => Number(formData.get(k)) || null;
  const chatId = num("chatId");
  // Only report a chat you are in.
  if (chatId && !data.chatFor(user.id, chatId)) return { error: t.auth.invalid };
  trust.addReport(user.id, { kind, targetId: num("targetId"), placeId: num("placeId"), chatId, note: String(formData.get("note") ?? "").trim() });
  revalidatePath("/admin");
  return { fields: { sent: "1" } };
}

export async function setVerifiedOnly(formData: FormData) {
  const user = await requireUser("/me");
  trust.setVerifiedOnly(user.id, formData.get("on") === "1");
  revalidatePath("/me");
}

// ---------- team: trust decisions ----------
// Team accounts can't be banned from the team page; remove them from ADMIN_PHONES first.
function isTeamAccount(id: number) {
  const u = db().prepare("SELECT phone FROM users WHERE id = ?").get(id) as { phone: string } | undefined;
  return !!u && adminPhones().includes(u.phone);
}

export async function teamAction(formData: FormData) {
  const user = await requireUser("/admin");
  if (!isAdmin(user)) return;
  const id = Number(formData.get("id"));
  const on = formData.get("on") === "1";
  switch (formData.get("do")) {
    case "verify": trust.setTeamVerified(id, on); break;
    case "freeze": trust.setFrozen(id, on); break;
    case "ban": if (id !== user.id && !isTeamAccount(id)) { if (on) trust.ban(id); else trust.unban(id); } break;
    case "close": trust.closeReport(id); break;
  }
  revalidatePath("/admin");
  revalidatePath("/map");
}

// ---------- team: hide a suspicious review ----------
export async function hideReview(formData: FormData) {
  const user = await requireUser("/admin");
  if (!isAdmin(user)) return;
  reviews.setReviewHidden(Number(formData.get("id")), formData.get("on") === "1");
  revalidatePath("/admin");
  revalidatePath("/map");
}

// ---------- team: tester feedback on /demo ----------
export async function feedbackStatus(formData: FormData) {
  const user = await requireUser("/admin");
  if (!isAdmin(user)) return;
  const status = formData.get("status");
  if (status !== "shown" && status !== "hidden" && status !== "pending") return;
  setFeedbackStatus(Number(formData.get("id")), status);
  revalidatePath("/admin");
  revalidatePath("/demo");
}

// ---------- team: approve providers ----------
export async function approveProvider(formData: FormData) {
  const user = await requireUser("/admin");
  if (!isAdmin(user)) return;
  const id = Number(formData.get("id"));
  if (setApproved(id, formData.get("on") === "1")) bus.emit(userChannel(id), { type: "approved" });
  revalidatePath("/admin");
  revalidatePath("/map");
}

// ---------- face-to-face interpreter ----------
const talkHits = new Map<string, number[]>();

export async function translateSpoken(text: string, from: string, to: string): Promise<{ text: string; ok: boolean } | null> {
  if (!isLang(from) || !isLang(to)) return null;
  const clean = String(text ?? "").trim().slice(0, 500);
  if (!clean) return null;
  // At most 30 lines a minute per visitor (no sign-in needed to talk with a local person).
  const h = await headers();
  const who = (await currentUser())?.id?.toString() ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  const now = Date.now();
  const recent = (talkHits.get(who) ?? []).filter((x) => now - x < 60_000);
  if (recent.length >= 30) return null;
  talkHits.set(who, [...recent, now]);
  return translate(clean, from, to);
}

// ---------- experiences ----------
const ExperienceInput = z.object({
  placeId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(80),
  details: z.string().trim().max(600),
  price: z.coerce.number().int().min(0).max(10000),
  minutes: z.coerce.number().int().min(10).max(24 * 60),
  seats: z.coerce.number().int().min(1).max(200),
});

export async function addExperience(formData: FormData) {
  const placeId = Number(formData.get("placeId"));
  const user = await requireUser(`/places/${placeId}`);
  const parsed = ExperienceInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`/places/${placeId}?exp=invalid#experiences`);
  const { title, details, price, minutes, seats } = parsed.data;
  exp.addExperience(user.id, placeId, { title, details, lang: user.lang, price, minutes, seats });
  revalidatePath(`/places/${placeId}`);
  redirect(`/places/${placeId}#experiences`);
}

export async function addExperienceTime(formData: FormData) {
  const placeId = Number(formData.get("placeId"));
  const user = await requireUser(`/places/${placeId}`);
  const at = exp.uaeLocalToMs(String(formData.get("startsAt") ?? ""));
  const ok = at !== null && exp.addSlot(user.id, Number(formData.get("experienceId")), at);
  revalidatePath(`/places/${placeId}`);
  redirect(`/places/${placeId}${ok ? "" : "?exp=time"}#experiences`);
}

export async function bookExperience(formData: FormData) {
  const placeId = Number(formData.get("placeId"));
  const user = await requireUser(`/places/${placeId}`);
  const r = exp.book(user.id, Number(formData.get("slotId")), Number(formData.get("people")));
  if ("refused" in r) redirect(`/places/${placeId}?exp=${r.refused}#experiences`);
  bus.emit(userChannel(r.ownerId), { type: "order" });
  void notify(r.ownerId);
  revalidatePath("/bookings");
  revalidatePath(`/places/${placeId}`);
  redirect(`/tickets/${r.code}`);
}

export async function checkInTicket(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const user = await requireUser(`/tickets/${code}`);
  const t = exp.checkIn(user.id, code);
  if (t) bus.emit(userChannel(t.visitor_id), { type: "order" });
  revalidatePath("/bookings");
  revalidatePath(`/tickets/${code}`);
}

export async function cancelTicket(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const user = await requireUser(`/tickets/${code}`);
  const t = exp.cancel(user.id, code);
  if (t) bus.emit(userChannel(t.owner_id), { type: "order" });
  revalidatePath("/bookings");
  revalidatePath(`/tickets/${code}`);
}

// ---------- judges' demo ----------
// One tap signs in to a fixed sample account (never a real one). Turn off with DEMO_LOGIN=0.
const DEMO_ACCOUNTS = { visitor: ["0500000023", "/map"], provider: ["0500000013", "/places/4"] } as const;

export async function demoSignIn(formData: FormData) {
  const role = formData.get("role") === "provider" ? "provider" : "visitor";
  if (process.env.DEMO_LOGIN === "0") redirect("/demo?off=1");
  const [phone, next] = DEMO_ACCOUNTS[role];
  const row = db().prepare("SELECT id FROM users WHERE phone = ? AND is_sample = 1").get(phone) as { id: number } | undefined;
  if (!row) redirect("/demo?off=1");
  const store = await cookies();
  if (!isLang(store.get(LANG_COOKIE)?.value)) store.set(LANG_COOKIE, "en", { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
  await startSession(row.id);
  redirect(next);
}
