---
name: ship-update
description: The Ascend release routine for any web platform. Use after making any code change, before saying it is done, and when asked to deploy, merge or go live.
metadata:
  origin: Ascend (edtech-ascend/ascend-robots)
---

# Ship an update

Every change goes through the same path. Do not skip steps, and do not report "done" before step 6.

## 1. Branch and pull request
- Work on a feature branch. Open a pull request with a short, plain description of what changed for the user.
- Watch the pull request: fix every failing check and answer every review comment until it is green.

## 2. Keep the app's help in step
- If the app has an in-app Help or step-by-step guide, add or update the topic for the new feature in the same pull request.
- If there are PDF or document guides, update them too so the app and the documents say the same thing.

## 3. Automated tests
- Run the project's own tests and build (read README, CLAUDE.md and `.github/workflows/` to find the exact commands).
- If the project has an end-to-end script, run it. If it has none, add a small Playwright script that opens every screen.

## 4. Whole-site test
- Test the WHOLE site, not only the changed part: every screen, every main flow, sign-in and sign-out, phone (375px), tablet (768px) and desktop (1440px), console errors and failed network requests.
- Use the `browser-qa` skill if it is installed. Use the preview link from the pull request when there is one.
- Read-only on the live site: never press commands that move real devices, send real messages, take payments or delete real data. Use preview channels and test accounts for anything that writes.
- Keep screenshots as evidence. Redact names, emails, keys and tokens.

## 5. Go live
- When step 3 and step 4 pass and every GitHub check is green, merge to the main branch and let the deploy run. You do not need to wait for the owner.
- Watch the deploy until it finishes, then open the live site once to confirm it loads.
- If anything fails, do not go live. Fix it, or tell the owner exactly what is failing and why.

## 6. Tell the owner
- One short message: what changed, the pull request link, the test result (passed or what failed), and whether it is live.
- Then the owner's numbered steps, if any (follow `ascend-house-rules`): for example update a program on a device, reconnect, or press Redeploy in a server panel.
