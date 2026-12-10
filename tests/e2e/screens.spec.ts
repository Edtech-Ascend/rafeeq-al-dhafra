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
  for (const path of ["/", "/map", "/map?kind=shop", "/places/1", "/chat", "/bookings", "/me", "/sos", "/u/2", "/talk", "/admin", "/help", "/help?kind=guide", "/signup", "/signin", "/language"]) {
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
  await expect(page.locator(".place-pin, .place-dot, .place-cluster").first()).toBeVisible();
  // Base map: OpenFreeMap vector layer (or the raster fallback on phones without WebGL).
  await expect(page.locator(".maplibregl-canvas, .leaflet-tile-pane img").first()).toBeAttached();
  await expect(page.getByText(/OpenStreetMap/).first()).toBeAttached();
  await expect(page.getByRole("link", { name: /Mohamed's Family Dates/ })).toBeVisible();
  // Best rated first, with a Top rated badge earned from real reviews.
  const first = page.getByRole("main").getByRole("listitem").first();
  await expect(first).toContainText("Mohamed's Family Dates");
  await expect(first).toContainText("Top rated");
});

test("place page shows rating, reviews and the owner's profile", async ({ page }) => {
  await chooseLanguage(page, "English");
  await page.goto("/places/1");
  await expect(page.getByTestId("rating").first()).toContainText("4.8");
  await expect(page.getByTestId("reviews")).toContainText("Sarah");
  await page.getByRole("link", { name: "Mohamed", exact: true }).click();
  await expect(page.getByTestId("profile")).toContainText("Top rated");
});

test("map shows services from OpenStreetMap and offers Open with", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 23.139, longitude: 53.785 }); // Mezaira'a
  await chooseLanguage(page, "English");
  await page.goto("/map");
  const filters = page.getByTestId("poi-filters");
  const mosques = filters.getByRole("button", { name: /Mosques/ });
  await expect(mosques).toHaveAttribute("aria-pressed", "false");
  // Choosing a chip shows that service without zooming in.
  // (retry: the dev server may rebuild the page once while it first compiles)
  await expect(async () => {
    if ((await mosques.getAttribute("aria-pressed")) !== "true") await mosques.click();
    await expect(page.locator(".poi-pin")).toHaveCount(1, { timeout: 2000 });
  }).toPass({ timeout: 15000 });
  // Only the chosen service shows; our own places hide so it stands out.
  await expect(page.locator(".place-pin, .place-dot, .place-cluster")).toHaveCount(0);
  // With no chip chosen, zooming in near me shows every service.
  await mosques.click();
  await expect(mosques).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: /Near me/ }).click();
  await expect(page.locator(".poi-pin")).toHaveCount(4);
  await expect(page.locator(".me-dot")).toBeVisible();
  await expect(page.locator(".place-pin, .place-dot, .place-cluster").first()).toBeAttached();
  // Directions sheet from a place page.
  await page.goto("/places/1");
  await page.getByRole("button", { name: "Directions" }).click();
  const sheet = page.getByTestId("directions-sheet");
  await expect(sheet.getByRole("link", { name: /Google Maps/ })).toHaveAttribute("href", /travelmode=driving/);
  await sheet.getByRole("button", { name: /Walking/ }).click();
  await expect(sheet.getByRole("link", { name: /Google Maps/ })).toHaveAttribute("href", /travelmode=walking/);
  await expect(sheet.getByRole("link", { name: /Waze/ })).toHaveCount(0);
});

test("page fits a phone without sideways scrolling", async ({ page }) => {
  await chooseLanguage(page, "English");
  for (const path of ["/", "/map", "/places/1", "/signup"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("tapping a link shows a loading bar with a percentage", async ({ page }) => {
  await page.route(/\/map(\?|$)/, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await page.goto("/demo");
  await page.locator('a[href="/map"]:visible').first().click();
  await expect(page.getByTestId("nav-progress")).toContainText("%");
  await expect(page).toHaveURL(/\/map/);
  await expect(page.getByTestId("nav-progress")).toHaveCount(0);
});

test("the Feedback button jumps down the same page with no loading circle", async ({ page }) => {
  await page.goto("/demo");
  await page.getByTestId("demo-links").locator('a[href="#feedback"]').click();
  await expect(page).toHaveURL(/\/demo#feedback$/);
  await expect(page.getByTestId("feedback")).toBeInViewport();
  await page.waitForTimeout(400);
  await expect(page.getByTestId("nav-progress")).toHaveCount(0);
});

test("choosing a language shows the loading circle too", async ({ page }) => {
  await page.goto("/language?next=/demo");
  await page.route(/\/language/, async (r) => { if (r.request().method() === "POST") await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await page.getByRole("button", { name: "Русский" }).click();
  await expect(page.getByTestId("nav-progress")).toBeVisible();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByTestId("nav-progress")).toHaveCount(0);
});
