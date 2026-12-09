import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// A new local provider signs up, stays hidden until the team approves them.
test("team approves a new provider", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "runs once");
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const newbie = await ctx.newPage();
  await chooseLanguage(newbie, "English");
  await newbie.goto("/signup");
  await newbie.locator("#name").fill("Khalfan");
  await newbie.locator("#phone").fill("0509990001");
  await newbie.locator("#pin").fill("4321");
  await newbie.getByText("Be a guide").click();
  await newbie.locator("form button[type=submit]").click();
  await expect(newbie.getByText("Waiting for approval")).toBeVisible();

  const team = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
  await chooseLanguage(team, "English");
  await signIn(team, "0500000002");
  await team.goto("/me");
  await team.getByRole("link", { name: "Team page" }).click();
  const row = team.getByTestId("provider").filter({ hasText: "Khalfan" });
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(team.getByTestId("provider").filter({ hasText: "Khalfan" }).getByRole("button", { name: "Hide", exact: true })).toBeVisible();

  // The provider's screen updates live.
  await expect(newbie.getByText("Waiting for approval")).toHaveCount(0);
  await ctx.close();
});

test("the team page is closed to everyone else", async ({ page }) => {
  await chooseLanguage(page, "English");
  await signIn(page, "0500000021");
  await page.goto("/admin");
  await expect(page.getByText("This page is for the Rafeeq team.")).toBeVisible();
});
