import { test, expect } from "@playwright/test";

test("Phase 0 smoke: home page loads cleanly on local dev server", async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  // Prevent any accidental calls to the production Supabase backend during smoke check
  await page.route(/lovable\.cloud/i, (route) => route.abort());

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  expect(response, "Home page should return an HTTP response").not.toBeNull();
  expect(response!.status()).toBeLessThan(400);

  await expect(page.locator("body")).toBeVisible();
  await expect
    .poll(async () => (await page.locator("body").innerText()).trim().length, {
      timeout: 15_000,
    })
    .toBeGreaterThan(20);

  console.log("Page title:", await page.title());
  console.log("Page URL:", page.url());
  console.log("Console errors:", consoleErrors.length);
  console.log("Page errors:", pageErrors.length);

  expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
});
