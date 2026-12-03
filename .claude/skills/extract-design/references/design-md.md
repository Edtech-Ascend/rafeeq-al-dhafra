# DESIGN.md: the format and how to write it

DESIGN.md is Google's open format for describing a design system to AI agents (introduced with Stitch in March 2026, open-sourced in April 2026 at github.com/google-labs-code/design.md; version `alpha`). One file holds both: machine-readable tokens in YAML front matter, and the reasons and rules in prose. Tokens give an agent exact values; prose tells it why they exist and how to apply them. Google's own summary: the quality of what an agent builds depends less on the precision of the values than on how clearly the intent is described.

## Contents

1. The front matter (generated: don't hand-edit)
2. The sections, in order
3. Writing the prose: what good looks like
4. Checking it

## 1. The front matter

`extract.mjs` writes it from `design-system/roles.json` and refreshes it on `--rebuild`. To change a value or a name, edit `roles.json` and rebuild. For reference, the format's only keys:

```yaml
version: alpha
name: <string>
description: <string>
colors:        # <name>: "#hex" (any CSS colour works; hex is the default)
typography:    # <name>: { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing }
rounded:       # <name>: 8px
spacing:       # <name>: 16px
components:    # <name>: { backgroundColor, textColor, typography, rounded, padding, size, height, width }
```

- References use `{colors.primary}`, `{typography.body}`, `{rounded.md}`.
- Hover and pressed states are their own components: `button-primary-hover`.
- Shadows, motion and breakpoints have no keys in the format. They live in prose (and in tokens.css), because unknown YAML keys trigger linter warnings.

## 2. The sections, in order

The format requires these `##` sections in this order (leave one out if it doesn't apply): **Overview · Colors · Typography · Layout · Elevation & Depth · Shapes · Components · Do's and Don'ts**. Extra sections are allowed and kept; the draft adds **Motion · Iconography & Graphics · Responsive Behavior · Known Gaps · Files** after them.

## 3. Writing the prose

The draft already states every measured fact. Your job is the part only eyes can do: what it feels like, what makes it recognisable, and the rules that keep new screens on-brand. Work from the screenshots in `design-system/source/screens/`, never from memory of the brand.

**Rules for every sentence**
- A specific reference beats an adjective. "Headlines at weight 300 with -0.02em tracking, never bold" tells an agent exactly what to do; "elegant typography" tells it nothing.
- Name the token next to the claim: "`{colors.primary}` only on the one main action per screen".
- Say what the site never does. Agents add things; a "don't" stops them.
- Keep it short. A rule an agent can follow in one read beats a paragraph.

**Overview** (3–5 sentences): light or dark, airy or dense, sharp or soft, quiet or loud; the one bold thing; what it's for. Example, for an invented brand:

> A quiet, paper-white interface where almost everything is near-black text on white, so the single coral button is unmissable. Generous space (sections breathe at 128px) and one large, light headline per screen carry the tone. Depth is barely there: hairline borders, no gradients, one soft shadow for things that float. The bold thing is scale: the hero headline is 72px against 16px body copy.

**Colors**: for each role, when to use it and when not to: "`{colors.surface}` for panels that group content, never as a page background"; "`{colors.text-muted}` for captions and metadata only, it fails AA for body copy".

**Typography**: the principles you can see: weight habits (light at large sizes?), tracking (tight on headlines?), case (sentence case? small caps eyebrows?), line length, numerals. If a stand-in replaces a paid font, keep the measured note on the weight map.

**Layout**: how much whitespace, how sections are separated (bands of colour? hairlines? space alone?), alignment (left-aligned text, centred heroes?), grid habits.

**Elevation & Depth**: what lifts (menus, dialogs, cards on hover?) and what stays flat.

**Components**: the signature components you can point to in a screenshot (a pricing table, a logo wall, a code card) and how to build each from tokens. The draft lists the measured buttons, inputs, cards, badges and links; keep the useful ones and give each variant a purpose ("outline: secondary actions next to a primary").

**Do's and Don'ts**: 4–8 of each, specific to this system. Keep the draft's rules about tokens, the brand's assets and paid fonts.

**Iconography & Graphics** (the `draw-svg` skill reads this): line or solid icons, the stroke at 24px, caps and joins, corner roundness, colour habits; the illustration style (flat, gradient, isometric, line, 3D, photo); how graphics sit on the page; what to avoid. Describe what you see in `icons.png` and the screenshots: never copy the site's art.

**Known Gaps**: anything you couldn't see or confirm (a dark mode behind a toggle, WebGL art, states that never appeared).

## 4. Checking it

- Every `<!-- write: … -->` is gone, and nothing in the prose contradicts the tokens.
- Each section reads as instructions an agent could follow without seeing the site.
- Optional: `npx @google/design.md lint DESIGN.md`. Errors (broken references, duplicate keys) must be fixed. Warnings are information: `orphaned-tokens` is fine (text, border and chart colours aren't used by a component), and a `contrast-ratio` warning is the site's own choice (often muted text). Keep the value, and say in Do's and Don'ts where it may be used (large or secondary text only).
