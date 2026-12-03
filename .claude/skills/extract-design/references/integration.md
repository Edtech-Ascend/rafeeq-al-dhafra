# Wiring the design system into a project

Pick the section for the project's stack. In every case: tokens load once, globally; components use the tokens' names, never raw values; DESIGN.md is linked from CLAUDE.md (see SKILL.md, step 4).

## Contents

1. Plain CSS or any framework
2. Tailwind CSS v4
3. shadcn/ui
4. Next.js fonts
5. Dark mode
6. Other platforms (CSS-in-JS, native apps, Figma)

## 1. Plain CSS or any framework

Import `design-system/tokens.css` before your own styles:

```css
@import "./design-system/tokens.css";

body {
  background: var(--color-background);
  color: var(--color-text);
  font: var(--text-body--font-weight) var(--text-body)/var(--text-body--line-height) var(--font-sans);
}
h1 { font-size: var(--text-h1); line-height: var(--text-h1--line-height); letter-spacing: var(--text-h1--letter-spacing); font-weight: var(--text-h1--font-weight); color: var(--color-heading, var(--color-text)); }
.button-primary { background: var(--color-primary); color: var(--color-primary-foreground); border-radius: var(--radius-md); }
```

Spacing tokens are `--space-<n>` where n × 4 = pixels (`--space-4` is 16px).

## 2. Tailwind CSS v4

In the main CSS file, after Tailwind:

```css
@import "tailwindcss";
@import "./design-system/theme.css";
```

Then the tokens are classes: `bg-background`, `bg-primary`, `text-primary-foreground`, `text-heading`, `text-text-muted`, `border-border`, `font-sans`, `text-h1` (size, line height, tracking and weight together), `rounded-md`, `shadow-md`, `max-w-page`, `ease-standard`.

- `theme.css` uses `@theme static`, so every variable is in the CSS even if no class uses it.
- To stop anyone reaching for Tailwind's default palette (`bg-blue-500`), add `--color-*: initial;` as the first line inside `@theme`. Do this in new projects; in an existing one, only if the user agrees (it removes every default colour class).
- The site's breakpoints are in a commented block at the end of `theme.css`. Switch to them only in a new project.
- Tailwind v3 projects: put the values in `tailwind.config.js` under `theme.extend` (colors, fontFamily, fontSize as `[size, { lineHeight, letterSpacing, fontWeight }]`, borderRadius, boxShadow), reading them from `design.tokens.json`.

## 3. shadcn/ui

shadcn components read their own CSS variables (in `globals.css`, under `:root` and `.dark`). Map the roles onto them, so every existing component takes the new look:

| shadcn variable | Set it to |
|---|---|
| `--background` | `var(--color-background)` |
| `--foreground` | `var(--color-text)` (headings can use `--color-heading` on top) |
| `--card` / `--card-foreground` | the card fill measured in DESIGN.md's Components (often `--color-background` or `--color-surface`) / `var(--color-text)` |
| `--popover` / `--popover-foreground` | `var(--color-background)` / `var(--color-text)` |
| `--primary` / `--primary-foreground` | `var(--color-primary)` / `var(--color-primary-foreground)` |
| `--secondary` / `--secondary-foreground` | `var(--color-surface)` / `var(--color-heading, var(--color-text))` |
| `--muted` / `--muted-foreground` | `var(--color-surface)` / `var(--color-text-muted)` |
| `--accent` / `--accent-foreground` | `var(--color-surface)` / `var(--color-heading, var(--color-text))` (shadcn's "accent" is a hover fill, not a brand accent) |
| `--destructive` | a red from the palette if the site has one; otherwise keep shadcn's |
| `--border` / `--input` | `var(--color-border)` / `var(--color-border-strong, var(--color-border))` |
| `--ring` | `var(--color-focus, var(--color-primary))` |
| `--chart-1` … `--chart-5` | the chart colours listed in DESIGN.md, in order |
| `--radius` | `var(--radius-md)` |

Import `tokens.css` before `globals.css` (or paste the values in). If shadcn's `@theme inline` block already maps `--color-primary: var(--primary)`, don't also import `theme.css`'s colours: it would point the classes at two different variables. In that case import `tokens.css` only, and add the extra roles (heading, surface-inverse…) to `@theme inline` by hand.

## 4. Next.js fonts

`next/font` renames families, so point the token at its CSS variable instead of the family name:

```tsx
// app/layout.tsx
import { Archivo } from "next/font/google"; // the stand-in named in DESIGN.md
const sans = Archivo({ subsets: ["latin"], variable: "--font-stand-in" });
// <html className={sans.variable}>
```

```css
/* after tokens.css */
:root { --font-sans: var(--font-stand-in), ui-sans-serif, system-ui, sans-serif; }
```

Load only the weights the type tokens use (they're in DESIGN.md's Typography table). Without Next.js, use the Google Fonts `<link>` from `preview.html`'s `<head>`, or Fontsource packages.

## 5. Dark mode

Only if the site has one (DESIGN.md's Colors section says so). `tokens.css` and `theme.css` switch with the system setting and with `data-theme="dark"` on `<html>`. For a class-based toggle in Tailwind v4:

```css
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));
```

Never invent a dark theme the site doesn't ship. If the user wants one, design it as a new task, from the same palette.

## 6. Other platforms

- **CSS-in-JS** (styled-components, Emotion, vanilla-extract): import `design.tokens.json` and read `$value`s, or keep using the CSS variables (`var(--color-primary)`), which works in every CSS-in-JS library.
- **Native apps** (Swift, Kotlin, React Native) and other build pipelines: `design.tokens.json` is W3C DTCG 2025.10. Style Dictionary and Terrazzo turn it into platform code. Dark mode is in `design.dark.tokens.json`, with the same names.
- **Figma**: token plugins that read the DTCG format (such as Tokens Studio) import `design.tokens.json` as variables.
