// Feature screenshots for /demo, one set per language: node scripts/feature-shots/shots.mjs [lang ...]
// First: npm run build, then scripts/feature-shots/serve.sh (fresh demo DB on :3300 + stub translator).
// Map tiles: put OSM raster tiles (z_x_y.png) and pois.json in ASSETS (default /tmp/feature-assets).
// Output: public/demo/features/<lang>/<name>.jpg. Bump SHOTS_V in src/app/demo/page.tsx after re-making them.
import { chromium } from "@playwright/test";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
const __dirname = path.dirname(new URL(import.meta.url).pathname);
const B = "http://localhost:3300", A = process.env.ASSETS || "/tmp/feature-assets", OUT = path.resolve(__dirname, "../../public/demo/features");
const P = JSON.parse(fs.readFileSync(__dirname + "/phrases.json"));
const LANGS = process.argv.slice(2).length ? process.argv.slice(2) : ["ar","en","ur","hi","bn","ml","ta","tl","fa","zh","ru","fr","de","es","tr"];
const SARAH = "0500000023", SAEED = "0500000013", TEAM = "0500000002";
const db = new Database("/tmp/feat.db");

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  async function ctx(lang, phone) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true });
    await c.route("https://tiles.openfreemap.org/**", (r) => r.abort());
    await c.route("https://tile.openstreetmap.org/**", (r) => { const m = r.request().url().match(/(\d+)\/(\d+)\/(\d+)\.png/); const f = `${A}/tiles/${m[1]}_${m[2]}_${m[3]}.png`; return fs.existsSync(f) ? r.fulfill({ path: f, contentType: "image/png" }) : r.abort(); });
    await c.route("**/api/pois**", (r) => r.fulfill({ path: `${A}/pois.json`, contentType: "application/json" }));
    const p = await c.newPage();
    if (phone) { await p.goto(B + "/signin"); await p.fill("#phone", phone); await p.fill("#pin", "1234"); await p.locator("form button[type=submit]").last().click(); await p.waitForURL((u) => !u.pathname.startsWith("/signin")); }
    await c.addCookies([{ name: "lang", value: lang, url: B }]);
    return p;
  }
  const go = async (p, path, wait = 900) => { await p.goto(B + path); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(wait); };
  // Scroll so an element sits just under the sticky header.
  const at = (p, sel) => p.locator(sel).first().evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 128));

  // ---- one-time setup (English UI): an order, a booking, a chat, a pending provider, a report
  let meta = fs.existsSync("/tmp/feat-meta.json") ? JSON.parse(fs.readFileSync("/tmp/feat-meta.json")) : null;
  if (!meta) {
    const v = await ctx("en", SARAH);
    await go(v, "/places/4");
    const row = v.locator("li").filter({ hasText: "Fresh rutab" }).last();
    await row.getByRole("button").first().click(); await v.waitForTimeout(300);
    await row.getByRole("button").last().click();
    await v.locator("#note").fill("Camp near Moreeb Dune, after 6 PM");
    await v.getByRole("button", { name: "Send order" }).click(); await v.waitForTimeout(800);
    await go(v, "/places/4"); await v.getByTestId("book").first().click(); await v.waitForURL(/tickets/);
    const ticket = new URL(v.url()).pathname;
    await go(v, "/places/4"); await v.getByRole("button", { name: "Message", exact: true }).first().click(); await v.waitForURL(/\/chat\/\d+/);
    const chat = Number(new URL(v.url()).pathname.split("/").pop());
    await v.context().close();
    const n = await ctx("en");
    await go(n, "/signup"); await n.fill("#name", "Khalfan"); await n.fill("#phone", "0501112233"); await n.fill("#pin", "1234");
    await n.getByText("Be a guide").click(); await n.locator("form button[type=submit]").last().click(); await n.waitForTimeout(1500);
    await n.context().close();
    db.prepare("INSERT INTO reports (reporter_id, target_id, place_id, kind, note) VALUES (10, 6, 6, 'price', '')").run();
    meta = { ticket, chat }; fs.writeFileSync("/tmp/feat-meta.json", JSON.stringify(meta));
  }

  for (const L of LANGS) {
    const dir = `${OUT}/${L}`; fs.mkdirSync(dir, { recursive: true });
    const shot = (p, name) => p.screenshot({ path: `${dir}/${name}.jpg`, type: "jpeg", quality: 72 });
    // The chat: visitor writes in L (English when the page is Arabic), Saeed answers in Arabic.
    const vl = L === "ar" ? "en" : L;
    db.prepare("DELETE FROM messages WHERE chat_id = ?").run(meta.chat);
    db.prepare("INSERT INTO messages (chat_id, sender_id, text, lang) VALUES (?, 10, ?, ?)").run(meta.chat, P.QC[vl], vl);
    db.prepare("INSERT INTO messages (chat_id, sender_id, text, lang) VALUES (?, 5, ?, 'ar')").run(meta.chat, P.AC.ar);

    const v = await ctx(L, SARAH);
    await go(v, "/talk"); await v.fill("#talk-type", P.QT[L]); await v.locator("#talk-type").press("Enter");
    await v.getByTestId("side-them").getByTestId("said").waitFor(); await v.waitForTimeout(400); await shot(v, "talk");
    if (L !== "ar") { await go(v, `/chat/${meta.chat}`); await shot(v, "chat"); }
    await go(v, "/help"); await shot(v, "help");
    await go(v, meta.ticket); await shot(v, "ticket");
    await go(v, "/map", 2500); await shot(v, "map");
    await go(v, "/sos"); await v.getByRole("button").filter({ hasText: "🏜" }).first().click(); await v.waitForTimeout(500);
    await at(v, "[data-testid=situation]"); await v.waitForTimeout(300); await shot(v, "sos");
    await go(v, "/places/1"); await at(v, "[data-testid=reviews]"); await v.waitForTimeout(300); await shot(v, "reviews");
    await go(v, "/places/1"); await v.getByTestId("directions").first().click();
    await v.getByTestId("directions-sheet").waitFor({ state: "visible" }); await v.waitForTimeout(500); await shot(v, "directions");
    await go(v, "/language"); await shot(v, "languages");
    await v.context().close();

    const s = await ctx(L, SAEED);
    if (L === "ar") { await go(s, `/chat/${meta.chat}`); await shot(s, "chat"); }
    await go(s, "/bookings"); await shot(s, "orders");
    await go(s, meta.ticket); await at(s, "[data-testid=ticket]"); await shot(s, "checkin");
    await go(s, "/places/4/qr"); await shot(s, "qr");
    await go(s, "/me"); await shot(s, "verify");
    await go(s, "/me"); await s.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await s.waitForTimeout(300); await shot(s, "shop");
    await go(s, "/u/2"); await shot(s, "profile");
    await s.context().close();

    const n = await ctx(L);
    await go(n, "/signup"); await shot(n, "roles");
    await n.context().close();

    const t = await ctx(L, TEAM);
    await go(t, "/admin"); await shot(t, "admin");
    await at(t, "[data-testid=report-row]"); await shot(t, "reports");
    await t.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await t.waitForTimeout(300); await shot(t, "ratings");
    await t.context().close();
    console.log("done", L);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
