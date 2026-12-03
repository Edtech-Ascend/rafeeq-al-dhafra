// Writes the design system: roles.json (the editable choices), tokens.css (CSS custom properties),
// theme.css (a Tailwind CSS v4 theme), tokens.json (W3C Design Tokens format), source/report.md (what
// was measured, for the agent to read) and preview.html (a sample page and every token, drawn only from
// tokens.css, next to screenshots of the real site).
import { relative } from "node:path";
import { contrast, cssToHex, describe, distance, parseHex } from "./color.mjs";
import { fontPlan, googleFontsUrl, stackFor } from "./fonts.mjs";

/**
 * The weight to use for a text role: the site's own, or, where a paid font's stand-in renders lighter or
 * heavier, the stand-in's weight that matches it (measured). Weights the match didn't cover shift with
 * the nearest one that it did.
 */
export function weightOf(roles, t) {
  const map = roles.fonts[t.font]?.weights;
  const weight = Number(t.weight) || 400;
  if (!map || !Object.keys(map).length) return weight;
  if (map[weight] !== undefined) return Number(map[weight]);
  const nearest = Object.keys(map).map(Number).sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))[0];
  return Math.min(900, Math.max(100, Number(map[nearest]) + (weight - nearest)));
}

const round = (n, digits = 3) => Math.round(n * 10 ** digits) / 10 ** digits;
const esc = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** A long CSS value cut at a comma or a space, never inside a token. */
export function clip(value, n) {
  if (value.length <= n) return value;
  const cut = Math.max(value.lastIndexOf(", ", n), value.lastIndexOf(" ", n));
  return `${value.slice(0, cut > n / 2 ? cut : n)} …`;
}

// ——— Component recipes: measured, each colour named by its role where one matches ———

const TEXT_ROLES = ["primary-foreground", "text", "heading", "text-muted", "text-subtle", "text-inverse"];
const NOT_FILL = [...TEXT_ROLES, "link", "focus"];

/**
 * The role a measured colour plays for its use: "fill", "text" or "border", trying `prefer` first. Text
 * looks at text roles, then any role but page and panel fills (white text on a button is
 * primary-foreground, never "background"); fills skip text and border roles, then allow heading and text
 * (a black button). Link and focus only when preferred. No match keeps the hex.
 */
export function roleOf(colors, hex, kind, prefer = []) {
  if (!hex) return null;
  const same = (value) => value.toLowerCase() === hex.toLowerCase() || (value.length === 7 && hex.length === 7 && distance(value, hex) < 0.012);
  const names = Object.keys(colors);
  const order = kind === "text" ? [...TEXT_ROLES, ...names.filter((n) => !NOT_FILL.includes(n) && !/^(background|surface|border)/.test(n))]
    : kind === "border" ? [...names.filter((n) => n.startsWith("border")), ...names.filter((n) => !n.startsWith("border") && !NOT_FILL.includes(n))]
    : [...names.filter((n) => !NOT_FILL.includes(n) && !n.startsWith("border")), "heading", "text"];
  return [...prefer, ...order].find((name) => colors[name] !== undefined && same(colors[name])) ?? hex;
}

/** A recipe colour as CSS: its role's variable, or the measured value. */
export const paintOf = (roles, value) => (value && roles.colors[value] !== undefined ? `var(--color-${value})` : value ?? "transparent");
/** A recipe colour as a hex. */
export const hexOf = (roles, value) => (value && roles.colors[value] !== undefined ? roles.colors[value] : value);

export function componentsFrom(x, colors) {
  const ref = (hex, kind, prefer) => roleOf(colors, hex, kind, prefer);
  const BUTTON = ["primary", "primary-hover", "accent"];
  const border = (b) => (b ? { width: b.width, style: b.style, color: ref(b.hex, "border") } : null);
  const font = (f) => ({ size: f.size, weight: Number(f.weight) || 400, ...(f.ls ? { ls: f.ls } : {}), ...(f.transform && f.transform !== "none" ? { transform: f.transform } : {}) });
  const pad = (p) => [Math.round(p[0]), Math.round(p[1])];
  const buttons = [];
  for (const b of x.components.buttons) {
    if (buttons.length >= 5 || buttons.some((other) => other.variant === b.variant)) continue;
    const h = b.hover ?? {};
    const hover = {
      ...(h.bg && h.bg !== b.bg ? { bg: ref(h.bg, "fill", BUTTON) } : {}),
      ...(h.fg && h.fg !== b.fg ? { fg: ref(h.fg, "text") } : {}),
      ...(h.shadow ? { shadow: h.shadow } : {}),
      ...(h.transform ? { transform: h.transform } : {}),
    };
    buttons.push({ variant: b.variant, label: b.label, bg: b.bg ? ref(b.bg, "fill", BUTTON) : null, fg: ref(b.fg, "text"), border: border(b.border), radius: b.radius, padding: pad(b.padding), height: Math.round(b.h), font: font(b.font), ...(b.shadow ? { shadow: b.shadow } : {}), ...(Object.keys(hover).length ? { hover } : {}) });
  }
  const k = x.components.cards[0];
  const i = x.components.inputs[0];
  const g = x.components.badges[0];
  const n = x.components.nav;
  return {
    $comment: "Measured recipes. A colour is a role name from colors (so it follows your edits) or a hex where no role matched. Radius in px or \"full\"; padding [vertical, horizontal].",
    buttons,
    card: k ? { bg: k.bg ? ref(k.bg, "fill", ["surface", "background", "surface-inverse"]) : null, on: ref(k.parentBg, "fill", ["background", "surface", "surface-inverse"]), border: border(k.border), radius: k.radius, padding: Math.round(k.padding[0]), ...(k.shadow ? { shadow: k.shadow } : {}) } : null,
    input: i ? { bg: i.bg ? ref(i.bg, "fill", ["background", "surface"]) : null, fg: ref(i.fg, "text"), placeholder: i.placeholder ? ref(i.placeholder, "text") : null, border: border(i.border), radius: i.radius, padding: pad(i.padding), height: Math.round(i.h), font: font(i.font), ...(i.focus?.shadow ? { focusShadow: i.focus.shadow } : {}) } : null,
    badge: g ? { label: g.label, bg: g.bg ? ref(g.bg, "fill") : null, fg: ref(g.fg, "text"), border: border(g.border), radius: g.radius, padding: pad(g.padding), font: font(g.font) } : null,
    nav: n ? { bg: n.bg ? ref(n.bg, "fill", ["background", "surface", "surface-inverse"]) : null, height: Math.round(n.h), position: n.position, ...(n.backdrop ? { backdrop: n.backdrop } : {}), border: border(n.border) } : null,
  };
}

// ——— roles.json: the choices, made once from the measurements and then the agent's to edit ———

export function rolesFrom(x) {
  const fonts = {};
  const families = x.typography.families;
  const body = families.find((f) => f.use.includes("body")) ?? families[0];
  const heading = families.find((f) => f.use.includes("headings"));
  const mono = families.find((f) => f.use.includes("code"));
  const plan = (f) => {
    const p = fontPlan(f.family, f.stack, f.free ? "free" : null);
    if (p.free) return { family: p.load ?? f.family, measured: f.family, free: true, stack: p.load ? stackFor(p.load, p.generic) : p.stack, load: p.load, source: f.source, note: p.note };
    // A paid font: the stand-in leads the stack so every visitor sees the same thing. The best match
    // by measurement wins over the name table, with its weight map (e.g. Söhne 300 ≈ Geist 400).
    const match = x.typography.matches?.[f.family]?.[0];
    const standIn = match?.family ?? p.standIn;
    return {
      family: f.family, paid: true, source: f.source, standIn, load: standIn, stack: stackFor(standIn, p.generic),
      ...(match ? { weights: match.weights, match: Object.values(match.detail)[0], runnersUp: x.typography.matches[f.family].slice(1, 3).map((m) => m.family) } : {}),
      note: `${f.family} is a paid font: ${standIn} stands in for it${match ? " (the closest free match by measurement)" : " (picked by name; compare by eye)"}. To use the real one, license it, add its @font-face, put it first in this stack and set the weights back to the site's.`,
    };
  };
  if (body) fonts.sans = plan(body);
  if (heading && heading.family !== body?.family) fonts.display = plan(heading);
  if (mono) fonts.mono = plan(mono);
  const measuredName = (f) => f?.measured ?? f?.family;
  const fontKey = (family) => (family === measuredName(fonts.display) ? "display" : family === measuredName(fonts.mono) ? "mono" : "sans");

  const text = {};
  for (const role of x.typography.roles) {
    text[role.role] = { size: role.size, lh: role.lh, ls: role.ls, weight: role.weight, font: fontKey(role.family), ...(role.transform ? { transform: role.transform } : {}), ...(role.phone ? { phone: role.phone } : {}) };
  }

  const base = x.spacing.base;
  const space = x.spacing.scale.filter((s) => s.onGrid || x.spacing.loose).map((s) => s.px);
  const radius = Object.fromEntries(x.radii.map((r) => [r.name, r.value]));
  const shadow = Object.fromEntries(x.shadows.drop.map((s) => [s.name, s.value]));
  if (x.shadows.ring[0]) shadow.ring = x.shadows.ring[0].value;
  const container = {};
  x.layout.containers.slice(0, 3).forEach((c, i) => { container[["page", "wide", "narrow"][i]] = c.px; });

  return {
    $comment: `Measured from ${x.site.url} on ${x.site.measured}. Edit names or values here, then run extract.mjs --rebuild to regenerate tokens.css, theme.css, tokens.json and preview.html.`,
    name: x.site.name,
    source: x.site.url,
    colors: { ...x.colors.roles },
    chart: (x.colors.chart ?? []).map((c) => c.hex),
    dark: x.colors.dark,
    palette: Object.fromEntries(x.colors.palette.map((c) => [c.name, c.hex])),
    fonts,
    text,
    space: { base, ...(x.spacing.loose ? { loose: true } : {}), scale: space, section: x.spacing.section.map((s) => s.px).slice(0, 2), ...(x.spacing.sectionPhone[0] ? { sectionPhone: x.spacing.sectionPhone[0].px } : {}) },
    radius,
    shadow,
    border: { width: x.borders.widths[0]?.px ?? 1 },
    container,
    breakpoint: Object.fromEntries(x.layout.breakpoints.map((b) => [b.name, b.px])),
    duration: Object.fromEntries(x.motion.durations.map((d) => [d.name, d.ms])),
    ease: Object.fromEntries(x.motion.easings.slice(0, 2).map((e) => [e.name, e.value])),
    components: componentsFrom(x, x.colors.roles),
  };
}

// ——— CSS ———

const px = (n) => `${round(n, 2)}px`;
const spaceName = (value) => (value % 4 === 0 ? String(value / 4) : String(round(value / 4, 2)).replace(".", "_"));

function lines(roles, { tailwind = false } = {}) {
  const out = [];
  const add = (name, value, comment) => { if (value !== undefined && value !== null && value !== "") out.push(`  --${name}: ${value};${comment ? ` /* ${comment} */` : ""}`); };
  out.push("  /* Colour roles: use these in components */");
  for (const [name, hex] of Object.entries(roles.colors)) add(`color-${name}`, hex);
  if (roles.chart?.length) {
    out.push("", "  /* Chart series, in order: the first is the highlight */");
    roles.chart.forEach((hex, i) => add(`color-chart-${i + 1}`, hex));
  }
  out.push("", "  /* Palette: every colour measured on the site, by hue and lightness */");
  for (const [name, hex] of Object.entries(roles.palette)) add(`color-${name}`, hex);
  out.push("", "  /* Type */");
  for (const [key, font] of Object.entries(roles.fonts)) add(`font-${key}`, font.stack);
  for (const [name, t] of Object.entries(roles.text)) {
    add(`text-${name}`, px(t.size));
    if (t.lh) add(`text-${name}--line-height`, t.lh);
    if (t.ls) add(`text-${name}--letter-spacing`, `${t.ls}em`);
    const weight = weightOf(roles, t);
    add(`text-${name}--font-weight`, weight, String(weight) !== String(t.weight) ? `the site uses ${t.weight} in ${roles.fonts[t.font]?.family ?? "its font"}` : null);
  }
  out.push("", `  /* Space: ${roles.space.loose ? `no clear grid (the site's spaces are loose; ${roles.space.base}px is the nearest)` : `a ${roles.space.base}px grid`}. --space-<n> is n × 4px${tailwind ? "; Tailwind's own --spacing stays 4px, so p-4 is 16px" : ""} */`);
  if (!tailwind) add("spacing", px(4));
  for (const value of roles.space.scale) add(`space-${spaceName(value)}`, px(value));
  roles.space.section.forEach((value, i) => add(`space-section${i ? "-alt" : ""}`, px(value)));
  if (roles.space.sectionPhone) add("space-section-phone", px(roles.space.sectionPhone));
  out.push("", "  /* Shape */");
  for (const [name, value] of Object.entries(roles.radius)) add(`radius-${name}`, name === "full" ? "9999px" : px(value));
  for (const [name, value] of Object.entries(roles.shadow)) add(`shadow-${name}`, value);
  add("border-width", px(roles.border.width));
  out.push("", "  /* Layout */");
  for (const [name, value] of Object.entries(roles.container)) add(`container-${name}`, px(value));
  if (!tailwind) for (const [name, value] of Object.entries(roles.breakpoint)) add(`breakpoint-${name}`, px(value), "for reference: media queries can't read variables");
  out.push("", "  /* Motion */");
  for (const [name, value] of Object.entries(roles.duration)) add(`duration-${name}`, `${value}ms`);
  for (const [name, value] of Object.entries(roles.ease)) add(`ease-${name}`, value);
  return out;
}

function darkBlock(roles, selector) {
  if (!roles.dark) return "";
  const body = Object.entries(roles.dark).map(([name, hex]) => `    --color-${name}: ${hex};`).join("\n");
  return `${selector} {\n${body}\n  }`;
}

export function tokensCss(roles, x) {
  const head = `/* ${roles.name} design tokens, measured from ${roles.source} on ${x.site.measured} (${x.site.pages.filter((p) => p.ok).length} pages).\n   Generated by extract-design from roles.json: change roles.json and rebuild, or edit by hand. Read DESIGN.md for when to use each. */`;
  const dark = roles.dark ? `\n\n@media (prefers-color-scheme: dark) {\n  ${darkBlock(roles, ":root:not([data-theme=\"light\"])")}\n}\n:root[data-theme="dark"] {\n${Object.entries(roles.dark).map(([name, hex]) => `  --color-${name}: ${hex};`).join("\n")}\n}` : "";
  return `${head}\n\n:root {\n${lines(roles).join("\n")}\n}${dark}\n`;
}

export function themeCss(roles, x) {
  const head = `/* ${roles.name} design tokens as a Tailwind CSS v4 theme (measured from ${roles.source} on ${x.site.measured}).\n   In your main CSS file, after Tailwind:\n     @import "tailwindcss";\n     @import "./design-system/theme.css";   (adjust the path)\n   Then use bg-primary, text-heading, text-text-muted, font-sans, text-h1, rounded-md, shadow-md, max-w-page…\n   "static" keeps every variable in the CSS, so var(--color-primary) works anywhere, used by a class or not.\n   To allow only these colours (no bg-blue-500 by accident), add  --color-*: initial;  as the first line inside @theme. */`;
  const breakpoints = Object.entries(roles.breakpoint);
  const rem = (value) => `${Math.round((value / 16) * 1000) / 1000}rem`;
  const bp = breakpoints.length ? `\n\n/* The site's breakpoints. To use them instead of Tailwind's, uncomment this block:\n@theme {\n  --breakpoint-*: initial;\n${breakpoints.map(([name, value]) => `  --breakpoint-${name}: ${rem(value)}; /* ${value}px */`).join("\n")}\n}\n*/` : "";
  const dark = roles.dark ? `\n\n@media (prefers-color-scheme: dark) {\n  ${darkBlock(roles, ":root:not([data-theme=\"light\"])")}\n}\n:root[data-theme="dark"] {\n${Object.entries(roles.dark).map(([name, hex]) => `  --color-${name}: ${hex};`).join("\n")}\n}` : "";
  return `${head}\n\n@theme static {\n${lines(roles, { tailwind: true }).join("\n")}\n}${bp}${dark}\n`;
}

// ——— tokens.json: W3C Design Tokens Community Group format ———

function colorToken(hex, description) {
  const { r, g, b, a } = parseHex(hex);
  const value = { colorSpace: "srgb", components: [r, g, b].map((n) => round(n / 255, 4)), ...(a < 1 ? { alpha: round(a, 3) } : {}), hex: hex.slice(0, 7) };
  return { $value: value, ...(description ? { $description: description } : {}) };
}
const dimension = (n) => ({ value: round(n, 2), unit: "px" });
const EASES = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], "ease-in": [0.42, 0, 1, 1], "ease-out": [0, 0, 0.58, 1], "ease-in-out": [0.42, 0, 0.58, 1] };
function bezier(value) {
  if (EASES[value]) return EASES[value];
  const m = /cubic-bezier\(([^)]+)\)/.exec(value);
  return m ? m[1].split(",").map((n) => +n.trim()) : null;
}
function shadowToken(value) {
  const layers = value.split(/,(?![^(]*\))/).map((layer) => layer.trim()).map((layer) => {
    const colorMatch = layer.match(/(rgba?|hsla?)\([^)]*\)|#[0-9a-f]{3,8}\b/i);
    const lengths = layer.replace(colorMatch?.[0] ?? "", "").replace("inset", "").trim().split(/\s+/).map(parseFloat).filter(Number.isFinite);
    const hex = (colorMatch && cssToHex(colorMatch[0])) ?? "#00000000";
    const [x = 0, y = 0, blur = 0, spread = 0] = lengths;
    return { color: colorToken(hex).$value, offsetX: dimension(x), offsetY: dimension(y), blur: dimension(blur), spread: dimension(spread), ...(/\binset\b/.test(layer) ? { inset: true } : {}) };
  });
  return layers.length === 1 ? layers[0] : layers;
}

const SCHEMA = "https://www.designtokens.org/schemas/2025.10/format.json";

export function tokensJson(roles, x) {
  const group = (type, entries) => ({ $type: type, ...Object.fromEntries(entries) });
  const tokens = {
    $schema: SCHEMA,
    $description: `${roles.name} design tokens, measured from ${roles.source} on ${x.site.measured}. Generated by extract-design; DESIGN.md says when to use each.`,
    color: group("color", [
      ...Object.entries(roles.colors).map(([name, hex]) => [name, colorToken(hex, x.colors.evidence[name])]),
      ...(roles.chart?.length ? [["chart", Object.fromEntries(roles.chart.map((hex, i) => [String(i + 1), colorToken(hex, i ? null : "the highlight series")]))]] : []),
      ["palette", Object.fromEntries(Object.entries(roles.palette).map(([name, hex]) => [name, colorToken(hex)]))],
    ]),
    font: group("fontFamily", Object.entries(roles.fonts).map(([key, font]) => [key, { $value: font.stack.split(",").map((part) => part.trim().replace(/^"|"$/g, "")), $description: font.note }])),
    text: group("typography", Object.entries(roles.text).map(([name, t]) => [name, { $value: { fontFamily: `{font.${roles.fonts[t.font] ? t.font : "sans"}}`, fontSize: dimension(t.size), fontWeight: weightOf(roles, t), letterSpacing: dimension((t.ls ?? 0) * t.size), lineHeight: t.lh ?? 1.2 } }])),
    space: group("dimension", roles.space.scale.map((value) => [spaceName(value), { $value: dimension(value) }])),
    radius: group("dimension", Object.entries(roles.radius).map(([name, value]) => [name, { $value: dimension(name === "full" ? 9999 : value) }])),
    shadow: group("shadow", Object.entries(roles.shadow).map(([name, value]) => [name, { $value: shadowToken(value) }])),
    duration: group("duration", Object.entries(roles.duration).map(([name, value]) => [name, { $value: { value, unit: "ms" } }])),
    ease: group("cubicBezier", Object.entries(roles.ease).map(([name, value]) => [name, bezier(value)]).filter(([, value]) => value).map(([name, value]) => [name, { $value: value }])),
    breakpoint: group("dimension", Object.entries(roles.breakpoint).map(([name, value]) => [name, { $value: dimension(value) }])),
    container: group("dimension", Object.entries(roles.container).map(([name, value]) => [name, { $value: dimension(value) }])),
  };
  return `${JSON.stringify(tokens, null, 2)}\n`;
}

/** Dark mode as its own token file: the colour roles that change, by the same names. */
export function darkTokensJson(roles) {
  if (!roles.dark) return null;
  const tokens = {
    $schema: SCHEMA,
    $description: `Dark-mode colours for the ${roles.name} tokens (measured from ${roles.source} with the system set to dark). Same names as design.tokens.json.`,
    color: { $type: "color", ...Object.fromEntries(Object.entries(roles.dark).map(([name, hex]) => [name, colorToken(hex)])) },
  };
  return `${JSON.stringify(tokens, null, 2)}\n`;
}

// ——— report.md: everything measured, short enough to read ———

const pct = (n) => `${round(n * 100, 1)}%`;

export function reportMd(x, roles, outDir) {
  const r = [];
  const ok = x.site.pages.filter((p) => p.ok);
  r.push(`# What was measured on ${x.site.host}`, "");
  r.push(`${x.site.measured} · ${ok.length} page visits (${ok.filter((p) => p.label === "desktop").length} at 1440px, ${ok.filter((p) => p.label === "phone").length} at 390px${ok.some((p) => p.label === "dark") ? ", 1 in dark mode" : ""}) · ${x.css.sheets} stylesheets read${x.site.frameworks.length ? ` · built with ${x.site.frameworks.join(", ")}` : ""}`, "");
  r.push("Read this, then look at the screenshots before you name anything. Every number below is how much of the site uses the value; trust the screenshots over a heuristic.", "");
  r.push("## Pages", "");
  for (const page of x.site.pages) r.push(`- ${page.ok ? "✓" : "✗"} ${page.label} · ${page.url}${page.title ? ` · “${page.title.slice(0, 60)}”` : ""}${page.note ? ` · ${page.note}` : ""}`);
  r.push("", "## Colour roles (first guess: check them)", "", "| Role | Value | Contrast on background | Why |", "|---|---|---|---|");
  for (const [role, hex] of Object.entries(x.colors.roles)) r.push(`| ${role} | \`${hex}\` | ${round(contrast(hex, x.colors.roles.background), 2)}:1 | ${x.colors.evidence[role] ?? ""} |`);
  if (x.colors.primaryCandidates?.length > 1) {
    r.push("", "Primary, the candidates (share of the start page's prominent buttons · average share per page · share of links):", "");
    for (const c of x.colors.primaryCandidates) r.push(`- \`${c.hex}\`: start page ${Math.round(c.onStart * 100)}% · per page ${Math.round(c.acrossPages * 100)}% · links ${Math.round(c.inLinks * 100)}%`);
    r.push("", "If two are close, the site is probably changing its style: pick the one on the start page's main button (look at desktop-home-1.jpg) and say so in DESIGN.md.");
  }
  if (x.colors.chart?.length) r.push("", `Chart colours, in order: ${x.colors.chart.map((c) => `\`${c.hex}\` (${c.evidence})`).join(" · ")}`);
  if (x.colors.dark) {
    r.push("", "Dark mode (from the system setting):", "");
    for (const [role, hex] of Object.entries(x.colors.dark)) r.push(`- ${role}: \`${hex}\``);
  }
  r.push("", "## Palette (every colour, most used first)", "", "| Name | Hex | OKLCH | Share | Used for | Pages |", "|---|---|---|---|---|---|");
  for (const c of x.colors.palette) r.push(`| ${c.name} | \`${c.hex}\`${c.wide ? ` (${c.wide})` : ""} | ${c.oklch} | ${pct(c.share)} | ${Object.entries(c.usage).map(([role, share]) => `${role} ${Math.round(share * 100)}%`).join(", ")} | ${c.pages} |`);
  if (x.colors.gradients.length || x.effects.gradients.length) {
    r.push("", "Gradients (by area):", "");
    for (const g of x.effects.gradients.slice(0, 4)) r.push(`- \`${clip(g.value, 200)}\``);
  }
  r.push("", "Text on background (most characters first):", "");
  for (const p of x.colors.pairs.slice(0, 8)) r.push(`- \`${p.fg}\` on \`${p.bg}\`: ${p.contrast}:1`);

  r.push("", "## Type", "");
  for (const f of x.typography.families) r.push(`- **${f.family}** (${f.use}): ${pct(f.share)} of text · weights ${f.weights.join(", ")} · ${f.source}${f.free === false ? " · likely paid" : f.free ? " · free" : ""}\n  stack: \`${f.stack}\``);
  for (const [family, list] of Object.entries(x.typography.matches ?? {})) {
    r.push(`- Free fonts closest to **${family}**, measured weight by weight (width / ink / x-height as % of the original):`);
    for (const m of list) r.push(`  - ${m.family} (error ${m.error}): ${Object.entries(m.weights).map(([from, to]) => `${from}→${to} (${m.detail[from].width}/${m.detail[from].weight}/${m.detail[from].xHeight})`).join(", ")}`);
  }
  r.push("", "| Role | Size | Phone | Line height | Tracking | Weight | Family | Share | Example |", "|---|---|---|---|---|---|---|---|---|");
  for (const t of x.typography.roles) r.push(`| ${t.role} | ${t.size}px | ${t.phone ? `${t.phone}px` : ""} | ${t.lh ?? "normal"} | ${t.ls ? `${t.ls}em` : "0"} | ${t.weight}${t.transform ? ` ${t.transform}` : ""} | ${t.family} | ${pct(t.share)} | ${esc(t.sample).slice(0, 40)} |`);
  r.push("", `All sizes in use: ${x.typography.sizes.map((s) => `${s.size}px (${pct(s.share)}${s.tags.length ? `, ${s.tags.join("/")}` : ""})`).join(" · ")}`);
  r.push(`Weights: ${x.typography.weights.map((w) => `${w.weight} ${pct(w.share)}`).join(" · ")}${x.typography.ratio ? ` · scale ratio ≈ ${x.typography.ratio}` : ""}${x.typography.smoothing ? ` · font smoothing ${x.typography.smoothing}` : ""}`);

  r.push("", "## Space", "");
  r.push(`Base unit: **${x.spacing.base}px** (${pct(x.spacing.fit)} of spacing values fit it; 4px fits ${pct(x.spacing.candidates.find((c) => c.unit === 4).fit)}, 8px fits ${pct(x.spacing.candidates.find((c) => c.unit === 8).fit)}).`);
  r.push(`Most used: ${x.spacing.scale.map((s) => `${s.px}${s.onGrid ? "" : "*"} (${pct(s.share)})`).join(" · ")}   (* off the grid)`);
  if (x.spacing.section.length) r.push(`Section padding (top/bottom of full-width bands): ${x.spacing.section.map((s) => `${s.px}px`).join(", ")}${x.spacing.sectionPhone.length ? `; on phones ${x.spacing.sectionPhone.map((s) => `${s.px}px`).join(", ")}` : ""}`);

  r.push("", "## Shape", "");
  r.push(`Radii: ${x.radii.map((v) => `${v.name} ${v.value === 9999 ? "full" : `${v.value}px`} (${pct(v.share)})`).join(" · ") || "none"}`);
  r.push(`Borders: ${x.borders.widths.map((b) => `${b.px}px ×${b.count}`).join(", ")} · styles ${x.borders.styles.join(", ")}`);
  r.push("Shadows (lowest first):");
  for (const s of x.shadows.drop) r.push(`- ${s.name}: \`${s.value}\` (${pct(s.share)})`);
  for (const s of x.shadows.ring) r.push(`- ring: \`${s.value}\``);
  if (x.effects.filters.length) r.push(`Filters: ${x.effects.filters.map((f) => `\`${f.value}\``).join(", ")}`);

  r.push("", "## Layout", "");
  r.push(`Content widths (centred blocks): ${x.layout.containers.map((c) => `${c.px}px`).join(", ") || "none found"} · max-widths ${x.layout.maxWidths.map((m) => `${m.px}px`).join(", ") || "none"}`);
  r.push(`Breakpoints: ${x.layout.breakpoints.map((b) => `${b.name} ${b.px}px (×${b.count})`).join(" · ") || "none found"} · ${x.layout.approach}`);
  if (x.layout.gridColumns.length) r.push(`Grids: ${x.layout.gridColumns.map((g) => `${g.cols} columns ×${g.count}`).join(", ")}`);
  if (x.layout.bands.length) r.push(`Home page bands, top to bottom: ${x.layout.bands.map((b) => `\`${b.bg}\``).join(" → ")}`);

  r.push("", "## Motion", "");
  r.push(`Durations: ${x.motion.durations.map((d) => `${d.name} ${d.ms}ms (×${d.count})`).join(", ") || "none"} · easings ${x.motion.easings.map((e) => `\`${e.value}\` ×${e.count}`).join(", ") || "none"}`);
  if (x.motion.properties.length) r.push(`Transitioned: ${x.motion.properties.join(", ")}${x.motion.keyframes.length ? ` · keyframes ${x.motion.keyframes.join(", ")}` : ""}${x.motion.reducedMotion ? " · respects prefers-reduced-motion" : ""}`);

  r.push("", "## Components (most common first)", "");
  const fmtBorder = (b) => (b ? `${b.width}px ${b.style} \`${b.hex}\`` : "none");
  const fmtFont = (f) => `${f.size}px/${f.lh ?? "normal"} ${f.weight}${f.ls ? ` ${f.ls}em` : ""}${f.transform ? ` ${f.transform}` : ""}`;
  r.push("Buttons:");
  for (const b of x.components.buttons) r.push(`- **${b.variant}** ×${b.count} “${esc(b.label)}”: bg \`${b.bg ?? "none"}\`${b.gradient ? " (gradient)" : ""}, text \`${b.fg}\`, border ${fmtBorder(b.border)}, radius ${b.radius === "full" ? "full" : `${b.radius}px`}, ${b.h}px tall, padding ${b.padding.join("/")}, ${fmtFont(b.font)}${b.shadow ? `, shadow \`${b.shadow}\`` : ""}${b.hover ? ` · hover: ${Object.entries(b.hover).filter(([, v]) => v).map(([k, v]) => `${k} \`${v}\``).join(", ")}` : ""}${b.focus ? ` · focus: \`${b.focus.outline}\`` : ""}${b.transition ? ` · transition \`${b.transition}\`` : ""}`);
  if (x.components.inputs.length) r.push("Inputs:");
  for (const i of x.components.inputs) r.push(`- ×${i.count}: bg \`${i.bg ?? "none"}\`, border ${fmtBorder(i.border)}, radius ${i.radius}px, ${i.h}px tall, padding ${i.padding.join("/")}, placeholder \`${i.placeholder}\`${i.focus ? ` · focus: ${i.focus.outline} ${i.focus.shadow ?? ""}` : ""}`);
  if (x.components.cards.length) r.push("Cards and panels:");
  for (const c of x.components.cards) r.push(`- ×${c.count}: bg \`${c.bg ?? "none"}\` on \`${c.parentBg}\`, border ${fmtBorder(c.border)}, radius ${c.radius}px, padding ${c.padding.join("/")}${c.shadow ? `, shadow \`${c.shadow}\`` : ""}`);
  if (x.components.badges.length) r.push("Badges:");
  for (const b of x.components.badges) r.push(`- ×${b.count} “${esc(b.label)}”: bg \`${b.bg ?? "none"}\`, text \`${b.fg}\`, radius ${b.radius}, ${fmtFont(b.font)}`);
  if (x.components.links.length) r.push("Links:");
  for (const l of x.components.links) r.push(`- ${l.where} ×${l.n}: \`${l.fg}\`, ${l.decoration === "none" ? "no underline" : l.decoration}, weight ${l.weight}${l.hover ? ` · hover \`${l.hover.fg}\` ${l.hover.decoration}` : ""}`);
  if (x.components.nav) { const n = x.components.nav; r.push(`Navigation bar: ${n.h}px tall, ${n.position}, bg \`${n.bg ?? "transparent"}\`${n.backdrop ? `, backdrop ${n.backdrop}` : ""}${n.border ? `, border ${fmtBorder(n.border)}` : ""}${n.shadow ? `, shadow \`${n.shadow}\`` : ""}`); }
  if (x.components.footer) r.push(`Footer: bg \`${x.components.footer.bg}\`, text \`${x.components.footer.fg}\``);

  r.push("", "## Icons and graphics", "");
  const icons = x.icons;
  if (icons.count) {
    r.push(`${icons.count} icons measured, drawn at ${icons.sizes.map((s) => `${s.px}px`).join("/")} (viewBox ${icons.viewBoxes.map((v) => v.box).join("/")}), ${pct(icons.currentColor)} use currentColor.`);
    if (icons.style) r.push(`From their pixels: **${icons.style} icons**${icons.style === "line" ? `, lines ≈ **${icons.lineAt24}px thick at 24px**${icons.drawnAsFills > 0.3 ? ` (${pct(icons.drawnAsFills)} of them are lines drawn as filled outlines, so their SVG says “fill”)` : ""}` : ""} · median ink coverage ${pct(icons.coverage ?? 0)}.`);
    if (icons.bySize?.length) r.push(`By size: ${icons.bySize.map((s) => `${s.px}px ×${s.count} ${s.style ?? "?"}${s.style === "line" && s.lineAt24 ? ` (${s.lineAt24}px at 24)` : ""}`).join(" · ")}${icons.logos ? ` · ${icons.logos} logos and brand marks left out` : ""}.`);
    r.push(`From their markup: ${Object.entries(icons.kinds).map(([k, n]) => `${k} ${n}`).join(", ")} · stroke-width ≈ ${icons.strokeAt24 ?? "n/a"}px at 24px where stroked${icons.cap ? ` · ${icons.cap} caps · ${icons.join} joins` : " · most are filled shapes, so read their ends and corners (rounded or square) from icons.png"}.`);
    r.push("Look at screens/icons.png before you describe them: payment and partner logos often sit among the icons.");
  } else r.push("No inline SVG icons found (the site may use icon fonts or images).");
  r.push(`Images: ${x.graphics.images} (${x.graphics.svgImages} SVG files) · large inline SVG illustrations: ${x.graphics.largeSvgs} · videos: ${x.graphics.videos} · large canvases: ${x.graphics.canvases.length}`);

  if (x.css.siteTokens?.length) {
    r.push("", "## The site's own colour tokens (names say what they're for)", "");
    if (Object.keys(x.css.tokenHints ?? {}).length) r.push(`Read as roles: ${Object.entries(x.css.tokenHints).map(([role, t]) => `${role} ← \`${t.name}\` \`${t.hex}\``).join(" · ")}`, "");
    if (x.css.system) r.push(`The site's own system uses the \`${x.css.system}\` prefix: its tokens come first.`, "");
    for (const t of x.css.siteTokens.slice(0, 40)) r.push(`- \`${t.name}\`: \`${t.hex}\`${t.uses ? ` (used ${t.uses}×)` : ""}`);
  }
  if (x.css.variables.length) {
    r.push("", "## The site's own CSS variables (most used first)", "");
    if (x.css.prefixes.length) r.push(`Naming: ${x.css.prefixes.map((p) => `\`${p.prefix}*\` ×${p.count}`).join(", ")}`, "");
    for (const v of x.css.variables.slice(0, 30)) r.push(`- \`${v.name}\`: \`${clip(String(v.value), 80)}\` (used ${v.uses}×)`);
  }

  r.push("", "## Screenshots", "");
  for (const file of x.files.screens) r.push(`- ${relative(outDir, file)}`);
  if (x.files.icons) r.push(`- ${relative(outDir, x.files.icons)} (the site's icons, enlarged)`);
  for (const file of x.files.fonts ?? []) r.push(`- ${relative(outDir, file)} (the paid font on top, then its closest free matches at their matched weights: pick by eye)`);
  if (x.notes.length) {
    r.push("", "## Notes", "");
    for (const note of x.notes) r.push(`- ${note}`);
  }
  r.push("", "## Fonts to decide", "");
  for (const [key, font] of Object.entries(roles.fonts)) r.push(`- ${key}: ${font.note}`);
  return `${r.join("\n")}\n`;
}

// ——— preview.html ———

export function previewHtml(roles, x, { screens, iconsFile, outDir }) {
  const loads = Object.values(roles.fonts).map((f) => f.load).filter(Boolean);
  const fontsUrl = googleFontsUrl(loads);
  const c = roles.colors;
  const has = (name) => c[name] !== undefined;
  const v = (name, fallback) => (has(name) ? `var(--color-${name})` : fallback);
  const textRoles = Object.entries(roles.text);
  const isHeading = (name) => name === "display" || /^h\d$/.test(name);
  // Text roles for the sample page, picked by size: the biggest heading for the hero, a heading near
  // 32px for the band, near 20px for card titles; the lead is body-lg or the next size up from body.
  const headings = textRoles.filter(([name]) => isHeading(name)).sort((a, b) => b[1].size - a[1].size);
  const nearest = (px) => headings.slice().sort((a, b) => Math.abs(a[1].size - px) - Math.abs(b[1].size - px))[0]?.[0];
  const hero = headings[0]?.[0] ?? "body";
  const bandTitle = nearest(32) ?? hero;
  const cardTitle = nearest(20) ?? "body";
  const bodySize = roles.text.body?.size ?? 16;
  const lead = roles.text["body-lg"] ? "body-lg" : textRoles.filter(([name, t]) => !isHeading(name) && t.size > bodySize && t.size <= 24).sort((a, b) => a[1].size - b[1].size)[0]?.[0] ?? "body";
  const recipes = roles.components ?? { buttons: [] };
  const primary = recipes.buttons.find((b) => b.variant === "primary") ?? recipes.buttons[0];
  const secondary = recipes.buttons.find((b) => b !== primary && ["outline", "secondary", "ghost", "subtle"].includes(b.variant)) ?? null;
  const paint = (value) => paintOf(roles, value);
  const radius = (value) => {
    if (value === "full") return roles.radius.full !== undefined ? "var(--radius-full)" : "9999px";
    const hit = Object.entries(roles.radius).find(([name, r]) => name !== "full" && Math.abs(r - value) <= 0.5);
    return hit ? `var(--radius-${hit[0]})` : `${value ?? 8}px`;
  };
  const border = (b) => (b ? `${b.width}px ${b.style} ${paint(b.color)}` : "0");
  const weight = (w) => weightOf(roles, { font: "sans", weight: w });
  const fontCss = (f) => `font-size:${f.size}px;font-weight:${weight(f.weight)};${f.ls ? `letter-spacing:${f.ls}em;` : ""}${f.transform ? `text-transform:${f.transform};` : ""}`;
  const btnCss = (b) => b ? `background:${paint(b.bg)};color:${paint(b.fg)};border:${border(b.border)};border-radius:${radius(b.radius)};min-height:${b.height}px;padding:${b.padding[0]}px ${b.padding[1]}px;${fontCss(b.font)}${b.shadow ? `box-shadow:${b.shadow};` : ""}` : "";
  const hoverCss = (b) => (b?.hover ? `${b.hover.bg ? `background:${paint(b.hover.bg)};` : ""}${b.hover.fg ? `color:${paint(b.hover.fg)};` : ""}${b.hover.shadow ? `box-shadow:${b.hover.shadow};` : ""}${b.hover.transform ? `transform:${b.hover.transform};` : ""}` : "");
  const card = recipes.card;
  const cardCss = card ? `background:${paint(card.bg)};border:${border(card.border)};border-radius:${radius(card.radius)};${card.shadow ? `box-shadow:${card.shadow};` : ""}padding:${card.padding}px` : `background:${v("surface", "#f6f6f6")};border-radius:${radius(roles.radius.lg ?? 12)};padding:24px`;
  const input = recipes.input;
  const inputCss = input ? `background:${paint(input.bg)};color:${paint(input.fg)};border:${input.border ? border(input.border) : `1px solid ${v("border", "#ddd")}`};border-radius:${radius(input.radius)};min-height:${input.height}px;padding:${input.padding[0]}px ${input.padding[1]}px;${fontCss(input.font)}` : `background:${v("surface", "transparent")};color:inherit;border:1px solid ${v("border-strong", v("border", "#ddd"))};border-radius:${radius(roles.radius.md ?? 8)};padding:10px 12px`;
  const badge = recipes.badge;
  const badgeCss = badge ? `display:inline-block;background:${paint(badge.bg)};color:${paint(badge.fg)};border:${border(badge.border)};border-radius:${radius(badge.radius)};padding:${badge.padding[0]}px ${badge.padding[1]}px;${fontCss(badge.font)}` : "";
  const rel = (file) => relative(outDir, file).split("\\").join("/");
  const darkToggle = roles.dark ? `<button class="px-toggle" type="button" onclick="const d=document.documentElement;d.dataset.theme=d.dataset.theme==='dark'?'light':'dark'">Light / dark</button>` : "";
  const swatch = (name, hex, note, token) => `<figure class="px-swatch"><span style="background:${token ? `var(${token})` : hex}"></span><figcaption><b>${esc(name)}</b><code>${hex}</code>${note ? `<small>${esc(note)}</small>` : ""}</figcaption></figure>`;
  const fontVar = (key) => (roles.fonts[key] ? `var(--font-${key})` : "var(--font-sans)");
  const textStyle = (name) => { const s = roles.text[name]; return s ? `font-family:${fontVar(s.font)};font-size:var(--text-${name});line-height:var(--text-${name}--line-height, normal);letter-spacing:var(--text-${name}--letter-spacing, 0);font-weight:var(--text-${name}--font-weight);${s.transform ? `text-transform:${s.transform};` : ""}` : ""; };
  const phoneSize = (name) => (roles.text[name]?.phone ? `font-size:${roles.text[name].phone}px;` : "");
  const sectionPhone = roles.space.sectionPhone ?? Math.round((roles.space.section[0] ?? 96) / 2);
  const band = has("surface-inverse");
  const gap = roles.space.scale.find((s) => s >= 20 && s <= 32) ?? 24;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(roles.name)} design system: preview</title>
${fontsUrl ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${fontsUrl}">` : ""}
<link rel="stylesheet" href="tokens.css">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { background: ${v("background", "#fff")}; color: ${v("text", "#111")}; font-family: var(--font-sans); ${textStyle("body")} -webkit-font-smoothing: ${x.typography.smoothing === "antialiased" ? "antialiased" : "auto"}; }
  .px-wrap { width: min(100% - 32px, ${roles.container.page ? "var(--container-page)" : "1120px"}); margin-inline: auto; }
  .px-bar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: space-between; padding: 10px 16px; background: #111; color: #fff; font: 13px/1.4 ui-sans-serif, system-ui, sans-serif; }
  .px-bar a { color: #fff; }
  .px-toggle { font: inherit; padding: 4px 10px; border-radius: 6px; border: 1px solid #555; background: #222; color: #fff; cursor: pointer; }
  .px-label { font: 600 11px/1.3 ui-monospace, Menlo, monospace; letter-spacing: .08em; text-transform: uppercase; color: ${v("text-muted", "#666")}; margin-bottom: 14px; }
  .px-section { padding-block: ${roles.space.section[0] ? "var(--space-section)" : "96px"}; }
  .px-section + .px-section { border-top: 1px solid ${v("border", "#e5e5e5")}; }
  .px-section :is(h1, h2, h3) { color: ${v("heading", v("text", "#111"))}; }
  .px-hero .px-eyebrow { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; ${textStyle(roles.text.overline ? "overline" : roles.text["body-sm"] ? "body-sm" : "body")} color: ${v("primary", "inherit")}; margin-bottom: 16px; }
  .px-badge { ${badgeCss} }
  .px-hero h1 { ${textStyle(hero)} max-width: 15ch; }
  .px-hero .px-lead { ${textStyle(lead)} max-width: 52ch; margin-top: 24px; }
  .px-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }
  .px-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; font-family: inherit; line-height: 1.2; white-space: nowrap; transition: all ${roles.duration.base ? "var(--duration-base)" : "200ms"} ${roles.ease.standard ? "var(--ease-standard)" : "ease"}; }
  .px-btn-primary { ${primary ? btnCss(primary) : `background:${v("primary", "#111")};color:${v("primary-foreground", "#fff")};border:0;border-radius:${radius(roles.radius.md ?? 8)};padding:10px 18px;`} }
  .px-btn-primary:hover, .px-btn-primary.is-hover { ${hoverCss(primary) || "filter:brightness(.94)"} }
  .px-btn-secondary { ${secondary ? btnCss(secondary) : `background:transparent;color:${v("text", "#111")};border:1px solid ${v("border", "#ddd")};border-radius:${radius(roles.radius.md ?? 8)};padding:10px 18px;`} }
  .px-btn-secondary:hover, .px-btn-secondary.is-hover { ${hoverCss(secondary) || "filter:brightness(.94)"} }
  .px-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: ${gap}px; margin-top: 48px; }
  .px-card { ${cardCss} }
  .px-card h3 { ${textStyle(cardTitle)} }
  .px-card p { color: ${v("text-muted", "inherit")}; margin-top: 8px; }
  .px-form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 32px; max-width: 520px; }
  .px-input { flex: 1 1 220px; font-family: inherit; ${inputCss} }
  ${input?.placeholder ? `.px-input::placeholder { color: ${paint(input.placeholder)}; }` : ""}
  .px-band { background: var(--color-surface-inverse); color: ${v("text-inverse", v("background", "#fff"))}; border-radius: ${radius(roles.radius.xl ?? roles.radius.lg ?? 16)}; padding: 56px 48px; margin-top: 64px; }
  .px-section .px-band h2 { ${textStyle(bandTitle)} max-width: 22ch; color: inherit; }
  .px-band p { opacity: .8; margin-top: 12px; max-width: 52ch; }
  .px-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
  .px-swatch span { display: block; height: 72px; border-radius: 10px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .08); }
  .px-swatch figcaption { display: grid; gap: 2px; margin-top: 8px; font: 12px/1.4 ui-sans-serif, system-ui, sans-serif; }
  .px-swatch code, .px-swatch small { color: ${v("text-muted", "#666")}; }
  .px-palette .px-swatch span { height: 40px; }
  .px-type { display: grid; gap: 28px; }
  .px-type-row { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: 24px; align-items: baseline; }
  .px-type-row.is-heading > div:last-child { color: ${v("heading", v("text", "#111"))}; }
  .px-type-meta { font: 12px/1.5 ui-monospace, Menlo, monospace; color: ${v("text-muted", "#666")}; }
  .px-space { display: grid; gap: 8px; }
  .px-space div { display: grid; grid-template-columns: 150px 1fr; align-items: center; gap: 16px; font: 12px ui-monospace, Menlo, monospace; }
  .px-space span { white-space: nowrap; }
  .px-space i { display: block; height: 14px; max-width: 100%; background: ${v("primary", "#888")}; border-radius: 3px; }
  .px-shapes { display: flex; flex-wrap: wrap; gap: 20px; }
  .px-shape { width: 120px; height: 90px; display: grid; place-items: center; background: ${v("background", "#fff")}; border: 1px solid ${v("border", "#ddd")}; font: 12px ui-monospace, Menlo, monospace; text-align: center; }
  .px-shots { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
  .px-shots img, .px-icons { width: 100%; border-radius: 10px; box-shadow: 0 0 0 1px rgb(0 0 0 / .1); }
  @media (max-width: 640px) {
    .px-section { padding-block: ${roles.space.sectionPhone ? "var(--space-section-phone)" : `${sectionPhone}px`}; }
    .px-type-row { grid-template-columns: 1fr; gap: 6px; }
    .px-band { padding: 36px 24px; }
    .px-hero h1 { ${phoneSize(hero)} }
    .px-section .px-band h2 { ${phoneSize(bandTitle)} }
    .px-shots { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<div class="px-bar"><span><b>${esc(roles.name)} design system</b> · measured from <a href="${esc(roles.source)}">${esc(x.site.host)}</a> on ${x.site.measured} · built from tokens.css and the recipes in roles.json</span>${darkToggle}</div>

<main>
<section class="px-section px-hero"><div class="px-wrap">
  <p class="px-label">Sample page</p>
  <p class="px-eyebrow">${badge ? `<span class="px-badge">New</span>` : ""}<span>Built from your tokens</span></p>
  <h1>Ship the page your customers remember</h1>
  <p class="px-lead">Every colour, size, space, radius and shadow on this page comes from the tokens measured on ${esc(x.site.host)}. If something looks off, fix the token, not the page.</p>
  <div class="px-actions"><button class="px-btn px-btn-primary">Get started</button><button class="px-btn px-btn-secondary">Learn more</button></div>
  <div class="px-cards">
    <article class="px-card"><h3>Colour</h3><p>${Object.keys(c).length} roles and ${Object.keys(roles.palette).length} palette colours, each with how much the site uses it.</p></article>
    <article class="px-card"><h3>Type</h3><p>${textRoles.length} text styles on ${Object.keys(roles.fonts).length} font ${Object.keys(roles.fonts).length === 1 ? "family" : "families"}, with their phone sizes.</p></article>
    <article class="px-card"><h3>Space and shape</h3><p>${roles.space.loose ? "Spaces" : `A ${roles.space.base}px grid`}, ${Object.keys(roles.radius).length} radii and ${Object.keys(roles.shadow).length} shadows.</p></article>
  </div>
  <form class="px-form" onsubmit="return false"><input class="px-input" type="email" placeholder="you@example.com" aria-label="Email"><button class="px-btn px-btn-primary">Join</button></form>
  ${band ? `<div class="px-band"><h2>A contrasting band, like the site's own</h2><p>Background, text and spacing from the inverse roles.</p></div>` : ""}
</div></section>

<section class="px-section"><div class="px-wrap">
  <p class="px-label">Colour roles</p>
  <div class="px-grid">${Object.entries(c).map(([name, hex]) => swatch(name, hex, `${round(contrast(hex, c.background ?? "#ffffff"), 2)}:1 on background`, `--color-${name}`)).join("")}</div>
  ${roles.chart?.length ? `<p class="px-label" style="margin-top:40px">Chart series, in order</p><div class="px-grid px-palette">${roles.chart.map((hex, i) => swatch(`chart-${i + 1}`, hex, null, `--color-chart-${i + 1}`)).join("")}</div>` : ""}
  <p class="px-label" style="margin-top:40px">Palette · every colour measured, most used first</p>
  <div class="px-grid px-palette">${x.colors.palette.map((p) => swatch(p.name, p.hex, `${round(p.share * 100, 1)}% · ${Object.keys(p.usage)[0] ?? ""}`)).join("")}</div>
</div></section>

<section class="px-section"><div class="px-wrap">
  <p class="px-label">Type</p>
  <div class="px-type">${textRoles.map(([name, s]) => `<div class="px-type-row${isHeading(name) ? " is-heading" : ""}"><div class="px-type-meta">${esc(name)}<br>${s.size}px / ${s.lh ?? "normal"} · ${weightOf(roles, s)}${String(weightOf(roles, s)) !== String(s.weight) ? ` (site ${s.weight})` : ""}${s.ls ? ` · ${s.ls}em` : ""}${s.phone ? `<br>phone ${s.phone}px` : ""}</div><div style="${textStyle(name)}">${name === "code" ? "const theme = tokens.light;" : name === "overline" ? "Section label" : isHeading(name) ? "Design that measures up" : "Good design is as little design as possible, and every value on this page was measured, not guessed."}</div></div>`).join("")}</div>
</div></section>

<section class="px-section"><div class="px-wrap">
  <p class="px-label">Space · ${roles.space.loose ? `no clear grid (nearest ${roles.space.base}px)` : `${roles.space.base}px grid`}</p>
  <div class="px-space">${roles.space.scale.map((value) => `<div><span>--space-${spaceName(value)} · ${value}px</span><i style="width:${Math.min(value, 600)}px"></i></div>`).join("")}</div>
  <p class="px-label" style="margin-top:40px">Radius and shadow</p>
  <div class="px-shapes">${Object.entries(roles.radius).map(([name, value]) => `<div class="px-shape" style="border-radius:var(--radius-${esc(name)})">radius-${esc(name)}<br>${name === "full" ? "full" : `${value}px`}</div>`).join("")}${Object.keys(roles.shadow).map((name) => `<div class="px-shape" style="border:0;box-shadow:var(--shadow-${esc(name)});border-radius:${radius(roles.radius.md ?? 8)}">shadow-${esc(name)}</div>`).join("")}</div>
</div></section>

<section class="px-section"><div class="px-wrap">
  <p class="px-label">Buttons, rebuilt from their recipes (second row: :hover)</p>
  <div class="px-actions">${recipes.buttons.map((b) => `<button class="px-btn" style="${btnCss(b)}">${esc(b.label || b.variant)}</button>`).join("")}</div>
  <div class="px-actions">${recipes.buttons.map((b) => `<button class="px-btn" style="${btnCss(b)}${hoverCss(b)}">${esc(b.label || b.variant)}</button>`).join("")}</div>
  ${x.icons.count ? `<p class="px-label" style="margin-top:40px">Icons · ${x.icons.style ?? x.icons.kind}${x.icons.style === "line" && x.icons.lineAt24 ? `, ${x.icons.lineAt24}px lines at 24px` : ""}${x.icons.cap ? `, ${x.icons.cap} caps, ${x.icons.join} joins` : ""}</p>${iconsFile ? `<img class="px-icons" style="max-width:640px" src="${rel(iconsFile)}" alt="The site's icons, enlarged">` : ""}` : ""}
</div></section>

<section class="px-section"><div class="px-wrap">
  <p class="px-label">The real site, for comparison</p>
  <div class="px-shots">${screens.filter((file) => /-1\.jpg$/.test(file)).map((file) => `<img src="${rel(file)}" alt="${esc(rel(file))}">`).join("")}</div>
</div></section>
</main>
</body>
</html>
`;
}

/** A contrast warning list: roles that fail WCAG AA against what they sit on. */
export function contrastChecks(roles) {
  const c = roles.colors;
  const checks = [];
  const test = (fg, bg, min, label) => { if (c[fg] && c[bg]) { const ratio = contrast(c[fg], c[bg]); if (ratio < min) checks.push(`${label}: ${round(ratio, 2)}:1 (needs ${min}:1)`); } };
  test("text", "background", 4.5, "text on background");
  test("text-muted", "background", 4.5, "text-muted on background");
  test("primary-foreground", "primary", 4.5, "primary-foreground on primary");
  test("text-inverse", "surface-inverse", 4.5, "text-inverse on surface-inverse");
  test("link", "background", 4.5, "link on background");
  return checks;
}

export { describe, distance };
