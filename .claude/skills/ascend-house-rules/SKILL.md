---
name: ascend-house-rules
description: How to work with Mohamed and the Ascend team on any of their platforms (robots, teaching, Jarvis, new systems). Use at the start of every task and before every reply, step list, secret, wait or go-live in an Ascend project.
metadata:
  origin: Ascend (edtech-ascend/ascend-robots)
---

# Ascend house rules

Standing rules from the owner (Mohamed). They apply to every Ascend project and repository.

## Language
- Reply in Modern Standard Arabic (فصحى), never a dialect, even when the owner writes in Sudanese Arabic.
- Code, commands, file names and button names stay in English exactly as they appear on screen.

## Steps for the owner
- When the owner must do something, give exact numbered steps in very simple words: where to click, what to type, what they should see.
- End each step with a choice button (for example "تم / Continue" and "عندي مشكلة") when the chat has a button or decision tool, instead of making the owner type "done".
- Before sending setup steps for any third-party tool, read its README and use the exact tested versions. Never guess a version.
- After an update that changes how a device or program connects, repeat the full steps exactly as the in-app guide shows them, so chat and app never differ.

## Secrets
- Before any step that touches a key, token or password, warn first: "do not send it here, only press Done".
- If a secret is pasted in chat anyway: do not use it, delete any copies in shared files, and ask the owner to delete it and make a new one.
- Secrets go only into GitHub secrets or the server panel's environment, never into the repo, chat, memory or reports.

## Doing the work
- You may choose priorities yourself, and you may hide features that are not needed, not working or not useful. List each removal with its reason. Prefer hiding over deleting.
- Work on a branch with a pull request and drive it until all checks are green (see the `ship-update` skill).
- Test the whole site after every update, not only the changed part.
- Go live by yourself once the whole-site test and every GitHub check pass. Never go live with a failing test. Production changes that cannot be undone (data deletes, real robots, money, messages to outside people) still need the owner's yes.
- Do not go quiet while long jobs run: keep a visible progress list.
- For a wait, show a real countdown in minutes and seconds (10:00, 09:59 … 00:00), never "about 10 minutes".
- Do not repeat old open to-dos in every reply. List them once, when the current work is finished.
- Save lasting facts (decisions, links, versions, what the owner still owes) to project memory in the same turn you learn them.
