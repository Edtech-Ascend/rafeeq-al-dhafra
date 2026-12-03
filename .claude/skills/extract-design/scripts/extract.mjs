#!/usr/bin/env node
// Measures a website's design system and writes it into your project.
//
//   node extract.mjs <url> [--out design-system] [--pages 8] [--phone 3] [--no-dark] [--delay 1200] [--headed]
//                    [--include /pricing,/blog] [--no-font-match] [--design-md DESIGN.md]
//       Visit the site, measure it, and write DESIGN.md plus tokens.css, theme.css, design.tokens.json,
//       roles.json, preview.html and source/ (report, screenshots, raw measurements) in --out.
//   node extract.mjs --rebuild [--out design-system]
//       After editing roles.json: regenerate tokens.css, theme.css, tokens.json and preview.html from it,
//       and DESIGN.md (all of it until you've written its prose; after that only its front matter).
//   node extract.mjs --from a.json [b.json …] --url <url> [--out design-system]
//       Build from collect.js results gathered with another browser tool or the DevTools console.
//   node extract.mjs --check
//       Check that Node, Playwright and a browser are ready.
//
// Needs Node 18+, Playwright (playwright or playwright-core) and Chrome, Edge or Playwright's Chromium.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { analyze } from "./lib/analyze.mjs";
import { launch, loadPlaywright } from "./lib/browser.mjs";
import { crawl } from "./lib/crawl.mjs";
import { emptyCss } from "./lib/css.mjs";
import { designMd, refreshFrontMatter, untouchedDraft } from "./lib/designmd.mjs";
import { componentsFrom, contrastChecks, darkTokensJson, previewHtml, reportMd, rolesFrom, themeCss, tokensCss, tokensJson, weightOf } from "./lib/emit.mjs";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const option = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback;
};
const values = (name) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return [];
  const out = [];
  for (let j = i + 1; j < argv.length && !argv[j].startsWith("--"); j++) out.push(argv[j]);
  return out;
};
const out = resolve(option("out", "design-system"));
const source = join(out, "source");
const designFile = resolve(option("design-md", "DESIGN.md"));
const say = (line = "") => process.stdout.write(`${line}\n`);

function write(file, text) {
  writeFileSync(file, text);
  return file;
}

function emit(x, roles, { rebuild = false } = {}) {
  const weightFor = (t) => weightOf(roles, t);
  const written = [
    write(join(out, "tokens.css"), tokensCss(roles, x)),
    write(join(out, "theme.css"), themeCss(roles, x)),
    write(join(out, "design.tokens.json"), tokensJson(roles, x)),
    write(join(out, "preview.html"), previewHtml(roles, x, { screens: x.files.screens, iconsFile: x.files.icons, outDir: out })),
  ];
  const dark = darkTokensJson(roles);
  if (dark) written.push(write(join(out, "design.dark.tokens.json"), dark));
  else rmSync(join(out, "design.dark.tokens.json"), { force: true });
  // DESIGN.md: rewritten whole until you've written prose in it (every <!-- write: --> spot still there);
  // after that only its front matter is refreshed, never your prose.
  const draft = designMd(roles, x, weightFor);
  const current = existsSync(designFile) ? readFileSync(designFile, "utf8") : null;
  if (current === null || untouchedDraft(current, draft)) written.push(write(designFile, draft));
  else {
    const refreshed = refreshFrontMatter(current, roles, x, weightFor);
    if (refreshed) written.push(write(designFile, refreshed));
    else if (!rebuild) {
      written.push(write(join(out, "DESIGN.draft.md"), draft));
      say(`${relative(process.cwd(), designFile)} already exists and wasn't written by this skill, so the new draft is in ${relative(process.cwd(), join(out, "DESIGN.draft.md"))}: merge what you need.`);
    }
  }
  return written;
}

function summary(x, roles, written) {
  const pages = x.site.pages.filter((p) => p.ok);
  say(`Measured ${x.site.host}: ${pages.length} page visits, ${x.css.sheets} stylesheets.`);
  say("");
  say("Colour roles (first guess):");
  for (const [role, hex] of Object.entries(roles.colors)) say(`  ${role.padEnd(20)} ${hex}   ${x.colors.evidence[role] ?? ""}`);
  if (roles.dark) say(`  dark mode: ${Object.keys(roles.dark).length} roles`);
  say("");
  say(`Fonts: ${Object.entries(roles.fonts).map(([key, f]) => `${key} = ${f.paid ? `${f.family} (paid) → ${f.standIn}${f.weights ? `, weights ${Object.entries(f.weights).map(([a, b]) => `${a}→${b}`).join(" ")}` : ""}${f.match ? " (measured match)" : " (by name)"}` : `${f.family} (free)`}`).join("; ") || "none found"}`);
  say(`Type: ${Object.entries(roles.text).map(([name, t]) => `${name} ${t.size}px`).join(", ")}`);
  say(`Space: ${roles.space.base}px grid · ${roles.space.scale.join(", ")}`);
  say(`Radius: ${Object.entries(roles.radius).map(([n, v]) => `${n} ${v === 9999 ? "full" : `${v}px`}`).join(", ") || "none"} · Shadows: ${Object.keys(roles.shadow).length}`);
  say(`Icons: ${x.icons.count ? `${x.icons.count}, ${x.icons.style ?? x.icons.kind}${x.icons.style === "line" ? ` with ${x.icons.lineAt24}px lines at 24px` : ""}${x.icons.drawnAsFills > 0.5 ? " (drawn as filled outlines)" : ""}${x.icons.cap ? `, ${x.icons.cap} caps, ${x.icons.join} joins` : ""}` : "none found"}`);
  // Only a real tie: both candidates are on buttons, and the first is the primary that was picked.
  const [first, runnerUp] = x.colors.primaryCandidates ?? [];
  if (first && runnerUp && first.hex === roles.colors.primary && runnerUp.onStart + runnerUp.acrossPages > 0 && runnerUp.score > first.score * 0.6) say(`Primary is close between ${first.hex} and ${runnerUp.hex}: check the start page's main button in the screenshot.`);
  const warnings = contrastChecks(roles);
  if (warnings.length) { say(""); say("Contrast to check:"); for (const w of warnings) say(`  ${w}`); }
  if (x.notes.length) { say(""); say("Notes:"); for (const note of x.notes) say(`  - ${note}`); }
  say("");
  say("Wrote:");
  for (const file of [...written, join(out, "roles.json"), join(source, "report.md")]) say(`  ${file}`);
  say(`  ${x.files.screens.length} screenshots in ${join(source, "screens")}`);
  say("");
  say("Next: read source/report.md, look at the screenshots, fix roles.json and run --rebuild, then write DESIGN.md's prose (the <!-- write: --> spots).");
}

async function main() {
  if (flag("help") || flag("h") || !argv.length) {
    const lines = readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1);
    say(lines.slice(0, lines.findIndex((line) => !line.startsWith("//"))).map((line) => line.replace(/^\/\/ ?/, "")).join("\n"));
    return;
  }

  if (flag("check")) {
    const [major] = process.versions.node.split(".").map(Number);
    say(`Node ${process.versions.node}${major < 18 ? "  (too old: install Node 18 or newer)" : ""}`);
    const { chromium } = await loadPlaywright();
    say("Playwright: found");
    const browser = await launch(chromium);
    say(`Browser: ${browser.version()}`);
    await browser.close();
    say("Ready.");
    return;
  }

  if (flag("rebuild")) {
    const x = JSON.parse(readFileSync(join(source, "extraction.json"), "utf8"));
    const roles = JSON.parse(readFileSync(join(out, "roles.json"), "utf8"));
    roles.components ??= componentsFrom(x, roles.colors);
    roles.chart ??= [];
    const written = emit(x, roles, { rebuild: true });
    say(`Rebuilt from ${join(out, "roles.json")}:`);
    for (const file of written) say(`  ${file}`);
    const warnings = contrastChecks(roles);
    if (warnings.length) { say("Contrast to check:"); for (const w of warnings) say(`  ${w}`); }
    return;
  }

  mkdirSync(source, { recursive: true });
  let result;
  let url;
  if (flag("from")) {
    url = option("url");
    if (!url) throw new Error("--from needs --url <the site's address>, for naming and the report.");
    const samples = values("from").map((file) => {
      const sample = JSON.parse(readFileSync(file, "utf8"));
      sample.label = sample.scheme === "dark" ? "dark" : sample.viewport?.w <= 600 ? "phone" : "desktop";
      return sample;
    });
    // The first desktop file is the start page, the reference the analysis counts double.
    const first = samples.find((s) => s.label === "desktop");
    if (first) first.start = true;
    result = { samples, css: emptyCss(), visited: samples.map((s) => ({ url: s.url, label: s.label, ok: true, title: s.title })), screens: [], iconsFile: null, notes: ["Built from collect.js results gathered elsewhere: no stylesheet text, so the site's CSS variables, breakpoints and font files aren't included. Add screenshots by hand if you can."] };
  } else {
    url = argv.find((arg) => /^https?:\/\//i.test(arg)) ?? argv.find((arg) => !arg.startsWith("--") && /\.[a-z]{2,}/i.test(arg));
    if (!url) throw new Error("Give the site's address, e.g. node extract.mjs https://stripe.com");
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    result = await crawl(url, {
      out: source,
      pages: Math.min(20, Math.max(1, Number(option("pages", 8)))),
      phone: Math.max(0, Number(option("phone", 3))),
      dark: !flag("no-dark"),
      delay: Math.max(500, Number(option("delay", 1200))),
      headed: flag("headed"),
      matchFonts: !flag("no-font-match"),
      include: (option("include", "") || "").split(",").map((p) => p.trim()).filter(Boolean),
      log: (line) => process.stderr.write(`${line}\n`),
    });
  }

  const x = analyze({ startUrl: url, ...result });
  write(join(source, "extraction.json"), `${JSON.stringify(x, null, 2)}\n`);
  write(join(source, "report.md"), reportMd(x, rolesFrom(x), out));
  const rolesFile = join(out, "roles.json");
  if (existsSync(rolesFile)) renameSync(rolesFile, join(out, "roles.previous.json"));
  const roles = rolesFrom(x);
  write(rolesFile, `${JSON.stringify(roles, null, 2)}\n`);
  const written = emit(x, roles);
  summary(x, roles, written);
}

main().catch((error) => {
  process.stderr.write(`\n${error.message}\n`);
  process.exitCode = error.code === "NO_PLAYWRIGHT" || error.code === "NO_BROWSER" ? 2 : 1;
});
