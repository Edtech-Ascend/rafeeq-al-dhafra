# Fonts: licences, stand-ins and loading

## Contents

1. Is the font free?
2. Choosing a stand-in
3. Loading fonts
4. When the user owns the real font

## 1. Is the font free?

The report gives each family a source. As a rule:

- **Free to use:** fonts under the SIL Open Font License (almost everything on Google Fonts: Inter, Geist, Source Code Pro, Archivo…), and system fonts (Helvetica, San Francisco, Segoe UI), which are free but render differently on every computer and can't be embedded.
- **Paid:** fonts from foundries (Klim's Söhne, Commercial Type, Grilli Type's GT families, Pangram Pangram, Dinamo's ABC fonts), from Adobe Fonts (Typekit) and from Monotype. A site's licence covers that site only. Copying its font files into another project is not allowed, even though the browser downloaded them.
- **Self-hosted, unknown:** search the family name. If it's not on Google Fonts and has a foundry page, treat it as paid.
- **A free font under another name:** sites self-host free fonts under their own names (`GeistSans`, `InterVariable`, `SourceCodePro`, `__Inter_a1b2c3`). The script recognises the common ones and loads the real family; if the report calls a font paid and its name contains a Google Fonts family, check fonts.google.com and, if it's there, set `fonts.<role>` in `roles.json` to that family (`free: true`, no `weights`).

San Francisco (SF Pro) is free on Apple devices, but its licence forbids using it as a web font: list it in a stack, never embed it.

## 2. Choosing a stand-in

The script measures the paid font where the site loads it, then measures up to 18 free fonts of the same kind at every weight. It compares three things: how wide a line sets, how thick the stems are, and the x-height. It picks the closest family and a weight for each weight the site uses. Variable fonts often don't line up by number: Söhne at 300 reads like most fonts at 400, and the weight map handles that. `screens/fonts-<family>.png` shows the original on top and the top three matches under it.

Numbers miss character, so look at the sheet:

- **a, g, R, t, y and the figures**: single- or double-storey a and g; the R's leg; flat or angled ends on t and y; the shape of 1, 4 and 7.
- **Geometric or grotesque**: round, compass-drawn shapes (Figtree, DM Sans) against the slightly squarer shapes of a grotesque (Archivo, Inter, Söhne).
- **Width**: a stand-in that's too wide reflows every line; one within 3% keeps layouts intact.

If a runner-up has clearly closer character and a similar width, choose it: set `fonts.<role>.standIn`, `load` and `stack` in `roles.json`, and copy its weight map from `source/report.md`. Then rebuild, and record the choice in DESIGN.md.

Good free stand-ins to try by eye when the script couldn't measure (offline):

| Paid | Free to try |
|---|---|
| Söhne, Akzidenz-Grotesk, Neue Haas Grotesk, Helvetica Now, Suisse Int'l | Archivo, Inter, Inter Tight, Geist |
| Graphik, Circular, Proxima Nova, GT Walsheim | Figtree, DM Sans, Plus Jakarta Sans |
| GT America, Founders Grotesk, National 2 | Inter Tight, Hanken Grotesk |
| Tiempos, Publico, Lyon, GT Alpina | Newsreader, Source Serif 4, Literata |
| Canela, Domaine, GT Super | Fraunces, Playfair Display, Cormorant Garamond |
| Söhne Mono, Berkeley Mono, SF Mono, GT America Mono | JetBrains Mono, IBM Plex Mono, Geist Mono, Fira Code |

## 3. Loading fonts

- **Next.js:** `next/font/google` with a `variable`, and point `--font-sans` at it (see `integration.md`).
- **Any site:** the Google Fonts `<link>` in `preview.html`'s `<head>` loads the stand-ins at weights 300–800. Trim the weights to those DESIGN.md's type table uses.
- **Self-hosting:** Fontsource packages (`@fontsource-variable/<family>`), or download the files from Google Fonts. All are OFL, so self-hosting is allowed.
- Keep `font-display: swap`, and for a near-zero layout shift add a fallback `@font-face` with `size-adjust` tuned to the stand-in. Optional.

## 4. When the user owns the real font

If the user has a licence (they bought it, or it's their own site), use the real font:

1. Put the licensed files in the project and declare them with `@font-face` (the family name the licence allows).
2. In `roles.json`, put the real family first in `fonts.<role>.stack`, delete `weights` (the map was only for the stand-in), and set `paid` to false.
3. Rebuild, and update DESIGN.md's Typography section.
