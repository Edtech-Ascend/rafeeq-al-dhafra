import { expect, test } from "@playwright/test";

// The judges' page: no language step, one tap into a sample account.
test("demo page signs in as a sample visitor or provider in one tap", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/demo");
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Rafeeq Al Dhafra");
  await visitor.getByTestId("demo-visitor").click();
  await expect(visitor).toHaveURL(/\/map$/);

  const owner = await (await browser.newContext()).newPage();
  await owner.goto("/demo");
  await owner.getByRole("button", { name: "العربية" }).click();
  await expect(owner.getByRole("heading", { level: 1 })).toHaveText("رفيق الظفرة");
  await owner.getByTestId("demo-provider").click();
  await expect(owner).toHaveURL(/\/places\/4/);
  await expect(owner.getByTestId("experiences")).toContainText("أضف موعدًا");
});
