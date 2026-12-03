---
name: extract-design
description: Measures a live website's design system in a real browser (colours, fonts, type scale, spacing, radii, shadows, motion, buttons and other components) and builds it into the project as DESIGN.md, CSS variables, a Tailwind theme and W3C design tokens. Use when the user gives a website and wants its look in their project, like "make it look like stripe.com", "pull the design system out of linear.app", "use this site's style, colours and fonts", or asks for a DESIGN.md or design tokens taken from a real site.
compatibility: Needs Node 18+ and Chrome, Edge or Playwright's Chromium; installs Playwright's 13 MB driver on first use. Built for Claude Code; other agents can run the same scripts.
metadata:
  author: Nuhu Shaik
  version: "1.0.0"
  homepage: https://nuhushaik.com/resources/design
---

# Extract a design system from a website

**Measure, don't describe.** A site's look is a set of numbers the browser already computed: the exact colours, sizes, spaces, radii and shadows. A script reads those numbers on real pages. You do what a script can't: look at the pages, name things by what they're for, write the rules down, wire them into the project and prove the result looks right.

`${CLAUDE_SKILL_DIR}` below is this skill's folder (Claude Code fills it in). In other agents, use the folder this file is in.

## What you'll produce

| File | What it is |
|---|---|
| `DESIGN.md` (project root) | The design system in Google's open DESIGN.md format: YAML tokens + rules in plain words. Agents read this before any UI work. |
| `design-system/tokens.css` | Every token as a CSS custom property (`--color-primary`, `--text-h1`, `--space-4`, `--radius-md`…) |
| `design-system/theme.css` | The same tokens as a Tailwind CSS v4 `@theme` |
| `design-system/design.tokens.json` | W3C Design Tokens 2025.10 (Figma plugins, Style Dictionary, Terrazzo) |
| `design-system/roles.json` | The choices behind the names: colour roles, chart colours, fonts, type, space, and the measured component recipes. Edit it, then rebuild. |
| `design-system/preview.html` | A sample page and every token, built from tokens.css and the recipes, next to screenshots of the real site |
| `design-system/source/` | `report.md` (what was measured), screenshots, the site's icons, font comparisons, raw data |

## Steps

### 1. Measure

From the project root:

```bash
node "${CLAUDE_SKILL_DIR}/scripts/extract.mjs" https://the-site.com --out design-system
```

It visits the start page and up to 7 pages its navigation links to at 1440px, then 3 at 390px, then checks dark mode. On each page it records computed styles, the site's own CSS variables, breakpoints, fonts, hover and focus states, and screenshots. It also finds the closest free fonts to any paid ones. It takes 1–3 minutes, so tell the user it's running.

- **First run:** if it says Playwright isn't installed, run the `npm install --prefix …` line it prints (once), then run it again. If it finds no browser: `npx playwright install chromium`.
- **Pages the user cares about** (pricing, docs, a product page): `--include /pricing,/docs`. More pages: `--pages 12`.
- **Blocked** by a bot check: try `--headed`. Never add stealth or bypass tricks. If it's still blocked, measure in the user's own browser (`references/browser-tools.md`).
- No Node, or not in Claude Code: `references/browser-tools.md`.

### 2. Look before you name

Read `design-system/source/report.md`. Then **look at the screenshots**: `screens/desktop-home-1.jpg` to `-4`, two other pages, two phone shots, `icons.png` and any `fonts-*.png`. The script ranks values by use; you check meaning. For each role in the report, confirm it against what you see:

- **primary** is the fill of the start page's main call to action. If the report says it's close between two colours, the site is mid-redesign: pick the one on the start page's main button and note the other in DESIGN.md.
- **text** is the body copy, **heading** the headlines, **text-muted** secondary copy. A colour that only appears in an illustration is not a UI role.
- **surface** and **surface-inverse** are real bands or panels you can point to in a screenshot.
- **chart** is the order chart series are drawn in; the first is the highlight. Drop a colour that only lives in a logo or a photo.
- **components** are the measured button, card, input, badge and nav recipes. Their colours are role names where one matched, so they follow your edits. Check the primary button against the screenshot.
- **dark** (when the site has a dark mode): open the `dark-*.jpg` shots and check each role. The summary names any role that wasn't measured in the dark and borrowed its nearest neighbour: set those from the screenshot.
- **Names are yours.** Add roles the site clearly has (`success`, `warning`, `surface-raised`), rename, or drop noise; the tokens follow on rebuild.
- **Fonts**: open `fonts-*.png`. Keep the measured winner unless a runner-up's character is clearly closer (look at a, g, R, t and the figures), and say why.

Edit `design-system/roles.json`, then rebuild:

```bash
node "${CLAUDE_SKILL_DIR}/scripts/extract.mjs" --rebuild --out design-system
```

Settle `roles.json` before step 3: until DESIGN.md has prose of yours, every rebuild rewrites the whole draft from it, so its facts stay true.

Ask the user only when the evidence is split and the choice changes the look (two candidate primaries, two very different fonts). Send one message with the evidence and your recommendation.

### 3. Write DESIGN.md

The script wrote a draft `DESIGN.md` at the project root. Its YAML front matter is generated from `roles.json`: never edit it by hand; change `roles.json` and rebuild (once you've written prose, a rebuild refreshes only the front matter). The prose is yours. Replace every `<!-- write: … -->` with what you see in the screenshots:

- Concrete, not adjectives: "headlines in weight 300 with -0.02em tracking, never bold", not "elegant type".
- Name the one bold thing the site does, and what it never does.
- Say when to use each colour, and when not to.
- Fill in Iconography & Graphics (the `draw-svg` skill reads it): line or solid, stroke weight, corners, how illustrations look.
- Keep every measured fact; correct any you've proven wrong, and say why.

`references/design-md.md` has the format and an example of good prose. Optional check: `npx @google/design.md lint DESIGN.md` (needs network; warnings about orphaned tokens are fine).

### 4. Wire it into the project

1. **Point the agent at it.** Add this to `CLAUDE.md` (create it if missing; also `AGENTS.md` if the project has one):

   ```markdown
   ## Design system
   Before any UI work, read DESIGN.md. Build only from its tokens (design-system/tokens.css, or the Tailwind theme in design-system/theme.css). Never hard-code a colour, font size, radius or shadow; if a value is missing, add a token. Check new screens against design-system/preview.html.
   ```

2. **Load the tokens:** import `tokens.css` once, globally, or `theme.css` after Tailwind v4. For shadcn/ui, Next.js fonts, CSS-in-JS or Figma, see `references/integration.md`.
3. **Load the fonts:** the free stand-ins from Google Fonts or `next/font` (`references/fonts.md`). Never embed a paid font the user hasn't licensed.
4. Don't restyle existing screens unless the user asked: this step installs the system, it doesn't apply it everywhere.
5. No UI code yet (a new repo, or only a backend)? Keep `DESIGN.md` and `design-system/`, add the pointer, and stop: the first screen built will use them.

### 5. Prove it matches

```bash
node "${CLAUDE_SKILL_DIR}/scripts/shoot.mjs" design-system/preview.html --out design-system/source/check --phone --name preview
```

Look at `preview-desktop.png` next to `screens/desktop-home-1.jpg`. The sample page should read as the same family: background, text colours, the button, card corners, the weight of the headline. If something's off, fix the token in `roles.json`, rebuild and look again (two or three rounds at most). If the user asked for a page in this style, build it from the tokens and compare it the same way, at 1440px and 390px.

### 6. Report back

Say in a few lines: what was measured (how many pages), the calls you made (the primary, the fonts and their stand-ins, anything you renamed), what's now in the project, what couldn't be measured (canvas or WebGL art, a dark mode behind a toggle), and how to use it ("ask for any page; I'll read DESIGN.md first").

## Rules

- **Learn the design, don't copy the brand.** Colours, spacing and type scales are measurements. Logos, illustrations, photos, icons and copy belong to the site: never copy them into the project, and never draw them. The output is "inspired by", not affiliated: keep that wording.
- **Fonts are licensed.** A paid font goes in only if the user owns a licence. Otherwise the free stand-in leads the stack, as the script sets it.
- **A signature colour can be a trademark.** If the user's product could be mistaken for the source (same market, same look), tell them, and suggest shifting the primary's hue.
- **Be a polite visitor.** The script reads robots.txt, honours Crawl-delay, waits between pages and stops at bot checks. Keep it that way.

## Common mistakes

| Mistake | Instead |
|---|---|
| Writing tokens from memory or a screenshot's look ("Stripe purple is #635bff") | Run the script. Brands change: memory is often a redesign behind. |
| Naming roles from the report without opening the screenshots | Every role gets checked against a screenshot before DESIGN.md. |
| Hand-editing the YAML front matter | Edit `roles.json`, run `--rebuild`. |
| Writing DESIGN.md's prose, then changing roles | Settle `roles.json` first; after the prose, only the front matter follows a rebuild. |
| Copying the site's hero art, icons or headline into the sample page | Draw your own (the `draw-svg` skill), and write your own words. |
| Applying the new tokens across the whole app unasked | Install the system; restyle screens only on request. |
| Claiming it matches without looking | Screenshot `preview.html` and compare it with the source, then say what differs. |

## Reference files

- `references/design-md.md`: the DESIGN.md format, section by section, and what good prose looks like. Read it before step 3.
- `references/integration.md`: Tailwind v4, shadcn/ui, plain CSS, Next.js, CSS-in-JS and Figma. Read it in step 4 if the project uses one of them.
- `references/fonts.md`: font licences, choosing a stand-in, loading fonts. Read it when a font is paid or the match looks wrong.
- `references/browser-tools.md`: measuring without the script (Playwright MCP, Chrome DevTools MCP, Claude in Chrome, the DevTools console). Read it when the script can't run.
