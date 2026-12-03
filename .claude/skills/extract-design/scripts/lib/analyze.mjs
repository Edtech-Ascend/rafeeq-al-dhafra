// Turns raw page samples into a design system: a ranked palette with colour roles, the type scale
// (with phone sizes), spacing, radii, shadows, motion, breakpoints, component recipes with their hover
// and focus states, and the icon style. Every value keeps its evidence (how much of the site uses it),
// so the roles can be checked against the screenshots and changed in roles.json.
import { contrast, cssToHex, describe, distance, hueFamily, isNeutral, oklch, over, paletteName, parseHex } from "./color.mjs";
import { fontSource } from "./css.mjs";

const round = (n, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
const sum = (list, pick = (x) => x) => list.reduce((total, item) => total + pick(item), 0);
const mode = (list) => {
  const counts = new Map();
  for (const item of list) if (item !== null && item !== undefined) counts.set(item, (counts.get(item) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};
const median = (list) => {
  const sorted = list.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};
const merge = (lists) => {
  const out = {};
  for (const list of lists) for (const { value, count } of list) out[value] = (out[value] || 0) + count;
  return out;
};
const ranked = (map) => Object.entries(map).sort((a, b) => b[1] - a[1]);
const opaque = (hex) => hex && hex.length === 7;
/** A copy of an object without some keys. */
const without = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));
/** How much a page counts: the page you pointed at double (it's the reference), phone pages a little (they repeat desktop). */
const weightOf = (sample) => (sample.label === "phone" ? 0.3 : sample.start ? 2 : 1);
const weighted = (samples, pick) => {
  const out = {};
  for (const sample of samples) for (const { value, count } of pick(sample)) out[value] = (out[value] || 0) + count * weightOf(sample);
  return out;
};

// ——— Colour ———

const ROLE_WEIGHT = { bg: 0.4, text: 0.35, border: 0.1, gradient: 0.05, icon: 0.05, outline: 0.03, shadow: 0.02 };

function palette(samples) {
  const pageBgs = new Set(samples.map((s) => s.root?.bg).filter(Boolean));
  // Each role's weights are in different units (area, characters, length), so each is normalised first.
  const totals = {};
  const byHex = new Map();
  for (const sample of samples) {
    const factor = weightOf(sample);
    for (const c of sample.colors) totals[c.role] = (totals[c.role] || 0) + c.w * factor;
  }
  for (const sample of samples) {
    const factor = weightOf(sample);
    for (const c of sample.colors) {
      const entry = byHex.get(c.hex) || { hex: c.hex, wide: c.wide, share: 0, roles: {}, pages: new Set() };
      const part = ((c.w * factor) / (totals[c.role] || 1)) * (ROLE_WEIGHT[c.role] ?? 0.02);
      entry.share += part;
      entry.roles[c.role] = (entry.roles[c.role] || 0) + part;
      entry.pages.add(sample.url);
      if (c.wide) entry.wide = c.wide;
      byHex.set(c.hex, entry);
    }
  }
  // Merge colours too close to tell apart into the most used one.
  const merged = [];
  for (const entry of [...byHex.values()].sort((a, b) => b.share - a.share)) {
    const home = merged.find((m) => distance(m.hex, entry.hex) < (pageBgs.has(m.hex) || pageBgs.has(entry.hex) ? 0.006 : 0.02));
    if (home) {
      home.share += entry.share;
      for (const [role, part] of Object.entries(entry.roles)) home.roles[role] = (home.roles[role] || 0) + part;
      entry.pages.forEach((page) => home.pages.add(page));
      home.variants.push(entry.hex);
    } else merged.push({ ...entry, variants: [] });
  }
  const total = sum(merged, (m) => m.share) || 1;
  const names = new Set();
  return merged
    .map((m) => ({ ...m, share: m.share / total }))
    .filter((m, index) => index < 8 || m.share >= 0.0008 || (m.roles.icon ?? 0) > 0 || (m.roles.gradient ?? 0) > 0)
    .slice(0, 48)
    .map((m) => {
      let name = paletteName(m.hex);
      for (let n = 2; names.has(name); n++) name = `${paletteName(m.hex)}-${n}`;
      names.add(name);
      const roleTotal = sum(Object.values(m.roles)) || 1;
      return {
        hex: m.hex,
        name,
        oklch: describe(m.hex),
        share: round(m.share, 4),
        usage: Object.fromEntries(Object.entries(m.roles).sort((a, b) => b[1] - a[1]).map(([role, part]) => [role, round(part / roleTotal, 2)])),
        pages: m.pages.size,
        ...(m.wide ? { wide: m.wide } : {}),
        ...(m.variants.length ? { merged: m.variants.slice(0, 6) } : {}),
      };
    });
}

/** Background area by colour, each page's share of its own painted area (so one page can't dominate). */
function areaShares(samples, filter = () => true) {
  const weights = {};
  for (const sample of samples) {
    const own = sample.colors.filter((c) => c.role === "bg" && filter(c.hex));
    const total = sum(own, (c) => c.w) || 1;
    for (const c of own) weights[c.hex] = (weights[c.hex] || 0) + (c.w / total) * weightOf(sample);
  }
  return ranked(weights).map(([hex, w]) => ({ hex, w }));
}

/** The heaviest colour of a role, from the merged palette's raw sample weights. */
function heaviest(samples, role, filter = () => true) {
  const weights = {};
  for (const sample of samples) for (const c of sample.colors) if (c.role === role && filter(c.hex)) weights[c.hex] = (weights[c.hex] || 0) + c.w * weightOf(sample);
  return ranked(weights).map(([hex, w]) => ({ hex, w }));
}

const chroma = (hex) => oklch(parseHex(hex.slice(0, 7))).C;
/** Saturated enough to be a brand or accent colour, not a tinted grey like slate. */
const saturated = (hex) => chroma(hex) >= 0.08;
const greyish = (hex) => chroma(hex) < 0.06;

// The site's own colour tokens often say what a colour is for (Stripe's --hds-color-button-primary-bg,
// Linear's --color-accent). Their names are the best evidence there is, so they're read first.
const TOKEN_ROLES = [
  ["primary", /(button-?primary-?(bg|background|fill)|primary-?button-?(bg|background)|action-?(bg|background)-?solid|cta-?(bg|background)|(^|-)(primary|brand)(-color)?(-(default|base|solid|main))?$)/i],
  ["accent", /(^|-)accent(-color)?(-(default|base|solid|main))?$/i],
  ["background", /(^|-)(bg|background|canvas|page-bg)(-(default|base|primary|page|level-0|min|body))?$/i],
  ["surface", /(^|-)(surface|bg-level-1|bg-secondary|bg-subtle|card-bg|bg-quiet)(-(default|base))?$/i],
  ["text", /(^|-)(text|fg|foreground|ink)(-(default|base|primary|body))?$/i],
  ["border", /(^|-)(border|line|divider)(-(default|base|primary))?$/i],
  ["link", /(^|-)link(-color)?(-(default|base))?$/i],
];

function siteTokens(desktop, css, palette) {
  const start = desktop.find((s) => s.start) ?? desktop[0];
  const tokens = Object.entries(start?.vars ?? {}).filter(([name, v]) => v.hex && !FRAMEWORK_VARS.test(name)).map(([name, v]) => ({ name, hex: v.hex, value: v.value, uses: css.varUses[name] ?? 0 }));
  // The site's own system is its most common variable prefix (Vercel's --ds-, Stripe's --hds-).
  const prefixes = {};
  for (const t of tokens) { const prefix = t.name.match(/^--[a-z0-9]+-/i)?.[0]; if (prefix) prefixes[prefix] = (prefixes[prefix] || 0) + 1; }
  const system = ranked(prefixes)[0]?.[0] ?? null;
  // A hint only counts for a colour the pages really show.
  const shown = palette.flatMap((c) => [c.hex, ...(c.merged ?? [])]);
  const isShown = (hex) => shown.some((h) => h === hex || (h.length === 7 && hex.length === 7 && distance(h, hex) < 0.02));
  const hints = {};
  for (const [role, pattern] of TOKEN_ROLES) {
    const matches = tokens.filter((t) => pattern.test(t.name) && isShown(t.hex))
      .sort((a, b) => Number(b.name.startsWith(system ?? "\0")) - Number(a.name.startsWith(system ?? "\0")) || b.uses - a.uses || a.name.length - b.name.length);
    if (matches[0]) hints[role] = { hex: matches[0].hex, name: matches[0].name };
  }
  const named = tokens.filter((t) => (system && t.name.startsWith(system)) || /(primary|brand|accent|action|button|bg|background|surface|text|fg|foreground|border|link|focus|success|error|danger|warning)/i.test(t.name))
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
  return { hints, named: named.slice(0, 60), total: tokens.length, system };
}

/** Text colour by what the text is (heading, body, link, button, label), from collect.js's textColors. */
function textBy(samples, kind, background) {
  const weights = {};
  for (const sample of samples) for (const { value, count } of sample.textColors ?? []) {
    const [k, hex] = value.split("|");
    if (k === kind && contrast(hex, background) >= 3) weights[hex] = (weights[hex] || 0) + count * weightOf(sample);
  }
  return ranked(weights).map(([hex, w]) => ({ hex, w }));
}

function colorRoles(samples, colors, buttons, links, statesById, hints = {}) {
  const roles = {};
  const evidence = {};
  // The page's own background (body or html, else what shows behind the content), voted across pages.
  const votes = {};
  for (const sample of samples) if (sample.root?.bg) votes[sample.root.bg] = (votes[sample.root.bg] || 0) + weightOf(sample);
  const bgs = areaShares(samples, opaque);
  const background = ranked(votes)[0]?.[0] ?? bgs[0]?.hex ?? "#ffffff";
  roles.background = background;
  evidence.background = "the page background on most pages";
  const dark = oklch(parseHex(background)).L < 0.5;
  /** A translucent colour as it looks on the page. */
  const flat = (hex) => (hex.length === 9 ? over(hex, background) : hex);
  const L = (hex) => oklch(parseHex(flat(hex))).L;

  // Text: body copy, headings and secondary copy, each from the text it's actually used on.
  const texts = heaviest(samples, "text").filter((t) => contrast(t.hex, background) >= 2.6);
  const textTotal = sum(texts, (t) => t.w) || 1;
  const body = textBy(samples, "body", background)[0];
  const text = body ?? texts.find((t) => contrast(t.hex, background) >= 4.5) ?? texts[0];
  if (text) { roles.text = text.hex; evidence.text = body ? "body copy (paragraphs and lists)" : `${Math.round((text.w / textTotal) * 100)}% of all text`; }
  const heading = textBy(samples, "heading", background)[0];
  if (heading && roles.text && distance(heading.hex, roles.text) > 0.03) { roles.heading = heading.hex; evidence.heading = "headings (h1–h6)"; }
  const taken = new Set([roles.text, roles.heading]);
  const quieter = (hex) => contrast(hex, background) < contrast(roles.text ?? hex, background) - 0.3;
  const muted = texts.find((t) => !taken.has(t.hex) && t.w / textTotal >= 0.015 && greyish(t.hex) && contrast(t.hex, background) >= 3 && quieter(t.hex));
  if (muted) { roles["text-muted"] = muted.hex; evidence["text-muted"] = `${Math.round((muted.w / textTotal) * 100)}% of text: secondary copy`; taken.add(muted.hex); }
  const subtle = texts.find((t) => !taken.has(t.hex) && t.w / textTotal >= 0.01 && greyish(t.hex) && muted && distance(t.hex, muted.hex) > 0.04 && contrast(t.hex, background) < contrast(muted.hex, background));
  if (subtle) { roles["text-subtle"] = subtle.hex; evidence["text-subtle"] = `${Math.round((subtle.w / textTotal) * 100)}% of text: the quietest copy`; }

  // Borders: greyish, and visibly different from the background they sit on.
  const borders = heaviest(samples, "border").filter((b) => !taken.has(b.hex) && greyish(b.hex) && distance(flat(b.hex), background) >= 0.02);
  if (borders[0]) { roles.border = borders[0].hex; evidence.border = "the most used border colour (by length)"; }
  const strong = borders.find((b) => b.hex !== borders[0]?.hex && Math.abs(L(b.hex) - L(borders[0].hex)) >= 0.06 && contrast(flat(b.hex), background) > contrast(flat(borders[0].hex), background) && contrast(flat(b.hex), background) < 4.5);
  if (strong) { roles["border-strong"] = strong.hex; evidence["border-strong"] = "a stronger border, used less often"; }

  const surface = bgs.find((b) => b.hex !== background && distance(b.hex, background) >= 0.005 && distance(b.hex, background) < 0.25 && (oklch(parseHex(b.hex)).L < 0.5) === dark);
  if (surface) { roles.surface = surface.hex; evidence.surface = "panels and sections a step off the background"; }
  const inverse = bgs.find((b) => Math.abs(oklch(parseHex(b.hex)).L - oklch(parseHex(background)).L) >= 0.45 && b.w > (bgs[0]?.w ?? 0) * 0.01);
  if (inverse) {
    roles["surface-inverse"] = inverse.hex;
    evidence["surface-inverse"] = "the contrasting band (dark sections on a light site, or the reverse)";
    const on = {};
    for (const sample of samples) for (const { value, count } of sample.pairs) {
      const [fg, bg] = value.split("|");
      if (bg === inverse.hex) on[fg] = (on[fg] || 0) + count;
    }
    const best = ranked(on).find(([fg]) => contrast(fg, inverse.hex) >= 4.5);
    if (best) { roles["text-inverse"] = best[0]; evidence["text-inverse"] = "text on the contrasting band"; }
  }

  // The brand colour: the saturated fill of the start page's most prominent buttons (big, above the fold),
  // then what the other pages' buttons use (each page counts once, so one page repeating a button can't
  // outvote the rest), then links, then plain use.
  const accents = colors.filter((c) => c.hex.length === 7 && saturated(c.hex));
  const fillButtons = buttons.filter((b) => b.bg && b.bg.length === 7 && contrast(b.bg, b.parentBg ?? background) >= 1.4);
  const near = (a, b) => a && b && a.length >= 7 && distance(a.slice(0, 7), b) < 0.04;
  const prominence = (b) => (b.h / 40) ** 2 * (b.y < 900 ? 3 : 1);
  const pages = samples.filter((s) => s.label === "desktop");
  const start = pages.find((s) => s.start);
  const pageShare = (sample, hex) => {
    const list = sample.components.buttons.filter((b) => b.bg && b.bg.length === 7);
    const total = sum(list, prominence) || 1;
    return sum(list.filter((b) => near(b.bg, hex)), prominence) / total;
  };
  const linkTotal = sum(links, (l) => l.n ?? 1) || 1;
  const maxShare = Math.max(...accents.map((c) => c.share), 0.0001);
  const scored = accents.map((c) => {
    const onStart = start ? pageShare(start, c.hex) : 0;
    const acrossPages = pages.length ? sum(pages, (s) => pageShare(s, c.hex)) / pages.length : 0;
    const inLinks = sum(links.filter((l) => near(l.fg, c.hex)), (l) => l.n ?? 1) / linkTotal;
    const named = hints.primary && distance(hints.primary.hex.slice(0, 7), c.hex) < 0.02;
    return { hex: c.hex, onStart: round(onStart, 2), acrossPages: round(acrossPages, 2), inLinks: round(inLinks, 2), ...(named ? { token: hints.primary.name } : {}), score: round(0.45 * onStart + 0.3 * acrossPages + 0.15 * inLinks + 0.1 * (c.share / maxShare) + (named ? 0.35 : 0), 3) };
  }).sort((a, b) => b.score - a.score);
  const candidates = scored.slice(0, 4);
  const brand = scored.find((s) => s.onStart + s.acrossPages + s.inLinks > 0)?.hex ?? scored[0]?.hex;
  // Sites that lead with a black or white button (Linear, Vercel, Apple) keep colour for accents: when
  // the start page's prominent buttons are mostly one neutral fill, that's the primary.
  const startFills = {};
  for (const b of start?.components.buttons ?? []) {
    if (!b.bg || b.bg.length !== 7 || contrast(b.bg, b.parentBg ?? background) < 1.4) continue;
    const home = Object.keys(startFills).find((hex) => distance(hex, b.bg) < 0.04) ?? b.bg;
    startFills[home] = (startFills[home] || 0) + prominence(b);
  }
  const [startTop, startWeight = 0] = ranked(startFills)[0] ?? [];
  const neutralLead = startTop && !saturated(startTop) && startWeight / (sum(Object.values(startFills)) || 1) >= 0.5 && !(scored[0]?.onStart >= 0.25);
  const primary = neutralLead ? startTop : brand ?? fillButtons.slice().sort((a, b) => b.count - a.count)[0]?.bg;
  if (primary) {
    roles.primary = primary;
    evidence.primary = neutralLead ? "the start page's main buttons: the site leads with a neutral button and keeps colour for accents"
      : !brand ? "the fill of the most common button (the site has no saturated colour)"
      : scored[0]?.token && scored[0].hex === primary ? `the main buttons, and the site's own ${scored[0].token} token`
      : scored[0]?.onStart > 0.3 ? "the main buttons on the page you gave"
      : "the saturated colour on buttons and links";
    const onPrimary = fillButtons.filter((b) => distance(b.bg, primary) < 0.03).map((b) => b.fg).filter(Boolean);
    const fg = mode(onPrimary) ?? (contrast("#ffffff", primary) >= contrast("#000000", primary) ? "#ffffff" : "#000000");
    roles["primary-foreground"] = fg;
    evidence["primary-foreground"] = onPrimary.length ? "text on primary buttons" : "the readable choice on primary";
    const hover = fillButtons.find((b) => distance(b.bg, primary) < 0.03 && b.states?.hover?.bg && b.states.hover.bg !== b.bg);
    if (hover) { roles["primary-hover"] = hover.states.hover.bg; evidence["primary-hover"] = "primary buttons on :hover"; }
  }
  const link = links.find((l) => l.where === "in-text" && l.fg && l.fg !== roles.text) ?? links.find((l) => l.fg && l.fg !== roles.text && saturated(l.fg));
  if (link) { roles.link = link.fg; evidence.link = "links in running text"; }
  const BROWSER_RINGS = new Set(["#005fcc", "#0060df", "#1a73e8", "#101010", "#4d90fe"]);
  const ringColors = [];
  for (const s of Object.values(statesById)) {
    for (const state of [s["focus-visible"], s.focus]) {
      if (!state) continue;
      if (state.outline && !/\bnone\b|\bauto\b|^0px/.test(state.outline)) ringColors.push(cssToHex(state.outline.replace(/^[\d.]+px \w+ /, "")));
      const rest = s.rest?.shadow;
      if (state.shadow && state.shadow !== "none" && state.shadow !== rest) {
        const layers = (state.shadow.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi) ?? []).map(cssToHex).filter(Boolean);
        ringColors.push(layers.sort((a, b) => contrast(flat(b), background) - contrast(flat(a), background))[0]);
      }
    }
  }
  const ring = mode(ringColors.filter((hex) => hex && !BROWSER_RINGS.has(hex.slice(0, 7))));
  if (ring) { roles.focus = ring; evidence.focus = "the :focus-visible ring"; }

  // A saturated accent the site names itself (--color-accent) beats any guess from usage.
  if (hints.accent && saturated(hints.accent.hex) && distance(hints.accent.hex.slice(0, 7), roles.primary ?? "#000000") >= 0.06) {
    roles.accent = hints.accent.hex.slice(0, 7);
    evidence.accent = `the site's own ${hints.accent.name} token`;
  }
  // Chart colours, in order: the primary (if it's a colour), the site's accent, then its other saturated
  // colours, most used first, each clearly apart from those before it so series can be told apart.
  const chart = [];
  const pick = (hex, why) => { if (hex && !chart.some((c) => distance(c.hex, hex) < 0.12)) chart.push({ hex, evidence: why }); };
  if (roles.primary && saturated(roles.primary)) pick(roles.primary, "the primary");
  if (roles.accent) pick(roles.accent, "the site's accent");
  if (roles.focus && roles.focus.length >= 7 && saturated(roles.focus.slice(0, 7))) pick(roles.focus.slice(0, 7), "the focus ring");
  for (const c of accents) {
    if (chart.length >= 6) break;
    if (c.share < 0.002 && !(c.usage.gradient > 0.3)) continue;
    pick(c.hex, `${hueFamily(c.hex)}, ${round(c.share * 100, 1)}% of colour use${c.usage.gradient > 0.3 ? ", mostly in gradients" : ""}`);
  }
  return { roles, evidence, candidates, chart };
}

// ——— Type ———

const MONO = /mono|code|consol|menlo|courier|jetbrains|fira code|sf mono|ibm plex mono|roboto mono|source code/i;
const SYSTEM = /^(-apple-system|blinkmacsystemfont|system-ui|ui-sans-serif|ui-serif|ui-monospace|segoe ui|roboto|helvetica neue|helvetica|arial|sans-serif|serif|monospace|georgia|times new roman|times)$/i;

function typography(desktop, phone, css) {
  // Each style's characters, counted by how much its page counts (the start page double), then pooled
  // across pages: the same style on six pages is one style, so the weight a size really uses wins.
  const pooled = new Map();
  for (const sample of desktop) for (const t of sample.texts) {
    const key = [t.family, Math.round(t.size * 2) / 2, t.weight, t.lh, t.ls, t.transform, t.style].join("|");
    const entry = pooled.get(key) || { ...t, chars: 0, n: 0, tags: {}, samples: [] };
    entry.chars += t.chars * weightOf(sample);
    entry.n += t.n;
    for (const [tag, chars] of Object.entries(t.tags)) entry.tags[tag] = (entry.tags[tag] || 0) + chars * weightOf(sample);
    for (const sampleText of t.samples) if (entry.samples.length < 3 && !entry.samples.includes(sampleText)) entry.samples.push(sampleText);
    pooled.set(key, entry);
  }
  const styles = [...pooled.values()];
  const total = sum(styles, (t) => t.chars) || 1;
  const families = {};
  for (const t of styles) families[t.family] = (families[t.family] || 0) + t.chars;
  const headingTags = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "h"]);
  const bodyTags = new Set(["p", "li", "dd", "td", "blockquote", "figcaption", "small", "label"]);

  const byFamilyUse = (filter) => {
    const counts = {};
    for (const t of styles) for (const [tag, chars] of Object.entries(t.tags)) if (filter(tag)) counts[t.family] = (counts[t.family] || 0) + chars;
    return ranked(counts)[0]?.[0] ?? null;
  };
  const body = byFamilyUse((tag) => bodyTags.has(tag)) ?? ranked(families)[0]?.[0];
  const heading = byFamilyUse((tag) => headingTags.has(tag)) ?? body;
  const mono = ranked(families).find(([family]) => MONO.test(family))?.[0] ?? null;

  const faces = css.fontFaces;
  const loaded = new Set(desktop.flatMap((s) => s.fonts).filter((f) => f.status === "loaded").map((f) => f.family.toLowerCase()));
  const describeFamily = (family, use) => {
    const own = faces.filter((f) => f.family.toLowerCase() === family.toLowerCase());
    const hosts = [...new Set(own.flatMap((f) => f.hosts))];
    const stack = styles.find((t) => t.family === family)?.stack ?? family;
    const weights = [...new Set(styles.filter((t) => t.family === family).map((t) => t.weight))].sort((a, b) => +a - +b);
    const source = SYSTEM.test(family) ? { source: "System font", free: true } : own.length ? fontSource(hosts) : { source: loaded.has(family.toLowerCase()) ? "Loaded (source not found in CSS)" : "Not loaded: falls back to the next font in the stack", free: null };
    return { family, use, share: round((families[family] ?? 0) / total, 3), stack, weights, files: own.slice(0, 4).map((f) => ({ weight: f.weight, style: f.style, file: f.files[0] ?? null })), ...source };
  };
  const list = [];
  for (const [family, use] of [[body, "body"], [heading, "headings"], [mono, "code"]]) {
    if (!family || list.some((f) => f.family === family)) { if (family) list.find((f) => f.family === family).use += ` and ${use}`; continue; }
    list.push(describeFamily(family, use));
  }
  for (const [family, chars] of ranked(families)) {
    if (list.length >= 6 || list.some((f) => f.family === family) || chars / total < 0.01) continue;
    list.push(describeFamily(family, "other"));
  }

  // Sizes: each size's characters and the tags it's used on.
  const sizes = new Map();
  for (const t of styles) {
    const size = Math.round(t.size * 2) / 2;
    const entry = sizes.get(size) || { size, chars: 0, tags: {}, styles: [] };
    entry.chars += t.chars;
    for (const [tag, chars] of Object.entries(t.tags)) entry.tags[tag] = (entry.tags[tag] || 0) + chars;
    entry.styles.push(t);
    sizes.set(size, entry);
  }
  const dominant = (entry) => entry.styles.slice().sort((a, b) => b.chars - a.chars)[0];
  const share = (entry) => entry.chars / total;
  const tagShare = (entry, set) => sum(Object.entries(entry.tags).filter(([tag]) => set.has(tag)), ([, chars]) => chars) / (entry.chars || 1);
  const all = [...sizes.values()].sort((a, b) => b.size - a.size);
  const bodyEntry = all.slice().sort((a, b) => (b.chars * (0.5 + tagShare(b, bodyTags))) - (a.chars * (0.5 + tagShare(a, bodyTags))))[0];
  const bodySize = bodyEntry?.size ?? 16;

  const roles = [];
  const BODY_ROLES = new Set(["body-lg", "body", "body-sm", "caption"]);
  const styleFor = (role, entry) => {
    const best = dominant(entry);
    if (!BODY_ROLES.has(role) || best.family === body) return best;
    const own = entry.styles.filter((t) => t.family === body);
    return own.length && sum(own, (t) => t.chars) >= entry.chars * 0.25 ? own.sort((a, b) => b.chars - a.chars)[0] : best;
  };
  const add = (role, entry) => {
    const t = styleFor(role, entry);
    roles.push({ role, size: entry.size, lh: t.lh, ls: t.ls, weight: t.weight, family: t.family, transform: t.transform, share: round(share(entry), 3), tags: Object.keys(entry.tags).slice(0, 4), sample: t.samples[0] ?? "" });
  };
  // Headings: sizes above the body that headings use (or that are big or bold), used enough to matter.
  // Sizes within 8% of each other are one step (the more used one wins); at most six steps.
  const headingish = (e) => tagShare(e, headingTags) > 0.3 || +dominant(e).weight >= 500 || e.size >= bodySize * 1.6;
  const steps = [];
  for (const e of all.filter((e) => e.size > bodySize * 1.12 && headingish(e) && (share(e) >= 0.002 || (tagShare(e, headingTags) >= 0.5 && share(e) >= 0.0008)))) {
    const last = steps.at(-1);
    if (last && last.size / e.size < 1.08) { if (share(e) > share(last)) steps[steps.length - 1] = e; }
    else steps.push(e);
  }
  const headings = steps.sort((a, b) => share(b) - share(a)).slice(0, 6).sort((a, b) => b.size - a.size);
  const headingNames = ["h1", "h2", "h3", "h4", "h5", "h6"];
  let hi = 0;
  headings.forEach((entry, index) => {
    const next = headings[index + 1];
    if (index === 0 && entry.size >= 40 && next && entry.size >= next.size * 1.15 && headings.length >= 4) add("display", entry);
    else if (hi < headingNames.length) add(headingNames[hi++], entry);
  });
  const between = all.find((e) => e.size > bodySize && e.size <= bodySize * 1.25 && !headings.includes(e) && share(e) > 0.01);
  if (between) add("body-lg", between);
  if (bodyEntry) add("body", bodyEntry);
  const smaller = all.filter((e) => e.size < bodySize && share(e) > 0.008 && !(dominant(e).transform === "uppercase" && dominant(e).ls > 0.02));
  if (smaller[0]) add("body-sm", smaller[0]);
  if (smaller[1]) add("caption", smaller[1]);
  const overline = all.find((e) => e.size <= bodySize && dominant(e).transform === "uppercase" && dominant(e).ls > 0.02 && share(e) > 0.001);
  if (overline) add("overline", overline);
  // Code: the mono style real code is set in (inside code or pre, at a text size), not a mono headline.
  const codeTags = new Set(["code", "pre"]);
  const inCode = (t) => sum(Object.entries(t.tags).filter(([tag]) => codeTags.has(tag)), ([, chars]) => chars) / (t.chars || 1);
  const codeStyle = mono ? styles.filter((t) => t.family === mono).sort((a, b) => b.chars * (0.2 + inCode(b)) * (b.size <= 20 ? 1 : 0.05) - a.chars * (0.2 + inCode(a)) * (a.size <= 20 ? 1 : 0.05))[0] : null;
  if (codeStyle) roles.push({ role: "code", size: Math.round(codeStyle.size * 2) / 2, lh: codeStyle.lh, ls: codeStyle.ls, weight: codeStyle.weight, family: mono, transform: null, share: round(codeStyle.chars / total, 3), tags: Object.keys(codeStyle.tags).slice(0, 4), sample: codeStyle.samples[0] ?? "" });

  // Phone sizes: the same text, measured at 390px.
  const desktopSize = new Map();
  for (const t of styles) for (const s of t.samples) desktopSize.set(s, t.size);
  const pairs = new Map();
  for (const t of phone.flatMap((s) => s.texts)) for (const s of t.samples) {
    const size = desktopSize.get(s);
    if (size === undefined) continue;
    const key = Math.round(size * 2) / 2;
    const list = pairs.get(key) || [];
    list.push(t.size);
    pairs.set(key, list);
  }
  for (const role of roles) {
    const phoneSize = mode(pairs.get(role.size) ?? []);
    if (phoneSize && Math.abs(phoneSize - role.size) >= 1) role.phone = phoneSize;
  }

  const weights = {};
  for (const t of styles) weights[t.weight] = (weights[t.weight] || 0) + t.chars;
  const scale = roles.filter((r) => !["code", "overline"].includes(r.role)).map((r) => r.size).sort((a, b) => a - b);
  const ratios = scale.slice(1).map((size, i) => size / scale[i]).filter((r) => r > 1.05);
  return {
    families: list,
    roles: roles.sort((a, b) => b.size - a.size),
    sizes: all.filter((e) => share(e) > 0.002).map((e) => ({ size: e.size, share: round(share(e), 3), tags: ranked(e.tags).slice(0, 3).map(([tag]) => tag) })).slice(0, 24),
    weights: ranked(weights).map(([weight, chars]) => ({ weight, share: round(chars / total, 3) })),
    ratio: ratios.length ? round(median(ratios), 3) : null,
    smoothing: mode(desktop.map((s) => s.root.smoothing)),
  };
}

// ——— Space, shape, motion, layout ———

function spacing(desktop, phone) {
  const all = weighted(desktop, (s) => [...s.spacing.padding, ...s.spacing.margin, ...s.spacing.gap]);
  const entries = ranked(all).map(([px, count]) => [+px, count]);
  const total = sum(entries, ([, c]) => c) || 1;
  const on = (px, unit) => Math.abs(px - Math.round(px / unit) * unit) < 0.26;
  // The grid is read from real spaces (4px and up): 1–3px nudges are optical fixes, not the system.
  const real = entries.filter(([px]) => px >= 4);
  const realTotal = sum(real, ([, c]) => c) || 1;
  const fits = (unit) => sum(real.filter(([px]) => on(px, unit)), ([, c]) => c) / realTotal;
  const candidates = [8, 4, 6, 5, 10].map((unit) => ({ unit, fit: round(fits(unit), 3) }));
  const base = candidates.find((c) => c.unit === 8 && c.fit >= 0.8) ?? candidates.find((c) => c.unit === 4 && c.fit >= 0.6) ?? candidates.slice().sort((a, b) => b.fit - a.fit).find((c) => c.fit >= 0.6) ?? { unit: 4, fit: candidates.find((c) => c.unit === 4).fit, loose: true };
  const scale = entries.filter(([px, count]) => count / total >= 0.008 && px >= 1).slice(0, 18).map(([px, count]) => ({ px: round(px, 1), share: round(count / total, 3), onGrid: base.unit > 1 && on(px, base.unit) })).sort((a, b) => a.px - b.px);
  const sectionPads = ranked(merge(desktop.map((s) => s.layout.sectionPads))).map(([px, count]) => ({ px: +px, count })).filter((s) => s.px >= 32).slice(0, 5);
  const phonePads = ranked(merge(phone.map((s) => s.layout.sectionPads))).map(([px, count]) => ({ px: +px, count })).filter((s) => s.px >= 16).slice(0, 4);
  const phoneAll = ranked(merge(phone.flatMap((s) => [s.spacing.padding]))).slice(0, 8).map(([px, count]) => ({ px: +px, count }));
  return { base: base.unit, fit: base.fit, loose: !!base.loose, candidates, scale, section: sectionPads, sectionPhone: phonePads, phonePadding: phoneAll };
}

function radii(desktop) {
  const all = weighted(desktop, (s) => s.radii);
  delete all["0"];
  const total = sum(Object.values(all)) || 1;
  // Radii a pixel apart (5 and 6, 8 and 9) are one step: the more used one wins.
  const values = [];
  for (const [value, count] of ranked(all)) {
    const v = { value: value === "full" ? "full" : +value, share: count / total };
    const home = v.value === "full" ? null : values.find((m) => m.value !== "full" && Math.abs(m.value - v.value) <= (m.value >= 4 ? 1 : 0.5));
    if (home) home.share += v.share;
    else values.push(v);
  }
  for (const v of values) v.share = round(v.share, 3);
  const numbers = values.filter((v) => v.value !== "full" && v.share >= 0.02).sort((a, b) => a.value - b.value);
  const names = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"];
  const threshold = (px) => (px <= 2 ? 0 : px <= 5 ? 1 : px <= 9 ? 2 : px <= 14 ? 3 : px <= 20 ? 4 : px <= 28 ? 5 : 6);
  const taken = new Set();
  const named = numbers.map((v) => {
    let i = threshold(v.value);
    while (taken.has(i) && i < names.length - 1) i++;
    taken.add(i);
    return { name: names[i], ...v };
  });
  const full = values.find((v) => v.value === "full" && v.share >= 0.02);
  if (full) named.push({ name: "full", value: 9999, share: full.share });
  return named;
}

function parseShadow(value) {
  const layers = value.split(/,(?![^(]*\))/).map((layer) => layer.trim());
  return layers.map((layer) => {
    const inset = /\binset\b/.test(layer);
    const colorMatch = layer.match(/(rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}/i);
    const lengths = layer.replace(colorMatch?.[0] ?? "", "").replace("inset", "").trim().split(/\s+/).map((n) => parseFloat(n)).filter(Number.isFinite);
    const [x = 0, y = 0, blur = 0, spread = 0] = lengths;
    return { inset, x, y, blur, spread, color: colorMatch?.[0] ?? null };
  });
}

function shadows(desktop) {
  const all = weighted(desktop, (s) => s.shadows);
  const total = sum(Object.values(all)) || 1;
  const list = ranked(all).filter(([, count]) => count / total >= 0.01).slice(0, 12).map(([value, count]) => {
    const layers = parseShadow(value);
    const ring = layers.every((l) => !l.blur && !l.x && !l.y && l.spread > 0);
    const inset = layers.every((l) => l.inset);
    return { value, share: round(count / total, 3), elevation: Math.max(...layers.map((l) => l.blur + Math.abs(l.y))), kind: ring ? "ring" : inset ? "inset" : "drop", layers: layers.length };
  });
  const drops = list.filter((s) => s.kind === "drop").sort((a, b) => a.elevation - b.elevation).slice(0, 6);
  const names = ["xs", "sm", "md", "lg", "xl", "2xl"];
  const offset = drops.length <= 3 ? 1 : 0;
  return { drop: drops.map((s, i) => ({ name: names[Math.min(i + offset, names.length - 1)], ...s })), ring: list.filter((s) => s.kind === "ring"), inset: list.filter((s) => s.kind === "inset") };
}

const ms = (value) => (value.endsWith("ms") ? parseFloat(value) : parseFloat(value) * 1000);

function motion(desktop, css) {
  const transitions = merge(desktop.map((s) => s.motion.transitions));
  const durations = {}, easings = {};
  for (const [key, count] of Object.entries(transitions)) {
    const [duration, easing] = key.split("|");
    durations[ms(duration)] = (durations[ms(duration)] || 0) + count;
    easings[easing] = (easings[easing] || 0) + count;
  }
  const topDurations = ranked(durations).slice(0, 3).map(([d]) => +d).sort((a, b) => a - b);
  const durationNames = topDurations.length === 1 ? ["base"] : topDurations.length === 2 ? ["fast", "base"] : ["fast", "base", "slow"];
  return {
    durations: topDurations.map((d, i) => ({ name: durationNames[i], ms: d, count: durations[d] })),
    easings: ranked(easings).slice(0, 3).map(([value, count], i) => ({ name: i === 0 ? "standard" : `alt-${i}`, value, count })),
    properties: ranked(merge(desktop.map((s) => s.motion.properties))).slice(0, 8).map(([value]) => value),
    keyframes: ranked(css.keyframes).slice(0, 10).map(([name]) => name),
    animations: ranked(merge(desktop.map((s) => s.motion.animations))).slice(0, 8).map(([value, count]) => ({ value, count })),
    reducedMotion: css.reducedMotion > 0,
  };
}

function layout(desktop, css) {
  const containers = [];
  for (const [w, count] of ranked(merge(desktop.map((s) => s.layout.containers))).filter(([w]) => +w >= 560)) {
    const home = containers.find((c) => Math.abs(c.px - +w) <= 8);
    if (home) home.count += count;
    else if (containers.length < 4) containers.push({ px: +w, count });
  }
  const maxWidths = ranked(merge(desktop.map((s) => s.layout.maxWidths))).filter(([w]) => /px$/.test(w)).slice(0, 6).map(([w, count]) => ({ px: parseFloat(w), count }));
  // A max-width query at 639px and a min-width at 640px are the same breakpoint: max-widths move up by
  // one pixel, then widths within 2px of a more used one join it.
  const widths = ranked(css.widths).map(([key, count]) => {
    const [kind, value] = key.split(":");
    return { kind, px: kind === "max" ? +value + 1 : +value, count };
  }).filter((w) => w.px >= 320 && w.px <= 2560);
  const byPx = {};
  for (const w of widths.sort((a, b) => b.count - a.count)) {
    const home = Object.keys(byPx).map(Number).find((px) => Math.abs(px - w.px) <= 2);
    byPx[home ?? w.px] = (byPx[home ?? w.px] || 0) + w.count;
  }
  const minCount = sum(widths.filter((w) => w.kind === "min"), (w) => w.count);
  const maxCount = sum(widths.filter((w) => w.kind === "max"), (w) => w.count);
  // The system's breakpoints are the clusters; one-offs (a width used once or twice) aren't.
  const most = ranked(byPx)[0]?.[1] ?? 0;
  const top = ranked(byPx).filter(([, count]) => count >= Math.max(3, most * 0.08)).slice(0, 5).map(([px, count]) => ({ px: +px, count })).sort((a, b) => a.px - b.px);
  const names = ["sm", "md", "lg", "xl", "2xl"];
  const sections = desktop[0]?.layout.sections ?? [];
  const bands = [];
  for (const s of sections.slice().sort((a, b) => a.y - b.y)) if (!bands.length || bands.at(-1).bg !== s.bg) bands.push({ bg: s.bg, y: s.y, h: s.h });
  return {
    containers,
    maxWidths,
    breakpoints: top.map((b, i) => ({ name: names[i], ...b })),
    approach: minCount >= maxCount ? "mobile-first (min-width queries)" : "desktop-first (max-width queries)",
    gridColumns: ranked(merge(desktop.map((s) => s.layout.gridCols))).slice(0, 4).map(([cols, count]) => ({ cols: +cols, count })),
    bands: bands.slice(0, 16),
    containerQueries: css.containerQueries,
  };
}

// ——— Components ———

function clusterRecipes(list, keyOf, statesById = {}) {
  const groups = new Map();
  for (const item of list) {
    const key = keyOf(item);
    const group = groups.get(key) || { items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.items.length - a.items.length).map(({ items }) => {
    const first = items.find((item) => item.id && statesById[item.id]) ?? items[0];
    const states = first.id ? statesById[first.id] : null;
    return {
      count: items.length,
      label: mode(items.map((i) => i.label).filter(Boolean)) ?? "",
      bg: first.bg, fg: first.fg, gradient: first.gradient, border: first.border, radius: first.radius, shadow: first.shadow,
      h: median(items.map((i) => i.h)), w: median(items.map((i) => i.w)),
      padding: [0, 1, 2, 3].map((side) => median(items.map((i) => (side % 2 && i.inner ? Math.max(i.padding[side], i.inner[0]) : i.padding[side])))),
      gap: first.gap, font: first.font, backdrop: first.backdrop, transition: first.transition, parentBg: first.parentBg, y: first.y,
      ...(first.placeholder !== undefined ? { placeholder: first.placeholder } : {}),
      ...(states ? { states: Object.fromEntries(Object.entries(states).filter(([, value]) => value)) } : {}),
    };
  });
}

/** Hover and focus states as hex colours, by page and data-dx id (ids restart on every page). */
/** A box-shadow without its invisible layers (transparent, or no offset, blur or spread); "none" if nothing's left. */
function visibleShadow(value) {
  if (!value || value === "none") return value;
  const layers = value.split(/,(?![^(]*\))/).map((layer) => layer.trim()).filter((layer) => {
    const color = layer.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/i)?.[0];
    if (color && !cssToHex(color)) return false;
    const lengths = layer.replace(color ?? "", "").replace("inset", "").trim().split(/\s+/).map(parseFloat).filter(Number.isFinite);
    return lengths.some((n) => n !== 0);
  });
  return layers.length ? layers.join(", ") : "none";
}

function normaliseStates(samples) {
  const out = {};
  for (const sample of samples) {
    for (const [id, entry] of Object.entries(sample.states ?? {})) {
      out[`${sample.url}#${id}`] = Object.fromEntries(Object.entries(entry).filter(([, value]) => value).map(([state, value]) => [state, {
        ...value,
        bg: cssToHex(value.bg),
        fg: cssToHex(value.fg),
        shadow: visibleShadow(value.shadow),
        outline: value.outline,
      }]));
    }
  }
  return out;
}

const buttonKey = (b) => [b.bg, b.fg, b.border?.hex, b.radius, Math.round(b.h / 4)].join("|");

/** Components from every page, with ids made unique per page (collect.js numbers them from 0 on each). */
const fromPages = (samples, pick) => samples.flatMap((s) => pick(s).map((item) => (item.id ? { ...item, id: `${s.url}#${item.id}` } : item)));

function components(desktop, roles, buttons, statesById) {
  for (const button of buttons) {
    const bg = button.bg;
    const L = bg && bg.length === 7 ? oklch(parseHex(bg)).L : null;
    button.variant = bg && roles.primary && distance(bg, roles.primary) < 0.03 ? "primary"
      : !bg && button.border ? "outline"
      : !bg ? "ghost"
      : bg.length === 9 ? "subtle"
      : L !== null && L < 0.35 ? "dark"
      : isNeutral(bg) ? "secondary" : "accent";
    const hover = button.states?.hover;
    const rest = visibleShadow(button.shadow ?? "none");
    const moved = (t) => t && t !== "none" && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t);
    if (hover) button.hover = { bg: hover.bg, fg: hover.fg, shadow: hover.shadow !== "none" && hover.shadow !== rest ? hover.shadow : null, transform: moved(hover.transform) ? hover.transform : null, border: hover.border };
    const focus = button.states?.["focus-visible"];
    if (focus && !/^0px|none/.test(focus.outline)) button.focus = { outline: focus.outline, offset: focus.outlineOffset, shadow: focus.shadow !== "none" ? focus.shadow : null };
    delete button.states;
  }
  const styled = (i) => i.bg || i.border || (i.shadow && i.shadow !== "none");
  const inputs = clusterRecipes(fromPages(desktop, (s) => s.components.inputs).filter((i) => styled(i) && i.h <= 80), (i) => [i.bg, i.border?.hex, i.radius].join("|"), statesById).slice(0, 3);
  for (const input of inputs) {
    const focus = input.states?.["focus-visible"] ?? input.states?.focus;
    if (focus) input.focus = { outline: focus.outline, border: focus.border, shadow: focus.shadow !== "none" ? focus.shadow : null };
    delete input.states;
  }
  const cards = clusterRecipes(desktop.flatMap((s) => s.components.cards), (c) => [c.bg, c.border?.hex, c.radius, c.shadow].join("|")).slice(0, 5).map((item) => without(item, "states"));
  const badges = clusterRecipes(desktop.flatMap((s) => s.components.badges), (b) => [b.bg, b.fg, b.border?.hex, b.radius].join("|")).slice(0, 4).map((item) => without(item, "states"));
  const linkMap = new Map();
  for (const link of fromPages(desktop, (s) => s.components.links)) {
    const key = [link.fg, link.decoration, link.weight, link.where].join("|");
    const entry = linkMap.get(key) || { ...link, n: 0 };
    entry.n += link.n;
    if (!entry.hover && link.id && statesById[link.id]?.hover) {
      const hover = statesById[link.id].hover;
      entry.hover = { fg: hover.fg, decoration: hover.decoration };
    }
    linkMap.set(key, entry);
  }
  const links = [...linkMap.values()].sort((a, b) => b.n - a.n).slice(0, 4).map((item) => without(item, "id"));
  const nav = desktop.find((s) => s.components.nav)?.components.nav ?? null;
  const footer = desktop.find((s) => s.components.footer)?.components.footer ?? null;
  return { buttons, inputs, cards, badges, links, nav, footer };
}

function iconStyle(desktop) {
  const all = desktop.flatMap((s) => s.icons);
  const icons = all.filter((icon) => !icon.logo);
  if (!icons.length) return { count: 0, logos: all.length };
  const kinds = {};
  for (const icon of icons) kinds[icon.kind] = (kinds[icon.kind] || 0) + 1;
  const outline = icons.filter((icon) => icon.kind === "outline" || icon.kind === "mixed");
  // From the pixels: line icons cover little of their box, solid ones a lot, however they're drawn.
  const inked = icons.filter((icon) => icon.coverage !== undefined);
  const lines = inked.filter((icon) => icon.coverage < 0.36 && icon.line24);
  const style = inked.length ? (lines.length >= inked.length / 2 ? "line" : "solid") : null;
  const filledLines = lines.filter((icon) => icon.kind === "solid").length;
  // The same, size by size: sites often use line icons at one size and solid ones at another.
  const bySize = {};
  for (const icon of icons) (bySize[Math.round(icon.w)] ||= []).push(icon);
  const sizes = Object.entries(bySize).sort((a, b) => b[1].length - a[1].length).slice(0, 4).map(([px, list]) => {
    const ink = list.filter((icon) => icon.coverage !== undefined);
    const thin = ink.filter((icon) => icon.coverage < 0.36 && icon.line24);
    return { px: +px, count: list.length, style: ink.length ? (thin.length >= ink.length / 2 ? "line" : "solid") : null, lineAt24: median(thin.map((icon) => icon.line24)) };
  });
  return {
    count: icons.length,
    logos: all.length - icons.length,
    bySize: sizes,
    style,
    lineAt24: median(lines.map((icon) => icon.line24)),
    drawnAsFills: lines.length ? round(filledLines / lines.length, 2) : 0,
    coverage: median(inked.map((icon) => icon.coverage)),
    kind: ranked(kinds)[0][0],
    kinds,
    strokeAt24: median(outline.map((icon) => icon.sw24)),
    // Caps and joins from markup only when most icons are stroked: icons drawn as filled shapes have their
    // ends baked into the outline, and a few stroked chevrons would speak for the whole set.
    cap: outline.length >= icons.length * 0.5 ? mode(outline.map((icon) => icon.cap)) ?? null : null,
    join: outline.length >= icons.length * 0.5 ? mode(outline.map((icon) => icon.join)) ?? null : null,
    sizes: ranked(Object.fromEntries(Object.entries(icons.reduce((acc, icon) => { const w = Math.round(icon.w); acc[w] = (acc[w] || 0) + 1; return acc; }, {})))).slice(0, 4).map(([w, count]) => ({ px: +w, count })),
    viewBoxes: ranked(icons.reduce((acc, icon) => { acc[icon.box] = (acc[icon.box] || 0) + 1; return acc; }, {})).slice(0, 3).map(([box, count]) => ({ box: +box, count })),
    currentColor: round(icons.filter((icon) => icon.current).length / icons.length, 2),
  };
}

// Framework variables (Tailwind's --tw-*, Bootstrap's --bs-*…) and default palettes say nothing about the site.
const FRAMEWORK_VARS = /^--(tw-|bs-|chakra-|mantine-|ant-|swiper-|radix-|wp--preset--|toastify-|rdp-|reach-|fa-)/;

function variables(css, resolved = {}) {
  const uses = css.varUses;
  return Object.entries(css.vars)
    .filter(([name]) => !FRAMEWORK_VARS.test(name))
    .map(([name, entry]) => ({ name, uses: uses[name] ?? 0, value: resolved[name]?.hex ?? resolved[name]?.value ?? (entry.defs.find((d) => /^(:root|html|body)\b/.test(d.selector) && !d.at) ?? entry.defs[0]).value, defs: entry.defs.length }))
    .filter((v) => v.uses > 0)
    .sort((a, b) => b.uses - a.uses)
    .slice(0, 60);
}

function prefixes(css) {
  const counts = {};
  for (const name of Object.keys(css.vars)) {
    const prefix = name.match(/^--[a-z0-9]+-/i)?.[0];
    if (prefix) counts[prefix] = (counts[prefix] || 0) + 1;
  }
  return ranked(counts).slice(0, 6).map(([prefix, count]) => ({ prefix, count }));
}

// ——— Everything ———

export function analyze({ startUrl, samples, css, visited, screens, iconsFile, notes, fontMatch = null }) {
  const desktop = samples.filter((s) => s.label === "desktop");
  const phone = samples.filter((s) => s.label === "phone");
  const night = samples.filter((s) => s.label === "dark");
  const light = [...desktop, ...phone];
  if (!desktop.length) throw new Error("No desktop page was measured, so there's nothing to analyse.");

  const colors = palette(light);
  const statesById = normaliseStates(desktop);
  const buttons = clusterRecipes(fromPages(desktop, (s) => s.components.buttons), buttonKey, statesById).slice(0, 8);
  const linkList = fromPages(desktop, (s) => s.components.links);
  const tokens = siteTokens(desktop, css, colors);
  const { roles, evidence, candidates, chart } = colorRoles(light, colors, buttons, linkList, statesById, tokens.hints);
  let darkRoles = null;
  if (night.length) {
    const nightColors = palette(night);
    const nightButtons = clusterRecipes(night.flatMap((s) => s.components.buttons), buttonKey);
    darkRoles = colorRoles(night, nightColors, nightButtons, night.flatMap((s) => s.components.links), {}).roles;
    const FROM = { heading: ["text"], "text-muted": ["text"], "text-subtle": ["text-muted", "text"], surface: ["background"], "border-strong": ["border"], link: ["text"], "text-inverse": ["background"], "surface-inverse": ["text"], "primary-hover": ["primary"] };
    const guessed = [];
    for (const role of Object.keys(roles)) {
      if (darkRoles[role] !== undefined) continue;
      const source = (FROM[role] ?? []).find((r) => darkRoles[r] !== undefined);
      if (source) { darkRoles[role] = darkRoles[source]; guessed.push(role); }
    }
    if (guessed.length) notes.push(`Dark mode: ${guessed.join(", ")} weren't measured in the dark pages, so they borrow the nearest dark role. Check them against the dark-*.jpg screenshots.`);
  }
  const type = typography(desktop, phone, css);
  const parts = components(desktop, roles, buttons, statesById);
  const host = new URL(startUrl).hostname.replace(/^www\./, "");
  const gradients = ranked(merge(desktop.map((s) => s.effects.gradients))).slice(0, 6).map(([value, area]) => ({ value, area: Math.round(area) }));
  const graphics = {
    canvases: desktop.flatMap((s) => s.graphics.canvases).slice(0, 6),
    videos: sum(desktop, (s) => s.graphics.videos),
    images: sum(desktop, (s) => s.graphics.images),
    svgImages: sum(desktop, (s) => s.graphics.svgImages),
    largeSvgs: sum(desktop, (s) => s.graphics.svgs.length),
  };
  const allNotes = [...notes];
  if (graphics.canvases.length) allNotes.push(`${graphics.canvases.length} large <canvas> element(s), e.g. ${graphics.canvases[0].w}×${graphics.canvases[0].h}px at y=${graphics.canvases[0].y}: animated or WebGL graphics can't be measured. Look at the screenshots and describe them in DESIGN.md.`);
  if (Object.keys(css.darkSelectors).length && !night.length) allNotes.push(`The CSS has dark-mode selectors (${Object.keys(css.darkSelectors).slice(0, 3).join(", ")}) but the page didn't switch with the system setting: dark mode is a toggle, or a class for dark sections only. Check the screenshots before adding a dark theme.`);
  if (desktop.some((s) => s.truncated)) allNotes.push("Some pages had more elements than the limit; the rest of those pages wasn't measured.");
  if (!css.sheets.length) allNotes.push("No stylesheet text could be read (cross-origin or CSS-in-JS only), so variables, breakpoints and @font-face files may be missing.");

  return {
    site: {
      url: startUrl,
      host,
      name: host.split(".")[0].replace(/^\w/, (c) => c.toUpperCase()),
      title: desktop[0].title,
      measured: new Date().toISOString().slice(0, 10),
      pages: visited,
      frameworks: [...new Set(desktop.flatMap((s) => s.meta.frameworks))],
      themeColor: desktop[0].meta.themeColor,
    },
    colors: { roles, evidence, chart, primaryCandidates: candidates, dark: darkRoles, palette: colors, gradients, pairs: ranked(merge(desktop.map((s) => s.pairs))).slice(0, 12).map(([pair, chars]) => { const [fg, bg] = pair.split("|"); return { fg, bg, chars, contrast: round(contrast(fg, bg), 2) }; }) },
    typography: { ...type, matches: fontMatch?.ranked ?? null },
    spacing: spacing(desktop, phone),
    radii: radii(desktop),
    shadows: shadows(desktop),
    borders: { widths: ranked(merge(desktop.map((s) => s.borders.widths))).slice(0, 4).map(([px, count]) => ({ px: +px, count })), styles: ranked(merge(desktop.map((s) => s.borders.styles))).slice(0, 3).map(([style]) => style) },
    motion: motion(desktop, css),
    layout: layout(desktop, css),
    components: parts,
    icons: iconStyle(desktop),
    effects: { gradients, filters: ranked(merge(desktop.map((s) => s.effects.filters))).slice(0, 6).map(([value, count]) => ({ value, count })) },
    graphics,
    css: { sheets: css.sheets.length, system: tokens.system, siteTokens: tokens.named, tokenHints: tokens.hints, variables: variables(css, (desktop.find((s) => s.start) ?? desktop[0])?.vars ?? {}), prefixes: prefixes(css), properties: css.properties.slice(0, 20), darkMedia: css.darkMedia, darkSelectors: css.darkSelectors, layers: [...new Set(css.layers)].slice(0, 10) },
    files: { screens, icons: iconsFile, fonts: fontMatch?.sheets ?? [] },
    notes: allNotes,
  };
}
