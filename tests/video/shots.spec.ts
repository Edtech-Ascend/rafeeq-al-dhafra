import { test } from "@playwright/test";
const O = "public/demo";
test("shots", async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  await p.goto("/language"); await p.getByRole("button", { name: "العربية" }).click();
  await p.goto("/demo"); await p.getByTestId("demo-visitor").click(); await p.waitForURL(/map/);
  for (const [path, name] of [["/", "ar-home"], ["/places/1", "ar-place"], ["/help", "ar-help"], ["/sos", "ar-sos"], ["/talk", "ar-talk"]]) {
    await p.goto(path); await p.waitForTimeout(800);
    await p.screenshot({ path: `${O}/${name}.png` });
  }
});
