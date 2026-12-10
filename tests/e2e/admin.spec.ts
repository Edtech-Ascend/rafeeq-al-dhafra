import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// A new local provider signs up, stays hidden until the team approves them.
test("team approves a new provider", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "runs once");
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const newbie = await ctx.newPage();
  await chooseLanguage(newbie, "English");
  await newbie.goto("/signup?as=local");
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
  await expect(team.getByTestId("account-type")).toContainText("Admin");
  await team.getByRole("link", { name: "Team page" }).click();
  await expect(team.getByTestId("admin").filter({ hasText: "0500000002" })).toBeVisible();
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

// Visitors need no approval, but the team still sees every new one.
test("team sees new visitor accounts", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "runs once");
  const visitor = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
  await chooseLanguage(visitor, "English");
  await visitor.goto("/signup");
  await visitor.getByRole("link", { name: /^Visitor/ }).click();
  await visitor.locator("#name").fill("Zayed Test");
  await visitor.locator("#phone").fill("0509990002");
  await visitor.locator("#pin").fill("4321");
  await visitor.locator("form button[type=submit]").click();
  await visitor.waitForURL(/\/me/);
  await expect(visitor.getByTestId("account-type")).toContainText("Visitor");
  await expect(visitor.getByTestId("account-type")).toContainText("Not verified");

  const team = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
  await chooseLanguage(team, "English");
  await signIn(team, "0500000002");
  await team.goto("/admin");
  await expect(team.getByRole("heading", { name: /^Visitors/ })).toBeVisible();
  const row = team.getByTestId("provider").filter({ hasText: "Zayed Test" });
  await expect(row).toBeVisible();
  await expect(row.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

// A banned provider leaves the approved list, and the team can lift the ban.
test("team bans and unbans a provider", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "runs once");
  const newbie = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
  await chooseLanguage(newbie, "English");
  await newbie.goto("/signup?as=local");
  await newbie.locator("#name").fill("Ban Test");
  await newbie.locator("#phone").fill("0509990003");
  await newbie.locator("#pin").fill("4321");
  await newbie.getByText("Be a guide").click();
  await newbie.locator("form button[type=submit]").click();
  await expect(newbie.getByText("Waiting for approval")).toBeVisible();

  const team = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
  await chooseLanguage(team, "English");
  await signIn(team, "0500000002");
  await team.goto("/admin");
  const row = () => team.getByTestId("provider").filter({ hasText: "Ban Test" });
  await row().getByRole("button", { name: "Approve" }).click();
  await row().getByRole("button", { name: "Ban", exact: true }).click();
  await expect(row()).toHaveCount(0);
  await team.getByRole("button", { name: "Unban" }).click();
  await expect(row().getByRole("button", { name: "Hide", exact: true })).toBeVisible();
  await expect(team.getByRole("button", { name: "Unban" })).toHaveCount(0);
});
