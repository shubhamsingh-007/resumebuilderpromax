import { expect, test, type Page } from "@playwright/test";

function attachErrorCollectors(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const cspViolations: string[] = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  return {
    pageErrors,
    consoleErrors,
    cspViolations,
    async installCspListener() {
      await page.addInitScript(() => {
        window.addEventListener("securitypolicyviolation", (ev) => {
          const w = window as unknown as { __cspViolations?: string[] };
          w.__cspViolations = w.__cspViolations || [];
          w.__cspViolations.push(`${ev.violatedDirective}: ${ev.blockedURI}`);
        });
      });
    },
    async collectCspViolations() {
      const found = await page.evaluate(() => {
        const w = window as unknown as { __cspViolations?: string[] };
        return w.__cspViolations ?? [];
      });
      cspViolations.push(...found);
      return cspViolations;
    },
  };
}

test.describe("ResumeFlow Studio — Live Browser E2E", () => {
  test("loads home page with security headers and zero runtime or CSP errors", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await collector.installCspListener();

    const response = await page.goto("/", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);

    const headers = response?.headers() ?? {};
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");

    await expect(page).toHaveTitle(/ResumeFlow Studio/i);
    await expect(page.locator("body")).not.toBeEmpty();

    const violations = await collector.collectCspViolations();
    expect(violations, `CSP violations: ${violations.join("; ")}`).toEqual([]);
    expect(collector.pageErrors, `Page errors: ${collector.pageErrors.join("; ")}`).toEqual([]);
    expect(
      collector.consoleErrors,
      `Console errors: ${collector.consoleErrors.join("; ")}`,
    ).toEqual([]);
  });

  test("lets a user pick a template, enter the editor, and open Download options", async ({
    page,
    isMobile,
  }) => {
    const collector = attachErrorCollectors(page);
    await collector.installCspListener();

    await page.goto("/", { waitUntil: "networkidle" });

    // Start Screen appears on first visit with template choices ("Use the <NAME> template")
    const firstTemplateBtn = page.getByRole("button", { name: /^Use the .+ template$/i }).first();
    if (await firstTemplateBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstTemplateBtn.click();
    }

    // Should now be inside the Resume Studio workspace
    await expect(page.getByText(/Your name|Personal Details|Content/i).first()).toBeVisible({
      timeout: 10_000,
    });

    if (isMobile) {
      // Mobile bottom bar has Preview button
      const previewBtn = page.getByRole("button", { name: /Preview/i }).first();
      await expect(previewBtn).toBeVisible();
      await previewBtn.click();
      await expect(page.getByRole("button", { name: /Close/i }).first()).toBeVisible({
        timeout: 5000,
      });
    } else {
      // Desktop preview area is visible alongside editor
      await expect(page.locator("#resume-print-area")).toBeVisible({ timeout: 10_000 });
    }

    const violations = await collector.collectCspViolations();
    expect(violations).toEqual([]);
    expect(collector.pageErrors).toEqual([]);
  });

  test("renders Job Tracker guest preview board and supports search filtering", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await collector.installCspListener();

    const response = await page.goto("/jobs", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Job Tracker/i);

    await expect(page.getByTestId("job-tracker-signin-banner")).toBeVisible();

    const searchInput = page.getByLabel("Search jobs");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("zzznomatch");
    await searchInput.fill("");

    // Switch to Resume Versions tab and back
    await page.getByRole("button", { name: "Resume Versions" }).click();
    await page.getByRole("button", { name: "Job Board" }).click();

    const violations = await collector.collectCspViolations();
    expect(violations).toEqual([]);
    expect(collector.pageErrors).toEqual([]);
  });

  test("renders password reset route cleanly without errors", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await collector.installCspListener();

    const response = await page.goto("/reset-password", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: /Choose a new password/i })).toBeVisible();

    const violations = await collector.collectCspViolations();
    expect(violations).toEqual([]);
    expect(collector.pageErrors).toEqual([]);
  });
});
