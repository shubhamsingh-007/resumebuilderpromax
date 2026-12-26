import { test, expect } from "./fixtures";
import {
  attachTelemetry,
  assertNoHorizontalOverflow,
  blockProdSupabase,
  collectBasicA11yIssues,
  openFreshHome,
} from "./helpers";

test.describe("Group 1: Start Screen, Template Gallery, Navigation & 404", () => {
  test("displays 12 templates on Start Screen, filters by category, and opens editor", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);

    const startScreen = page.getByTestId("start-screen");
    await expect(startScreen).toBeVisible();
    await expect(page.getByRole("heading", { name: /Start building your resume/i })).toBeVisible();

    const templateBtns = page.getByRole("button", { name: /^Use the .+ template$/i });
    const allCount = await templateBtns.count();
    expect(allCount, "Expected 12 templates in gallery").toBe(12);

    // Filter pills update count and aria-pressed
    for (const category of ["Simple", "Modern", "Creative"]) {
      const btn = page.getByRole("button", { name: category, exact: true });
      await btn.click();
      await expect(btn).toHaveAttribute("aria-pressed", "true");
      const filteredCount = await templateBtns.count();
      expect(filteredCount, `Category ${category} should show at least 1 template`).toBeGreaterThan(
        0,
      );
      expect(filteredCount, `Category ${category} should filter subset of 12`).toBeLessThan(
        allCount,
      );
    }

    // Back to All Templates
    await page.getByRole("button", { name: "All Templates", exact: true }).click();
    await expect(templateBtns).toHaveCount(12);

    await assertNoHorizontalOverflow(page, `Start Screen (${isMobile ? "mobile" : "desktop"})`);

    // Double-click a template card to verify no crash or duplicate creation
    const firstCard = templateBtns.first();
    await firstCard.dblclick();
    await expect(startScreen).toBeHidden({ timeout: 10_000 });

    // Verify studio loaded
    if (!isMobile) {
      await expect(page.locator("#resume-print-area")).toBeVisible({ timeout: 10_000 });
    } else {
      await expect(page.getByRole("button", { name: /Preview/i }).first()).toBeVisible({
        timeout: 10_000,
      });
    }

    // Check only 1 resume was created despite double-click
    const storedCount = await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (k.toLowerCase().includes("resume")) {
          try {
            const parsed = JSON.parse(localStorage.getItem(k) || "null");
            if (Array.isArray(parsed)) return parsed.length;
          } catch {
            // ignore
          }
        }
      }
      return -1;
    });
    console.log("Stored resume count after double-click:", storedCount);
    expect(storedCount, "Double-clicking template should create exactly 1 resume").toBe(1);

    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
  });

  test("navigates between Resume (/), Job Tracker (/jobs), and browser Back/Forward", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);

    // Navigate from Start Screen to /jobs
    const jobsLink = page.getByRole("link", { name: /Job Tracker/i }).first();
    await expect(jobsLink).toBeVisible();
    await jobsLink.click();

    await expect(page).toHaveURL(/\/jobs$/);
    await expect(page).toHaveTitle(/Job Tracker/i);
    await expect(page.getByTestId("job-tracker-signin-banner")).toBeVisible({ timeout: 10_000 });

    // Browser back button returns to /
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(/ResumeFlow Studio/i);

    // Browser forward returns to /jobs
    await page.goForward();
    await expect(page).toHaveURL(/\/jobs$/);

    // Navigate back via sidebar Resume link
    await page
      .getByRole("link", { name: /^Resume$/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/$/);

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("renders 404 Not Found page for unknown routes with working Go home link", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    await blockProdSupabase(page);

    await page.goto("/this-route-does-not-exist-qa", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("heading", { name: /Page not found/i })).toBeVisible();

    const goHome = page.getByRole("link", { name: /Go home/i });
    await expect(goHome).toBeVisible();
    await goHome.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(/ResumeFlow Studio/i);

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("audits basic accessibility and broken links on Start Screen", async ({ page }) => {
    await openFreshHome(page, true);
    const a11yIssues = await collectBasicA11yIssues(page);
    console.log("Start Screen a11y issues:", a11yIssues);

    // Check internal links on Start Screen
    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") || ""),
    );
    for (const href of hrefs) {
      if (href.startsWith("/")) {
        const res = await page.request.get(href);
        expect(res.status(), `Broken internal link: ${href}`).toBeLessThan(400);
      }
    }
    expect(a11yIssues, `Accessibility issues found:\n${a11yIssues.join("\n")}`).toEqual([]);
  });
});
