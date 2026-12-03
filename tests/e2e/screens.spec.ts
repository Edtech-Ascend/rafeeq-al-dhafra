import { expect, test } from "@playwright/test";
import { chooseLanguage } from "./helpers";

test("first open asks for a language, then shows Home", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/language/);
  await expect(page.getByRole("button", { name: "العربية" })).toBeVisible();
  await chooseLanguage(page, "English");
  await expect(page.getByRole("heading", { name: "Welcome to Al Dhafra" })).toBeVisible();
});

test("Arabic switches the whole app to right-to-left", async ({ page }) => {
  await chooseLanguage(page, "العربية");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "أهلًا بك في الظفرة" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByText("الخريطة")).toBeVisible();
});

test("every main screen opens without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await chooseLanguage(page, "English");
  for (const path of ["/", "/map", "/map?kind=shop", "/places/1", "/chat", "/bookings", "/me", "/sos", "/signup", "/signin", "/language"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await expect(page.locator("main")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("map shows sample places with pins and a list", async ({ page }) => {
  await chooseLanguage(page, "English");
  await page.goto("/map");
  await expect(page.getByTestId("map")).toBeVisible();
  await expect(page.locator(".place-pin").first()).toBeVisible();
  // Base map: OpenFreeMap vector layer (or the raster fallback on phones without WebGL).
  await expect(page.locator(".maplibregl-canvas, .leaflet-tile-pane img").first()).toBeAttached();
  await expect(page.getByText(/OpenStreetMap/).first()).toBeAttached();
  await expect(page.getByRole("link", { name: /Mohamed's Family Dates/ })).toBeVisible();
});

test("page fits a phone without sideways scrolling", async ({ page }) => {
  await chooseLanguage(page, "English");
  for (const path of ["/", "/map", "/places/1", "/signup"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
