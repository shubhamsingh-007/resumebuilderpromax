import * as fs from "node:fs";
import * as path from "node:path";
import { test, expect } from "./fixtures";
import {
  assertNoHorizontalOverflow,
  attachTelemetry,
  collectBasicA11yIssues,
  openFreshHome,
  pickFirstTemplate,
} from "./helpers";

const ARTIFACTS_DIR = path.resolve(process.cwd(), "qa/artifacts");

test.describe("Group 9: Mobile UX, Accessibility, Broken Links & Performance Audit", () => {
  test("9A: audits layout overflow, basic a11y, broken links, and load times across all main views", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    const report: Record<string, unknown> = {
      viewport: isMobile ? "mobile (390x844)" : "desktop (1440x900)",
      timingsMs: {} as Record<string, number>,
      a11yByView: {} as Record<string, string[]>,
      overflowByView: {} as Record<string, { scrollWidth: number; clientWidth: number }>,
      brokenLinks: [] as Array<{ href: string; status: number }>,
    };

    // 1. Start Screen (/)
    const t0 = Date.now();
    await openFreshHome(page, true);
    (report.timingsMs as Record<string, number>)["startScreen"] = Date.now() - t0;
    (report.a11yByView as Record<string, string[]>)["startScreen"] =
      await collectBasicA11yIssues(page);
    (report.overflowByView as Record<string, unknown>)["startScreen"] = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    await assertNoHorizontalOverflow(page, "startScreen");

    // 2. Content Editor
    await pickFirstTemplate(page);
    (report.a11yByView as Record<string, string[]>)["contentEditor"] =
      await collectBasicA11yIssues(page);
    (report.overflowByView as Record<string, unknown>)["contentEditor"] = await page.evaluate(
      () => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }),
    );
    await assertNoHorizontalOverflow(page, "contentEditor");

    // 3. Customize View
    await page
      .getByRole("button", { name: /^Customize$/i })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /Document Settings/i })).toBeVisible();
    (report.a11yByView as Record<string, string[]>)["customize"] =
      await collectBasicA11yIssues(page);
    await assertNoHorizontalOverflow(page, "customize");

    // 4. AI Tools View
    await page
      .getByRole("button", { name: /AI Tools/i })
      .first()
      .click();
    await expect(page.getByTestId("byok-connect-banner")).toBeVisible();
    (report.a11yByView as Record<string, string[]>)["aiTools"] = await collectBasicA11yIssues(page);
    await assertNoHorizontalOverflow(page, "aiTools");

    // 5. Overview View
    const overviewBtn = isMobile
      ? page.getByRole("button", { name: /Back to Overview/i })
      : page.getByRole("button", { name: /^Overview$/i });
    await overviewBtn.click();
    await expect(page.getByRole("heading", { name: /My Resumes/i })).toBeVisible();
    (report.a11yByView as Record<string, string[]>)["overview"] =
      await collectBasicA11yIssues(page);
    await assertNoHorizontalOverflow(page, "overview");

    // 6. Job Tracker (/jobs)
    const tJobs = Date.now();
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("job-tracker-signin-banner")).toBeVisible({ timeout: 15_000 });
    (report.timingsMs as Record<string, number>)["jobs"] = Date.now() - tJobs;
    (report.a11yByView as Record<string, string[]>)["jobs"] = await collectBasicA11yIssues(page);
    await assertNoHorizontalOverflow(page, "jobs");

    // 7. Reset Password (/reset-password)
    const tReset = Date.now();
    await page.goto("/reset-password", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Choose a new password/i })).toBeVisible({
      timeout: 10_000,
    });
    (report.timingsMs as Record<string, number>)["resetPassword"] = Date.now() - tReset;
    (report.a11yByView as Record<string, string[]>)["resetPassword"] =
      await collectBasicA11yIssues(page);
    await assertNoHorizontalOverflow(page, "resetPassword");

    // 8. Check internal links on home & /jobs for 404s
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const internalHrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]"))
        .map((a) => a.getAttribute("href") || "")
        .filter((h) => h.startsWith("/") && !h.startsWith("//")),
    );
    for (const href of new Set(internalHrefs)) {
      const res = await page.request.get(href);
      if (res.status() >= 400) {
        (report.brokenLinks as Array<{ href: string; status: number }>).push({
          href,
          status: res.status(),
        });
      }
    }

    report.consoleErrors = telemetry.consoleErrors;
    report.pageErrors = telemetry.pageErrors;
    report.failedRequests = telemetry.failedRequests;

    fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, `audit-${isMobile ? "mobile" : "desktop"}.json`),
      JSON.stringify(report, null, 2),
    );

    expect(report.brokenLinks).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect((report.timingsMs as Record<string, number>)["startScreen"]).toBeLessThan(8_000);
    expect((report.timingsMs as Record<string, number>)["jobs"]).toBeLessThan(8_000);
  });

  test("9B [BUG-05 repro]: tapping mobile Preview button should open and keep MobilePreviewModal visible", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "MobilePreviewModal is mobile-only (<1024px)");

    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    await page.getByTestId("mobile-preview-button").click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 5_000 });
    await page.waitForTimeout(500);
    // Must stay open and not auto-close via popstate
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
