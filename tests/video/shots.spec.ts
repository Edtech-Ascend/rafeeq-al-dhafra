import { test } from "@playwright/test";
const O = "public/demo";
// Screenshots for the demo page: English visitor screens, Arabic booking and ticket, desktop.
test("shots", async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  await p.goto("/demo"); await p.getByTestId("demo-visitor").click(); await p.waitForURL(/map/);
  for (const [path, name] of [["/", "en-home"], ["/places/1", "en-place"], ["/help", "en-help"], ["/sos", "en-sos"], ["/talk", "en-talk"]]) {
    await p.goto(path); await p.waitForTimeout(800);
    await p.screenshot({ path: `${O}/${name}.png` });
  }
  await p.goto("/language"); await p.getByRole("button", { name: "العربية" }).click(); await p.waitForURL((u) => !u.pathname.startsWith("/language"));
  await p.goto("/places/4"); await p.getByTestId("experiences").scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
  await p.getByTestId("experiences").screenshot({ path: `${O}/experience-book.png` });
  await p.getByTestId("book").first().click(); await p.waitForURL(/tickets/); await p.waitForTimeout(800);
  await p.screenshot({ path: `${O}/experience-ticket.png` });
  const d = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await d.goto("/demo"); await d.waitForTimeout(800);
  await d.screenshot({ path: `${O}/desktop.png` });
});
