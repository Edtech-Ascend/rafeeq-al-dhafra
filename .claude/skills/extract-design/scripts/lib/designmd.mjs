// DESIGN.md in Google's open format (github.com/google-labs-code/design.md, version "alpha"): YAML
// front matter with the tokens (colors, typography, rounded, spacing, components), then the eight
// sections in order (Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Components, Do's
// and Don'ts), then extra sections the format preserves (Motion, Iconography & Graphics, Responsive
// Behavior, Known Gaps, Files). The front matter is generated from roles.json and refreshed by
// --rebuild; the prose is a draft with <!-- write: … --> spots for the agent to fill from the screenshots.
import { contrast } from "./color.mjs";
import { clip } from "./emit.mjs";

const MARK = "<!-- extract-design: the front matter above is generated from design-system/roles.json. Change roles.json, then run extract.mjs --rebuild to refresh it. The prose below is yours. -->";
const q = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const px = (n) => `${Math.round(n * 100) / 100}px`;
const pct = (n) => `${Math.round(n * 1000) / 10}%`;

/** The YAML front matter: only the keys the format defines, so the linter stays quiet. */
export function frontMatter(roles, x, weightFor) {
  const lines = ["---", "version: alpha", `name: ${q(`${x.site.host}-inspired`)}`, `description: ${q(`A design system measured from ${x.site.host} on ${x.site.measured}. Inspired by it, not affiliated with it.`)}`];
  // Recipe colours in roles.json are role names (matched by meaning when measured) or hexes.
  const colorRef = (value) => (!value ? null : roles.colors[value] !== undefined ? `{colors.${value}}` : value);
  const radiusRef = (value) => {
    if (value === "full") return roles.radius.full !== undefined ? "{rounded.full}" : "9999px";
    const hit = Object.entries(roles.radius).find(([name, r]) => name !== "full" && Math.abs(r - value) <= 0.5);
    return hit ? `{rounded.${hit[0]}}` : px(value);
  };
  // A text style only when both size and weight match: a 14px/500 button isn't 14px/400 body-sm.
  const textRef = (font) => {
    const hit = font && Object.entries(roles.text).find(([, t]) => Math.abs(t.size - font.size) <= 0.5 && Number(t.weight) === Number(font.weight));
    return hit ? `{typography.${hit[0]}}` : null;
  };

  lines.push("colors:");
  for (const [name, hex] of Object.entries(roles.colors)) lines.push(`  ${name}: ${q(hex)}`);
  (roles.chart ?? []).forEach((hex, i) => lines.push(`  chart-${i + 1}: ${q(hex)}`));

  lines.push("typography:");
  for (const [name, t] of Object.entries(roles.text)) {
    const font = roles.fonts[t.font] ?? roles.fonts.sans;
    lines.push(`  ${name}:`);
    if (font) lines.push(`    fontFamily: ${q(font.stack)}`);
    lines.push(`    fontSize: ${px(t.size)}`, `    fontWeight: ${Number(weightFor(t)) || 400}`);
    if (t.lh) lines.push(`    lineHeight: ${t.lh}`);
    if (t.ls) lines.push(`    letterSpacing: ${t.ls}em`);
  }

  if (Object.keys(roles.radius).length) {
    lines.push("rounded:");
    for (const [name, value] of Object.entries(roles.radius)) lines.push(`  ${name}: ${name === "full" ? "9999px" : px(value)}`);
  }
  lines.push("spacing:");
  for (const value of roles.space.scale) lines.push(`  ${q(value % 4 === 0 ? value / 4 : Math.round((value / 4) * 100) / 100)}: ${px(value)}`);
  roles.space.section.forEach((value, i) => lines.push(`  ${i ? "section-alt" : "section"}: ${px(value)}`));

  const components = [];
  const add = (name, props) => {
    const entries = Object.entries(props).filter(([, value]) => value !== null && value !== undefined && value !== "");
    if (entries.length) components.push([name, entries]);
  };
  const recipes = roles.components ?? { buttons: [] };
  for (const b of recipes.buttons) {
    const name = `button-${b.variant}`;
    add(name, { backgroundColor: b.bg ? colorRef(b.bg) : "transparent", textColor: colorRef(b.fg), typography: textRef(b.font), rounded: radiusRef(b.radius), padding: `${b.padding[0]}px ${b.padding[1]}px`, height: px(b.height) });
    if (b.hover?.bg || b.hover?.fg) add(`${name}-hover`, { backgroundColor: colorRef(b.hover.bg), textColor: colorRef(b.hover.fg) });
  }
  const { card, input, badge, nav } = recipes;
  if (card) add("card", { backgroundColor: card.bg ? colorRef(card.bg) : "transparent", textColor: roles.colors.text ? "{colors.text}" : null, rounded: radiusRef(card.radius), padding: px(card.padding) });
  if (input) add("input", { backgroundColor: input.bg ? colorRef(input.bg) : "transparent", textColor: colorRef(input.fg), typography: textRef(input.font), rounded: radiusRef(input.radius), padding: `${input.padding[0]}px ${input.padding[1]}px`, height: px(input.height) });
  if (badge) add("badge", { backgroundColor: colorRef(badge.bg), textColor: colorRef(badge.fg), typography: textRef(badge.font), rounded: radiusRef(badge.radius), padding: `${badge.padding[0]}px ${badge.padding[1]}px` });
  if (roles.colors.link) add("link", { textColor: "{colors.link}" });
  if (roles.colors["surface-inverse"]) add("band-inverse", { backgroundColor: "{colors.surface-inverse}", textColor: roles.colors["text-inverse"] ? "{colors.text-inverse}" : null });
  add("page", { backgroundColor: "{colors.background}", textColor: roles.colors.text ? "{colors.text}" : null, typography: roles.text.body ? "{typography.body}" : null });
  if (nav) add("navigation", { backgroundColor: nav.bg ? colorRef(nav.bg) : "transparent", height: px(nav.height) });
  if (components.length) {
    lines.push("components:");
    for (const [name, entries] of components) {
      lines.push(`  ${name}:`);
      for (const [key, value] of entries) lines.push(`    ${key}: ${/^\{|^#|[:,]|\s/.test(String(value)) ? q(value) : value}`);
    }
  }
  lines.push("---");
  return lines.join("\n");
}

/** The whole draft. */
export function designMd(roles, x, weightFor) {
  const c = roles.colors;
  const md = [frontMatter(roles, x, weightFor), "", MARK, ""];
  const ok = x.site.pages.filter((p) => p.ok);
  md.push(`# ${x.site.host}-inspired design system`, "");
  md.push(`> Measured from ${x.site.url} on ${x.site.measured}: ${ok.length} page visits (${[...new Set(ok.map((p) => new URL(p.url).pathname))].slice(0, 9).join(", ")}) at 1440px and 390px. The values are what the browser rendered. The names and the prose are judgment: check them against the screenshots in \`design-system/source/screens/\`. Inspired by ${x.site.host}, not affiliated with it: never use its logo, illustrations, photos or words.`, "");

  md.push("## Overview", "");
  md.push("<!-- write: 3–5 sentences on the feel, in concrete terms (light or dark, dense or airy, sharp or soft, quiet or loud), what makes it recognisable, and the one bold thing. Describe what you see in the screenshots. -->", "");
  const dark = contrast("#ffffff", c.background ?? "#ffffff") > contrast("#000000", c.background ?? "#ffffff");
  md.push(`What was measured: a ${dark ? "dark" : "light"} interface on \`${c.background}\`${c.heading ? `, headings in \`${c.heading}\`` : ""}, body text in \`${c.text}\`, and \`${c.primary}\` for the main action. Type is ${Object.values(roles.fonts).map((f) => f.paid ? `${f.standIn} (standing in for ${f.family})` : f.family).join(" and ")}. Space runs on a ${roles.space.base}px grid. Corners are ${Object.entries(roles.radius).filter(([n]) => n !== "full").map(([, v]) => `${v}px`).join(", ") || "square"}${roles.radius.full ? ", and pills where the site uses them" : ""}.`, "");

  md.push("## Colors", "");
  md.push("| Token | Value | Use it for | On background |", "|---|---|---|---|");
  for (const [name, hex] of Object.entries(c)) md.push(`| \`{colors.${name}}\` | \`${hex}\` | ${x.colors.evidence[name] ?? "<!-- write: what it's for -->"} | ${Math.round(contrast(hex, c.background ?? "#ffffff") * 100) / 100}:1 |`);
  md.push("", `The full palette (${x.colors.palette.length} colours, most used first) is in \`design-system/tokens.css\` as \`--color-<name>\`: ${x.colors.palette.slice(0, 10).map((p) => `${p.name} \`${p.hex}\` (${pct(p.share)})`).join(", ")}${x.colors.palette.length > 10 ? ", …" : ""}.`);
  if (x.effects.gradients.length) md.push("", `Gradients the site paints: ${x.effects.gradients.slice(0, 3).map((g) => `\`${clip(g.value, 160)}\``).join("; ")}.`);
  if (roles.dark) md.push("", `Dark mode: the site switches with the system setting. Dark values: ${Object.entries(roles.dark).map(([name, hex]) => `${name} \`${hex}\``).join(", ")}.`);
  md.push("", "<!-- write: when to use each colour and when not to (e.g. primary only for the one main action per view). -->", "");

  md.push("## Typography", "");
  for (const [key, f] of Object.entries(roles.fonts)) {
    md.push(`- **${key}**: ${f.paid ? `${f.standIn} in place of **${f.family}** (${f.source ?? "self-hosted"}; a paid font). ${f.match ? `Closest free match by measurement: width ${f.match.width}%, stroke ${f.match.weight}%, x-height ${f.match.xHeight}% of the original${f.runnersUp?.length ? ` (next: ${f.runnersUp.join(", ")})` : ""}; compare them in \`design-system/source/screens/fonts-*.png\`.` : "Picked by name: compare it by eye."}${f.weights ? ` Weights map ${Object.entries(f.weights).map(([from, to]) => `${from}→${to}`).join(", ")}.` : ""}` : `${f.family} (free).`} Stack: \`${f.stack}\``);
  }
  md.push("", "| Token | Size | Phone | Line height | Tracking | Weight | Font |", "|---|---|---|---|---|---|---|");
  for (const [name, t] of Object.entries(roles.text)) md.push(`| \`{typography.${name}}\` | ${t.size}px | ${t.phone ? `${t.phone}px` : "same"} | ${t.lh ?? "normal"} | ${t.ls ? `${t.ls}em` : "0"} | ${weightFor(t)}${String(weightFor(t)) !== String(t.weight) ? ` (site: ${t.weight})` : ""}${t.transform ? `, ${t.transform}` : ""} | ${t.font} |`);
  md.push("", `Weights in use: ${x.typography.weights.slice(0, 5).map((w) => `${w.weight} (${pct(w.share)})`).join(", ")}${x.typography.ratio ? `. Steps grow by about ×${x.typography.ratio}` : ""}${x.typography.smoothing === "antialiased" ? ". Text is antialiased (`-webkit-font-smoothing: antialiased`)" : ""}.`);
  md.push("", "<!-- write: the principles you see (e.g. light weights at large sizes, tight tracking on headlines, sentence case). -->", "");

  md.push("## Layout", "");
  md.push(`- Grid: ${roles.space.loose ? `none clear (spaces are loose; ${roles.space.base}px is the nearest)` : `${roles.space.base}px`}. Spacing steps: ${roles.space.scale.map((v) => `${v}px`).join(", ")} (\`--space-<n>\`, where n × 4 = px).`);
  if (roles.space.section.length) md.push(`- Sections: ${roles.space.section.map((v) => `${v}px`).join(" or ")} of vertical padding on desktop${x.spacing.sectionPhone.length ? `, ${x.spacing.sectionPhone.slice(0, 2).map((s) => `${s.px}px`).join(" or ")} on phones` : ""}.`);
  if (Object.keys(roles.container).length) md.push(`- Content width: ${Object.entries(roles.container).map(([name, value]) => `${name} ${value}px`).join(", ")} (\`--container-<name>\`).`);
  if (x.layout.gridColumns.length) md.push(`- Grids: ${x.layout.gridColumns.map((g) => `${g.cols} columns`).join(", ")}.`);
  if (x.layout.bands.length > 1) md.push(`- The home page alternates bands: ${x.layout.bands.slice(0, 8).map((b) => `\`${b.bg}\``).join(" → ")}.`);
  md.push("", "<!-- write: how much whitespace, how sections are separated, alignment habits. -->", "");

  md.push("## Elevation & Depth", "");
  if (Object.keys(roles.shadow).length) {
    md.push("| Token | Shadow |", "|---|---|");
    for (const [name, value] of Object.entries(roles.shadow)) md.push(`| \`--shadow-${name}\` | \`${value}\` |`);
  } else md.push("The site uses no shadows: depth comes from borders and background steps.");
  if (x.effects.filters.length) md.push("", `Effects: ${x.effects.filters.slice(0, 4).map((f) => `\`${f.value}\``).join(", ")}.`);
  md.push("", "<!-- write: what lifts and what stays flat (cards, menus, dialogs). -->", "");

  md.push("## Shapes", "");
  md.push(`Radius scale: ${Object.entries(roles.radius).map(([name, value]) => `\`{rounded.${name}}\` ${name === "full" ? "pill" : `${value}px`}`).join(", ") || "square corners"}. Borders: ${roles.border.width}px${c.border ? ` in \`${c.border}\`` : ""}${c["border-strong"] ? `, stronger \`${c["border-strong"]}\`` : ""}.`, "");

  md.push("## Components", "");
  const recipe = (b) => `${b.bg ? `\`${b.bg}\`` : "no fill"}${b.border ? ` with a ${b.border.width}px \`${b.border.hex}\` border` : ""}, text \`${b.fg}\`, ${b.radius === "full" ? "pill" : `${b.radius}px corners`}, ${Math.round(b.h)}px tall, padding ${b.padding.map((n) => Math.round(n)).join("/")}, ${b.font.size}px weight ${b.font.weight}${b.shadow ? `, shadow \`${b.shadow}\`` : ""}`;
  md.push("### Buttons", "");
  for (const b of x.components.buttons.slice(0, 6)) md.push(`- **${b.variant}** (“${b.label}”, ×${b.count}): ${recipe(b)}.${b.hover ? ` Hover: ${[b.hover.bg && b.hover.bg !== b.bg ? `fill \`${b.hover.bg}\`` : null, b.hover.fg && b.hover.fg !== b.fg ? `text \`${b.hover.fg}\`` : null, b.hover.shadow ? "a shadow" : null, b.hover.transform ? `transform ${b.hover.transform}` : null].filter(Boolean).join(", ") || "no visible change"}.` : ""}${b.focus ? ` Focus: \`${b.focus.outline}\`.` : ""}`);
  if (x.components.inputs.length) {
    md.push("", "### Inputs", "");
    for (const i of x.components.inputs.slice(0, 2)) md.push(`- ${i.bg ? `\`${i.bg}\`` : "no fill"}, ${i.border ? `${i.border.width}px \`${i.border.hex}\` border` : "no border"}, ${i.radius}px corners, ${Math.round(i.h)}px tall, placeholder \`${i.placeholder}\`${i.focus ? `; focus \`${i.focus.outline}\`${i.focus.shadow ? ` and \`${i.focus.shadow}\`` : ""}` : ""}.`);
  }
  if (x.components.cards.length) {
    md.push("", "### Cards", "");
    for (const k of x.components.cards.slice(0, 3)) md.push(`- ×${k.count}: ${k.bg ? `\`${k.bg}\`` : "no fill"} on \`${k.parentBg}\`, ${k.border ? `${k.border.width}px \`${k.border.hex}\` border` : "no border"}, ${k.radius}px corners, ${Math.round(k.padding[0])}px padding${k.shadow ? `, shadow \`${k.shadow}\`` : ""}.`);
  }
  if (x.components.nav) md.push("", "### Navigation", "", `${Math.round(x.components.nav.h)}px tall, ${x.components.nav.position}, ${x.components.nav.bg ? `\`${x.components.nav.bg}\`` : "transparent"}${x.components.nav.backdrop ? ` with \`backdrop-filter: ${x.components.nav.backdrop}\`` : ""}${x.components.nav.border ? `, a ${x.components.nav.border.width}px \`${x.components.nav.border.hex}\` bottom border` : ""}.`);
  if (x.components.badges.length) md.push("", "### Badges", "", ...x.components.badges.slice(0, 2).map((b) => `- “${b.label}”: ${b.bg ? `\`${b.bg}\`` : "no fill"}, text \`${b.fg}\`, ${b.radius === "full" ? "pill" : `${b.radius}px corners`}, ${b.font.size}px.`));
  if (x.components.links.length) md.push("", "### Links", "", ...x.components.links.slice(0, 3).map((l) => `- ${l.where}: \`${l.fg}\`, ${l.decoration === "none" ? "no underline" : l.decoration}${l.hover ? `; hover \`${l.hover.fg}\`${l.hover.decoration !== l.decoration ? ` ${l.hover.decoration}` : ""}` : ""}.`));
  md.push("", "<!-- write: the site's signature components you can see in the screenshots, and how to build each from the tokens. -->", "");

  md.push("## Do's and Don'ts", "", "### Do", "");
  md.push("- Use the tokens for every colour, size, space, radius and shadow. If a value is missing, add a token; don't hard-code it.");
  md.push(`- Keep \`{colors.primary}\` for the one main action on a screen.`);
  if (c.heading && c.text) md.push("- Headings in `{colors.heading}`, running text in `{colors.text}`.");
  md.push("<!-- write: the habits that make it look like the site (from the screenshots). -->", "", "### Don't", "");
  md.push(`- Don't use ${x.site.host}'s logo, illustrations, photos, icons or copy. Draw your own.`);
  for (const f of Object.values(roles.fonts)) if (f.paid) md.push(`- Don't ship ${f.family} without a licence: ${f.standIn} stands in for it.`);
  const warnings = [];
  if (c["text-muted"] && contrast(c["text-muted"], c.background) < 4.5) warnings.push(`\`{colors.text-muted}\` is only ${Math.round(contrast(c["text-muted"], c.background) * 100) / 100}:1 on the background: keep it for large or non-essential text`);
  if (warnings.length) md.push(...warnings.map((w) => `- Don't use it for body copy: ${w}.`));
  md.push("<!-- write: the mistakes that would break the look. -->", "");

  md.push("## Motion", "");
  md.push(`${Object.entries(roles.duration).map(([name, ms]) => `\`--duration-${name}\` ${ms}ms`).join(", ") || "No transitions measured"}${Object.keys(roles.ease).length ? `; easing ${Object.entries(roles.ease).map(([name, v]) => `\`--ease-${name}\` \`${v}\``).join(", ")}` : ""}.${x.motion.properties.length ? ` Transitions animate ${x.motion.properties.slice(0, 6).join(", ")}.` : ""}${x.motion.reducedMotion ? " The site respects `prefers-reduced-motion`; so should you." : ""}`, "");

  md.push("## Iconography & Graphics", "");
  const icons = x.icons;
  if (icons.count) md.push(`- Icons: ${icons.style === "line" ? `line icons, strokes ≈ ${icons.lineAt24}px at a 24px grid` : "solid (filled) icons"}${icons.cap ? `, ${icons.cap} caps, ${icons.join} joins` : ""}, drawn at ${icons.sizes.map((s) => `${s.px}px`).join("/")}${icons.bySize?.length ? ` (by size: ${icons.bySize.map((s) => `${s.px}px ${s.style ?? "?"}${s.style === "line" && s.lineAt24 ? ` ${s.lineAt24}px` : ""}`).join(", ")})` : ""}. ${icons.currentColor > 0.5 ? "They take the text colour (`currentColor`)." : "They're coloured, not `currentColor`."} See \`design-system/source/screens/icons.png\`.`);
  else md.push("- Icons: none measured (the site may use an icon font or images).");
  const series = roles.chart?.length ? roles.chart.map((hex, i) => `\`{colors.chart-${i + 1}}\` \`${hex}\``) : [c.primary, c["text-muted"]].filter(Boolean).map((hex) => `\`${hex}\``);
  md.push(`- Chart colours, in order: ${series.join(", ")} (\`--color-chart-<n>\`; the first is the highlight, the rest are context or more series). Gridlines in \`${c.border ?? c["text-subtle"] ?? "#e5e5e5"}\`, labels in \`${c["text-muted"] ?? c.text}\`.`);
  if (x.graphics.canvases.length) md.push(`- The site paints ${x.graphics.canvases.length} large canvas graphic(s) (WebGL or animation) that can't be measured. Describe them from the screenshots, then draw your own.`);
  md.push("<!-- write: illustration style (flat, gradient, line, isometric, photo), how graphics sit on the page, and what to avoid. The draw-svg skill reads this section. -->", "");

  md.push("## Responsive Behavior", "");
  md.push(`- Breakpoints: ${Object.entries(roles.breakpoint).map(([name, value]) => `${name} ${value}px`).join(", ") || "none found"} (${x.layout.approach}).`);
  const phoneSizes = Object.entries(roles.text).filter(([, t]) => t.phone);
  if (phoneSizes.length) md.push(`- On phones: ${phoneSizes.map(([name, t]) => `${name} ${t.size}→${t.phone}px`).join(", ")}.`);
  md.push("", "## Known Gaps", "");
  for (const note of x.notes) md.push(`- ${note}`);
  md.push("- Hover and focus states were measured on the most common buttons, links and fields only.");
  md.push("<!-- write: anything you couldn't see or confirm. -->", "");

  md.push("## Files", "");
  md.push("- `design-system/tokens.css`: every token as a CSS custom property. Import it once, globally.");
  md.push("- `design-system/theme.css`: the same tokens as a Tailwind CSS v4 theme (`@import` it after Tailwind).");
  md.push("- `design-system/design.tokens.json`: W3C Design Tokens (2025.10) for Figma plugins, Style Dictionary or Terrazzo.");
  md.push("- `design-system/roles.json`: the choices behind the names. Change it and run `extract.mjs --rebuild`.");
  md.push("- `design-system/preview.html`: every token, a sample page built only from them, and the real site's screenshots.");
  return `${md.join("\n")}\n`;
}

/**
 * True while a DESIGN.md this skill wrote has no prose of yours yet: every section's <!-- write: --> spot
 * is still there. Until then a rebuild rewrites the whole draft, so the measured facts follow roles.json.
 */
export function untouchedDraft(text, draft) {
  if (!text.includes(MARK)) return false;
  const spots = draft.match(/^<!-- write:.*-->$/gm) ?? [];
  return spots.length > 0 && spots.every((spot) => text.includes(spot));
}

/** Replaces the front matter of an existing DESIGN.md (one this skill wrote), keeping its prose. */
export function refreshFrontMatter(text, roles, x, weightFor) {
  if (!text.startsWith("---") || !text.includes(MARK)) return null;
  const end = text.indexOf("\n---", 3);
  if (end < 0) return null;
  return `${frontMatter(roles, x, weightFor)}${text.slice(end + 4)}`;
}
