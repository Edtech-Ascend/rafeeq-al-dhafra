# Measuring without extract.mjs

Use this when the script can't run: no Node, Playwright won't install, the site blocks headless browsers, or the agent runs somewhere without a local browser. The measuring itself never changes: `scripts/collect.js` runs inside the page and returns JSON; `extract.mjs --from` turns that JSON into the same design system. Only the browser driving it changes.

Try these in order and name the one you used in DESIGN.md's Known Gaps, since it changes how much was measured.

## Contents

1. Playwright MCP
2. Chrome DevTools MCP
3. Claude in Chrome
4. The DevTools console (by hand)
5. Building from the collected JSON
6. Last resort: static CSS

## 1. Playwright MCP

Setup: `claude mcp add playwright npx @playwright/mcp@latest` (then restart the session).

For each page (start page plus 3–6 from its navigation), at 1440px:

1. `browser_navigate` to the page, then `browser_resize` to 1440×900.
2. Scroll to the bottom and back (so lazy content loads), and dismiss any cookie banner.
3. `browser_evaluate` with the contents of `scripts/collect.js` followed by `;collectDesign({ mark: false })`. Save the returned JSON to `design-system/source/raw/desktop-<page>.json`.
4. `browser_take_screenshot` of the first screen into `design-system/source/screens/`.

Then the start page at 390×844 (save as `phone-<page>.json`), and once with `browser_emulate_media` `colorScheme: "dark"` (save as `dark-home.json` only if the colours change). `browser_network_request` returns stylesheet bodies if you need the site's CSS variables.

## 2. Chrome DevTools MCP

Setup: `claude mcp add chrome-devtools --scope user npx chrome-devtools-mcp@latest`.

Same steps: `navigate_page`, `emulate` (`viewport: '1440x900x1'`, then `'390x844x3,mobile,touch'`, then `colorScheme: "dark"`), and `evaluate_script` with `scripts/collect.js` (it can run a script from a file path). `get_network_request` gives stylesheet bodies. It can't force `:hover`, so hover states will be missing: say so in Known Gaps.

## 3. Claude in Chrome

Setup: `claude --chrome`, or `/chrome` in a session. It drives the user's own browser, so sites that block headless browsers usually load.

Open the site in a new tab (never read the user's other tabs). Run `scripts/collect.js` with the JavaScript tool, then call `collectDesign({ mark: false })`, and save the result. Limits: it can't emulate a phone or dark mode (resize the window for a rough phone pass; dark mode follows the computer's setting), and it can't read stylesheets from other domains. Note both in Known Gaps.

## 4. The DevTools console (by hand)

For the user, when nothing else works:

1. Open the site in Chrome, then DevTools (⌥⌘J on a Mac, Ctrl+Shift+J on Windows).
2. Paste the whole of `scripts/collect.js` and press Enter.
3. Paste `copy(JSON.stringify(await collectDesign()))` and press Enter. The result is on the clipboard.
4. Paste it into a file, for example `desktop-home.json`, and give it to the agent. Repeat on two or three more pages, and once with DevTools' device toolbar set to 390px wide (name that file `phone-home.json`).

## 5. Building from the collected JSON

```bash
node "${CLAUDE_SKILL_DIR}/scripts/extract.mjs" --from design-system/source/raw/*.json --url https://the-site.com --out design-system
```

Files whose viewport was 600px or narrower count as phone samples, and `scheme: "dark"` ones as dark mode. The site's CSS variables, breakpoints and font files come from stylesheets, so they'll be missing unless a stylesheet was captured. Then continue from step 2 of SKILL.md (look before you name).

## 6. Last resort: static CSS

With no browser at all: download the page's HTML and each linked stylesheet into a scratch folder (curl, not a fetch tool that converts pages to Markdown) and read the CSS text for custom properties, colours, `@font-face`, `@media` and `font-size` values. This misses everything computed: what's actually used, how much, real fonts, states and screenshots. Label the result "from static CSS only" in DESIGN.md.
