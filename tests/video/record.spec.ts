import { test, type Browser, type Page } from "@playwright/test";
const OUT = "/tmp/claude-0/-home-claude/920499b7-eb61-5334-8367-66156d1b14e7/scratchpad/video";
const size = { width: 390, height: 844 };
const pause = (p: Page, ms = 1500) => p.waitForTimeout(ms);
async function signedIn(browser: Browser, role: "visitor" | "provider") {
  const c = await browser.newContext({ viewport: size });
  const p = await c.newPage();
  await p.goto("/demo");
  await p.getByTestId(`demo-${role}`).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/demo"));
  const state = await c.storageState();
  await c.close();
  return browser.newContext({ viewport: size, storageState: state, recordVideo: { dir: `${OUT}/${role}`, size } });
}
async function glide(p: Page, to: number) {
  await p.evaluate(async (y) => { window.scrollTo({ top: y, behavior: "smooth" }); await new Promise((r) => setTimeout(r, 900)); }, to);
}
test("record", async ({ browser }) => {
  const vc = await signedIn(browser, "visitor");
  const v = await vc.newPage();
  await v.goto("/demo"); await pause(v, 2500);
  await glide(v, 500); await pause(v, 2000);
  await v.getByRole("link", { name: /Book an experience/ }).first().click();
  await v.waitForURL(/places\/4/); await pause(v, 1200);
  const card = v.getByTestId("experience").first();
  await card.scrollIntoViewIfNeeded(); await pause(v, 1500);
  await card.locator("label.slot-chip").nth(1).click(); await pause(v, 800);
  await card.locator("input[name=people]").fill("2"); await pause(v, 800);
  await card.getByTestId("book").click();
  await v.waitForURL(/tickets/); await pause(v, 3500);
  const ticket = v.url();
  await glide(v, 400); await pause(v, 1500);
  await v.goto("/sos"); await pause(v, 1500);
  await v.getByRole("button", { name: /Lost or stuck in the desert/ }).click(); await pause(v, 1200);
  await v.getByTestId("situation").scrollIntoViewIfNeeded(); await pause(v, 3000);
  await vc.close();

  const oc = await signedIn(browser, "provider");
  const o = await oc.newPage();
  await o.goto("/bookings"); await pause(o, 2500);
  await o.goto(ticket); await pause(o, 2000);
  await o.getByTestId("checkin").click(); await pause(o, 3000);
  await o.goto("/places/4#experiences"); await pause(o, 3000);
  await oc.close();
});
