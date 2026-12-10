import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// 8x8 red PNG: a tester's photo.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC", "base64");

// The one link for the hackathon: a tester sends feedback with a photo; it shows on /demo only after the team says so.
test("tester feedback waits for the team, then shows on the demo page", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "runs once");
  const tester = await (await browser.newContext()).newPage();
  await chooseLanguage(tester, "English");
  await tester.goto("/demo");
  await expect(tester.getByTestId("demo-links").getByRole("link", { name: "Open app" })).toHaveAttribute("href", "/");
  await expect(tester.getByTestId("demo-team")).toContainText("Mohamed Hassan Abdelgadir");
  await expect(tester.getByTestId("feedback-empty")).toBeVisible();

  const form = tester.getByTestId("feedback-form");
  await form.locator("[name=name]").fill("Test Tester");
  await form.locator("[name=who]").selectOption("resident");
  await form.locator("[name=link]").selectOption("visited");
  await form.locator("[name=about]").fill("Liwa festival every year");
  await form.getByLabel("A map of Al Dhafra only").check();
  await form.getByLabel("Talk face to face").check();
  await form.getByText("4", { exact: true }).click();
  await form.locator("[name=text]").fill("The chat translation worked well for me.");
  await form.locator("[name=media]").setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: PNG });
  await form.locator("[name=agree]").check();
  await tester.getByTestId("feedback-send").click();
  await expect(tester.getByTestId("feedback-note")).toContainText("Thank you");
  await expect(tester.getByTestId("feedback-item")).toHaveCount(0); // not public yet

  const team = await (await browser.newContext()).newPage();
  await chooseLanguage(team, "English");
  await signIn(team, "0500000002");
  await team.goto("/admin");
  const row = team.getByTestId("team-feedback-row").filter({ hasText: "Test Tester" });
  await expect(row).toContainText("New");
  const media = await row.getByRole("link").getAttribute("href");
  expect((await tester.request.get(media!)).status()).toBe(404); // hidden until shown
  const csv = await team.request.get("/api/feedback/export");
  expect(await csv.text()).toContain("The chat translation worked well");
  expect((await tester.request.get("/api/feedback/export")).status()).toBe(404);
  await row.getByRole("button", { name: "Show" }).click();
  await expect(team.getByTestId("team-feedback-row").filter({ hasText: "Test Tester" })).toContainText("Shown");

  await tester.goto("/demo");
  const item = tester.getByTestId("feedback-item");
  await expect(item).toContainText("Test Tester");
  await expect(item).toContainText("I live in Al Dhafra");
  await expect(item).toContainText("I have visited Al Dhafra");
  await expect(item).toContainText("Talk face to face");
  await expect(item.locator("img")).toBeVisible();
  expect((await tester.request.get(media!)).status()).toBe(200);
});
