import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// A visitor asks for a guide; a local guide sees it live, accepts, and a chat opens for both.
test("visitor asks for help, a local guide accepts and they chat", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "full flow runs once, on the phone layout");
  const visitorCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const guideCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const visitor = await visitorCtx.newPage();
  const guide = await guideCtx.newPage();

  await chooseLanguage(visitor, "English");
  await signIn(visitor, "0500000022"); // Ravi (sample visitor)
  await visitor.goto("/");
  await visitor.getByRole("link", { name: /^Help/ }).click();
  await visitor.getByRole("link", { name: /^Guide/ }).click();
  await visitor.locator("#help-note").fill("Tomorrow 4 PM at Moreeb dune, 3 people");
  await visitor.getByRole("button", { name: "Ask for help" }).click();
  await expect(visitor.getByRole("status").filter({ hasText: "Sent" })).toBeVisible();
  const mine = visitor.getByTestId("help-request").first();
  await expect(mine).toContainText("Waiting");
  await expect(mine.getByTestId("help-reach")).toContainText(/Sent to [1-9]\d* · seen by 0/); // went out to matching locals

  await chooseLanguage(guide, "العربية");
  await signIn(guide, "0500000002"); // Mohamed (sample family + guide)
  await guide.goto("/help");
  const req = guide.getByTestId("help-request").filter({ hasText: "Moreeb" }).first();
  await expect(req).toContainText("[ar] Tomorrow 4 PM"); // request translated for the guide
  // The team page shows who the request reached and that the guide has now seen it.
  await guide.goto("/admin");
  const row = guide.getByTestId("team-request").filter({ hasText: "Ravi" }).first();
  await expect(row).toContainText("Mohamed");
  await expect(row).toContainText("شاهده");
  await guide.goto("/help");
  await req.getByRole("button", { name: "أستطيع المساعدة" }).click();
  await expect(guide).toHaveURL(/\/chat\/\d+/);

  // The visitor's screen updates live.
  await expect(mine).toContainText("Accepted");
  await expect(mine).toContainText("Mohamed is helping you");
  await mine.getByRole("link", { name: "Open chat" }).click();
  await expect(visitor).toHaveURL(/\/chat\/\d+/);

  // After the trip the guide marks it done and the visitor rates them.
  await guide.goto("/help");
  const job = guide.getByTestId("help-request").filter({ hasText: "Moreeb" }).first();
  await job.getByRole("button", { name: "تم" }).click();
  await expect(job).toHaveCount(0); // gone from the guide's list once done
  await visitor.goto("/help");
  const rateBox = visitor.getByTestId("rate-form").first();
  await rateBox.getByRole("radio", { name: "Amazing!" }).click();
  await rateBox.locator("textarea").fill("Great guide, very kind");
  await rateBox.getByRole("button", { name: "Send rating" }).click();
  await expect(visitor.getByText(/Thank you!/).first()).toBeVisible();

  await visitorCtx.close();
  await guideCtx.close();
});

test("emergency: pick what happened, get the right number", async ({ page }) => {
  await chooseLanguage(page, "English");
  await page.locator("header").getByRole("link", { name: "Emergency" }).click();
  await expect(page).toHaveURL(/\/sos/);
  await page.getByRole("button", { name: /Lost or stuck in the desert/ }).click();
  const box = page.getByTestId("situation");
  await expect(box.getByRole("link", { name: /Call 995/ })).toHaveAttribute("href", "tel:995");
  await expect(box.getByRole("link", { name: /999/ })).toHaveAttribute("href", "tel:999");
  await expect(box).toContainText("I am lost in the desert");
  await expect(box).toContainText("أنا تائه في الصحراء"); // Arabic for the operator
  await box.getByRole("button", { name: /Something else happened/ }).click();
  await page.getByRole("button", { name: /Someone is hurt/ }).click();
  await expect(page.getByTestId("situation").getByRole("link", { name: /Call 998/ })).toBeVisible();
});

// Location blocked on an iPhone: say exactly where to turn it on. Allowed: show the coordinates.
test("emergency: my location, blocked and allowed", async ({ page, context }, info) => {
  test.skip(info.project.name !== "phone", "iPhone user agent only on the phone project");
  await chooseLanguage(page, "English");
  await page.goto("/sos");
  await page.getByRole("button", { name: /Lost or stuck in the desert/ }).click();
  const box = page.getByTestId("situation");
  await box.getByRole("button", { name: "Show my location" }).click();
  await expect(box.getByRole("alert")).toContainText("Settings > Privacy & Security > Location Services");

  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 23.1386, longitude: 53.7872 });
  await box.getByRole("button", { name: "Show my location" }).click();
  await expect(box.getByTestId("my-location")).toHaveText("23.13860, 53.78720");
});

// Signed in: no "Join as a local" card on home. Map zoom buttons scroll under the sticky header.
test("signed in: no join card, map stays under the header", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
  await chooseLanguage(page, "English");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Join as a local" })).toBeVisible();
  await signIn(page, "0500000022");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Join as a local" })).toHaveCount(0);

  await page.getByRole("link", { name: /^Help/ }).click();
  await page.getByRole("link", { name: /^Guide/ }).click();
  await page.locator("details summary").filter({ hasText: /where/i }).first().click();
  const zoom = page.locator(".leaflet-control-zoom-in").first();
  await expect(zoom).toBeVisible();
  const header = await page.locator("header").first().boundingBox();
  const z = (await zoom.boundingBox())!;
  // Scroll until the zoom button sits behind the middle of the header.
  await page.mouse.wheel(0, z.y + z.height / 2 - (header!.y + header!.height / 2));
  await page.waitForTimeout(300);
  const b = (await zoom.boundingBox())!;
  expect(b.y).toBeLessThan(header!.y + header!.height);
  const onTop = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("header"), [b.x + b.width / 2, Math.min(b.y + b.height, header!.y + header!.height) - 2]);
  expect(onTop).toBe(true);
});
