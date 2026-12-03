// Visits a site like a person would, one page at a time: desktop first, then a few pages at phone
// width, then the home page in dark mode. On each page it waits for fonts and lazy content, steps past
// cookie banners, runs collect.js, captures the stylesheets, takes screenshots and records how buttons,
// links and inputs change on :hover and :focus. It reads robots.txt and skips what it disallows.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DESKTOP, PHONE, launch, loadPlaywright } from "./browser.mjs";
import { emptyCss, scanCss } from "./css.mjs";
import { distance } from "./color.mjs";
import { genericOf, googleFamily, isSystemFont, fontPlan } from "./fonts.mjs";
import { comparisonSheet, measureCandidates, measureOriginals, rankMatches } from "./fontmatch.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const COLLECT = readFileSync(join(here, "..", "collect.js"), "utf8");
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ——— robots.txt ———

export async function robotsFor(origin) {
  try {
    const response = await fetch(new URL("/robots.txt", origin), { signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (design-system extraction; one visitor)" } });
    if (!response.ok) return { allowed: () => true, found: false };
    const lines = (await response.text()).split(/\r?\n/).map((line) => line.replace(/#.*/, "").trim());
    const groups = [];
    let group = null;
    for (const line of lines) {
      const [key, ...rest] = line.split(":");
      const value = rest.join(":").trim();
      if (!key) continue;
      const field = key.trim().toLowerCase();
      if (field === "user-agent") {
        if (!group || group.rules.length) groups.push(group = { agents: [], rules: [] });
        group.agents.push(value.toLowerCase());
      } else if ((field === "allow" || field === "disallow") && group) group.rules.push({ allow: field === "allow", path: value });
    }
    const rules = groups.filter((g) => g.agents.includes("*")).flatMap((g) => g.rules).filter((rule) => rule.path);
    const toRegex = (path) => new RegExp(`^${path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$")}`);
    const compiled = rules.map((rule) => ({ ...rule, re: toRegex(rule.path), length: rule.path.length }));
    return {
      found: true,
      allowed(path) {
        const matches = compiled.filter((rule) => rule.re.test(path)).sort((a, b) => b.length - a.length || Number(b.allow) - Number(a.allow));
        return !matches.length || matches[0].allow;
      },
    };
  } catch {
    return { allowed: () => true, found: false };
  }
}

// ——— One page ———

const CONSENT_BUTTON = /^(accept|accept all|accept all cookies|allow all|allow all cookies|agree|i agree|got it|ok|okay|reject all|decline|deny|necessary only|only necessary|continue without accepting)$/i;

// Consent managers that live in iframes or shadow DOM (Sourcepoint, TrustArc, Usercentrics…): hidden so
// they're neither measured nor in the screenshots.
const CONSENT_CSS = "#usercentrics-root,#CybotCookiebotDialog,[id^=sp_message_container],#onetrust-consent-sdk,#truste-consent-track,.truste_box_overlay,.osano-cm-window,#cookiescript_injected,.cky-consent-container,#didomi-host,.qc-cmp2-container,#cmpwrapper,#iubenda-cs-banner,.cc-window,#hs-eu-cookie-confirmation{display:none!important}";

async function prepare(page) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.addStyleTag({ content: CONSENT_CSS }).catch(() => {});
  // Step past a cookie banner: click its accept or reject button (a throwaway browser profile, nothing kept).
  await page.evaluate((pattern) => {
    const re = new RegExp(pattern, "i");
    const scope = document.querySelectorAll("[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id^=onetrust],[aria-label*=cookie i],[role=dialog],[aria-modal=true]");
    for (const box of scope) {
      for (const button of box.querySelectorAll("button,a,[role=button]")) {
        if (re.test((button.textContent || "").trim())) { button.click(); return; }
      }
    }
  }, CONSENT_BUTTON.source).catch(() => {});
  // Scroll through once, so lazy images and scroll-triggered reveals load, then back to the top.
  await page.evaluate(async () => {
    const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
    const limit = Math.min(document.documentElement.scrollHeight, 24000);
    for (let y = 0; y < limit; y += step) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 90));
    }
    window.scrollTo(0, 0);
  }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
  await sleep(500);
}

async function shoot(page, file, count) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight).catch(() => 0);
  const vh = page.viewportSize().height;
  const saved = [];
  for (let i = 0; i < count && i * vh < height; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), i * vh);
    await sleep(250);
    const path = `${file}-${i + 1}.jpg`;
    await page.screenshot({ path, type: "jpeg", quality: 72 });
    saved.push(path);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(150);
  return saved;
}

/** Inline and constructed stylesheets the network capture can't see (CSS-in-JS inserts rules directly). */
async function pageCss(page) {
  return page.evaluate(() => {
    const out = [];
    for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
      try {
        const text = Array.from(sheet.cssRules).map((rule) => rule.cssText).join("\n");
        if (text) out.push({ href: sheet.href, text: text.slice(0, 3_000_000) });
      } catch { /* cross-origin: captured from the network instead */ }
    }
    return out;
  }).catch(() => []);
}

/** How the top buttons, links and fields change on :hover and :focus-visible (forced with the DevTools protocol). */
async function states(page, sample) {
  let cdp;
  try {
    cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
  } catch {
    return {};
  }
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
  const seen = new Set();
  const targets = [];
  for (const button of sample.components.buttons) {
    const key = [button.bg, button.fg, button.border?.hex, button.radius].join("|");
    if (!button.id || seen.has(key) || targets.length >= 8) continue;
    seen.add(key);
    targets.push({ id: button.id, forced: ["hover", "focus-visible"] });
  }
  for (const link of sample.components.links.slice(0, 3)) if (link.id) targets.push({ id: link.id, forced: ["hover"] });
  for (const input of sample.components.inputs.slice(0, 3)) if (input.id) targets.push({ id: input.id, forced: ["focus", "focus-visible"] });

  const read = (id) => page.evaluate((target) => {
    const el = document.querySelector(`[data-dx="${target}"]`);
    if (!el) return null;
    for (const a of el.getAnimations()) { try { a.finish(); } catch { /* infinite */ } }
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, fg: cs.color, border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`, shadow: cs.boxShadow, outline: `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}`, outlineOffset: cs.outlineOffset, decoration: cs.textDecorationLine, transform: cs.transform, opacity: cs.opacity, bgImage: cs.backgroundImage.slice(0, 200) };
  }, id).catch(() => null);

  const result = {};
  for (const target of targets) {
    try {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-dx="${target.id}"]` });
      if (!nodeId) continue;
      const rest = await read(target.id);
      const entry = { rest };
      for (const state of target.forced) {
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [state] });
        await sleep(30);
        entry[state] = await read(target.id);
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
      }
      result[target.id] = entry;
    } catch { /* the element went away */ }
  }
  await cdp.detach().catch(() => {});
  return result;
}

/** The site's own icons, enlarged on one sheet: a picture to match, not files to copy. */
async function iconSheet(page, file) {
  const count = await page.evaluate(() => {
    const picked = [];
    const seen = new Set();
    for (const svg of document.querySelectorAll("svg[data-dx^='i']")) {
      const key = svg.innerHTML.slice(0, 400);
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(svg);
      if (picked.length >= 32) break;
    }
    if (!picked.length) return 0;
    const panel = document.createElement("div");
    panel.id = "dx-icon-sheet";
    const bg = getComputedStyle(document.body).backgroundColor;
    panel.style.cssText = `position:fixed;left:0;top:0;z-index:2147483647;display:grid;grid-template-columns:repeat(8,72px);gap:8px;padding:16px;background:${bg === "rgba(0, 0, 0, 0)" ? "#fff" : bg}`;
    for (const svg of picked) {
      const cell = document.createElement("div");
      cell.style.cssText = "display:grid;place-items:center;width:72px;height:72px;";
      const clone = svg.cloneNode(true);
      clone.removeAttribute("data-dx");
      clone.setAttribute("width", "48");
      clone.setAttribute("height", "48");
      clone.style.cssText = `width:48px;height:48px;color:${getComputedStyle(svg).color};`;
      cell.appendChild(clone);
      panel.appendChild(cell);
    }
    document.body.appendChild(panel);
    return picked.length;
  }).catch(() => 0);
  if (!count) return null;
  await sleep(150);
  await page.locator("#dx-icon-sheet").screenshot({ path: file }).catch(() => {});
  await page.evaluate(() => document.getElementById("dx-icon-sheet")?.remove()).catch(() => {});
  return file;
}

/**
 * Same-site pages worth measuring: the navigation's first, one per section, skipping sign-in and files.
 * `here` is where the start page ended up after redirects (sites often add a locale, like /en-ca).
 */
async function discover(page, here, robots) {
  const found = await page.evaluate(() => Array.from(document.querySelectorAll("a[href]")).map((a) => ({
    href: a.href,
    where: a.closest("header,nav,[role=navigation]") ? 3 : a.closest("footer") ? 1 : 2,
  }))).catch(() => []);
  const host = (h) => h.replace(/^www\./, "");
  const locale = /^\/[a-z]{2}(?:[-_][a-z]{2,4})?(?=\/|$)/i;
  const trim = (path) => path.replace(/\/+$/, "") || "/";
  const herePath = trim(here.pathname);
  const hereLocale = locale.exec(herePath)?.[0] ?? null;
  const skip = /\.(pdf|zip|png|jpe?g|gif|svg|webp|avif|mp4|mov|webm|xml|json|txt|ics|dmg|exe|pkg|csv)$/i;
  const auth = /^\/(login|log-in|signin|sign-in|signup|sign-up|register|account|dashboard|app|cart|checkout|logout|auth|admin|wp-admin|cdn-cgi|search|oauth|sso|legal|privacy|terms|cookies?)(\/|$)/i;
  const pages = new Map();
  for (const link of found) {
    let url;
    try { url = new URL(link.href); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || host(url.hostname) !== host(here.hostname)) continue;
    const path = trim(url.pathname);
    const pathLocale = locale.exec(path)?.[0] ?? null;
    // Stay in the start page's language: other locales are the same templates, translated.
    if ((pathLocale ?? "") !== (hereLocale ?? "") && (pathLocale || hereLocale)) continue;
    const inner = trim(pathLocale ? path.slice(pathLocale.length) : path);
    if (path === herePath || inner === "/" || skip.test(path) || auth.test(inner) || !robots.allowed(path)) continue;
    const key = `${url.origin}${path}`;
    const existing = pages.get(key);
    pages.set(key, { url: key, inner, score: Math.max(existing?.score ?? 0, link.where) + (existing ? 0.5 : 0) });
  }
  const ranked = [...pages.values()].sort((a, b) => b.score - a.score || a.inner.split("/").length - b.inner.split("/").length || a.inner.length - b.inner.length);
  // One page per section (first path segment after the locale) first: different templates. Then the rest.
  const sections = new Set();
  const first = [], rest = [];
  for (const candidate of ranked) {
    const section = candidate.inner.split("/")[1] ?? "";
    if (sections.has(section)) rest.push(candidate);
    else { sections.add(section); first.push(candidate); }
  }
  return [...first, ...rest];
}

/** The paid (or unknown) families worth matching: the most used, with the weights they're used in. */
function paidFamilies(sample) {
  const totals = {}, weights = {}, stacks = {};
  for (const t of sample.texts) {
    totals[t.family] = (totals[t.family] || 0) + t.chars;
    weights[t.family] ||= {};
    weights[t.family][t.weight] = (weights[t.family][t.weight] || 0) + t.chars;
    stacks[t.family] ||= t.stack;
  }
  const all = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .filter(([family, chars]) => chars / all >= (genericOf(stacks[family]) === "mono" ? 0.003 : 0.02) && !googleFamily(family) && !isSystemFont(family))
    .slice(0, 3)
    .map(([family]) => ({ family, generic: genericOf(stacks[family]), stack: stacks[family], weights: Object.entries(weights[family]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => w) }));
}

const slugOf = (url) => {
  const path = new URL(url).pathname.replace(/\/+$/, "");
  return (path ? path.slice(1).replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 40) : "home") || "home";
};

function blocked(title, status) {
  return status === 403 || status === 429 || /just a moment|attention required|access denied|are you a robot|captcha|verify you are human/i.test(title || "");
}

// ——— The whole visit ———

export async function crawl(startUrl, options) {
  const { out, pages = 8, phone = 3, dark = true, delay = 1200, headed = false, include = [], matchFonts = true, log = console.error } = options;
  const start = new URL(startUrl);
  const screensDir = join(out, "screens");
  const rawDir = join(out, "raw");
  mkdirSync(screensDir, { recursive: true });
  mkdirSync(rawDir, { recursive: true });

  const robots = await robotsFor(start.origin);
  const notes = [];
  if (robots.found && !robots.allowed(start.pathname)) notes.push(`robots.txt disallows ${start.pathname} for crawlers; measured it anyway because you asked for it, and skipped every other disallowed page.`);

  const { chromium } = await loadPlaywright();
  const browser = await launch(chromium, { headed });
  const css = emptyCss();
  const cssSeen = new Set();
  const pending = [];
  const samples = [];
  const visited = [];
  const screens = [];
  let iconsFile = null;

  // A normal Chrome user agent: some sites serve a broken page to "HeadlessChrome".
  const probe = await browser.newPage();
  const ua = (await probe.evaluate(() => navigator.userAgent)).replace("HeadlessChrome", "Chrome");
  await probe.close();

  let discovered = [];
  let landed = start;
  let fontsToMatch = [];
  let originals = [];
  let fontMatch = null;

  async function visit(context, url, { label, shots, scheme, collectStates, icons, findPages }) {
    const page = await context.newPage();
    page.on("response", (response) => {
      if (response.request().resourceType() !== "stylesheet") return;
      const href = response.url();
      if (cssSeen.has(href)) return;
      cssSeen.add(href);
      pending.push(response.text().then((text) => scanCss(text, href, css)).catch(() => {}));
    });
    const record = { url, label, scheme, ok: false };
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      record.status = response?.status() ?? null;
      await prepare(page);
      record.title = await page.title();
      if (blocked(record.title, record.status)) {
        record.note = "blocked by a bot check";
        notes.push(`${url} (${label}) showed a bot check (“${record.title}”, HTTP ${record.status}). Try --headed, or measure it in your own browser with collect.js.`);
        return null;
      }
      for (const sheet of await pageCss(page)) {
        const key = sheet.href ?? `inline:${sheet.text.length}:${sheet.text.slice(0, 200)}`;
        if (cssSeen.has(key)) continue;
        cssSeen.add(key);
        scanCss(sheet.text, sheet.href ?? url, css);
      }
      if (findPages) {
        landed = new URL(page.url());
        discovered = await discover(page, landed, robots);
      }
      const sample = await page.evaluate(`(${COLLECT})(${JSON.stringify({ mark: true })})`);
      sample.label = label;
      // The page you pointed at is the reference: the analysis counts it double.
      if (findPages) sample.start = true;
      // Paid fonts: measure the real thing here, where it's loaded, to find a free stand-in later.
      if (findPages && matchFonts) {
        fontsToMatch = paidFamilies(sample);
        if (fontsToMatch.length) originals = await measureOriginals(page, fontsToMatch);
      }
      if (collectStates) sample.states = await states(page, sample);
      if (icons && !iconsFile) iconsFile = await iconSheet(page, join(screensDir, "icons.png"));
      const shotsTaken = await shoot(page, join(screensDir, `${label}-${slugOf(url)}`), shots);
      screens.push(...shotsTaken);
      writeFileSync(join(rawDir, `${label}-${slugOf(url)}.json`), JSON.stringify(sample));
      record.ok = true;
      record.elements = sample.elements;
      samples.push(sample);
      return sample;
    } catch (error) {
      record.note = String(error.message).split("\n")[0];
      notes.push(`${url} (${label}) failed: ${record.note}`);
      return null;
    } finally {
      visited.push(record);
      // Read every captured stylesheet before the page (and its network buffers) goes away.
      await Promise.allSettled(pending.splice(0));
      await page.close().catch(() => {});
    }
  }

  try {
    // Desktop: the start page, then the pages its navigation leads to.
    const desktop = await browser.newContext({ ...DESKTOP, userAgent: ua, colorScheme: "light", locale: "en-US" });
    log(`Measuring ${start.href} at 1440px…`);
    const home = await visit(desktop, start.href, { label: "desktop", shots: 4, scheme: "light", collectStates: true, icons: true, findPages: true });
    if (!home) throw new Error(`Couldn't measure ${start.href}. ${notes.at(-1) ?? ""}`);
    if (landed.href !== start.href) log(`(${start.href} redirected to ${landed.href})`);
    if (originals.length) {
      log(`Matching ${fontsToMatch.map((f) => f.family).join(", ")} against free fonts…`);
      const generics = Object.fromEntries(fontsToMatch.map((f) => [f.family, f.generic]));
      const extra = fontsToMatch.map((f) => fontPlan(f.family, f.stack, null).standIn).filter(Boolean);
      const { results, offline } = await measureCandidates(desktop, [...new Set(fontsToMatch.map((f) => f.generic))], ua, extra);
      fontMatch = offline ? { offline: true, families: fontsToMatch } : { offline: false, families: fontsToMatch, ranked: rankMatches(originals, results, generics), sheets: [] };
      if (offline) notes.push("Couldn't reach Google Fonts to match the paid fonts by measurement; the stand-ins are picked by name.");
      else for (const font of fontsToMatch) {
        const original = originals.find((o) => o.family === font.family && o.image);
        const sheet = await comparisonSheet(desktop, ua, original, fontMatch.ranked[font.family]?.slice(0, 3), join(screensDir, `fonts-${font.family.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`));
        if (sheet) fontMatch.sheets.push(sheet);
      }
    }

    const extra = include.map((path) => new URL(path, landed).href).filter((href) => robots.allowed(new URL(href).pathname));
    const queue = [...new Set([...extra, ...discovered.map((c) => c.url)])].slice(0, Math.max(0, pages - 1));
    if (!queue.length && pages > 1) notes.push("No other pages of the same site were linked from the start page, so only it was measured. Add pages with --include /path,/other.");

    for (const url of queue) {
      await sleep(delay);
      log(`Measuring ${url}…`);
      await visit(desktop, url, { label: "desktop", shots: 2, scheme: "light", collectStates: true, icons: !iconsFile });
    }
    await desktop.close();

    // Phone: the start page and the first few others.
    if (phone > 0) {
      const mobile = await browser.newContext({ ...PHONE, colorScheme: "light", locale: "en-US" });
      for (const url of [landed.href, ...queue].slice(0, phone)) {
        await sleep(delay);
        log(`Measuring ${url} at 390px…`);
        await visit(mobile, url, { label: "phone", shots: 2, scheme: "light" });
      }
      await mobile.close();
    }

    // Dark mode: only kept when the site really changes.
    if (dark) {
      const night = await browser.newContext({ ...DESKTOP, userAgent: ua, colorScheme: "dark", locale: "en-US" });
      await sleep(delay);
      log("Checking dark mode…");
      const sample = await visit(night, landed.href, { label: "dark", shots: 2, scheme: "dark" });
      if (sample && distance(sample.root.bg, home.root.bg) < 0.1) {
        samples.splice(samples.indexOf(sample), 1);
        notes.push("The site looks the same with dark mode on, so there's no dark theme to extract (it may switch with a toggle instead; see css.darkSelectors).");
      }
      await night.close();
    }
  } finally {
    await Promise.allSettled(pending);
    await browser.close().catch(() => {});
  }

  return { samples, css, visited, screens, iconsFile, notes, fontMatch, robotsFound: robots.found };
}
