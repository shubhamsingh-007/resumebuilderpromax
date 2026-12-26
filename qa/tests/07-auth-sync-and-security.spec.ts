import { test, expect } from "./fixtures";
import { attachTelemetry, blockProdSupabase, loginWithTestAccount, openFreshHome } from "./helpers";

test.describe("Group 7: Auth, Cloud Sync, Password Reset & Access Control", () => {
  test("validates sign-up & forgot-password flows with mocked auth endpoints (no real emails)", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, false);

    // Mock Supabase auth signup and recover so ZERO real emails are sent
    await page.route(/lovable\.cloud\/auth\/v1\/signup/i, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "mock-user-id",
          email: "qa-signup@example.com",
          confirmation_sent_at: new Date().toISOString(),
        }),
      });
    });
    await page.route(/lovable\.cloud\/auth\/v1\/recover/i, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({}),
      });
    });
    await page.route(/lovable\.cloud\/auth\/v1\/token/i, async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          error: "invalid_grant",
          error_description: "Invalid login credentials",
        }),
      });
    });

    // Open Login dialog from Start Screen
    await page
      .getByRole("button", { name: /^Login$/i })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // 1. Invalid credentials error message
    await dialog.getByLabel("Email").fill("wrong@example.com");
    await dialog.getByLabel("Password").fill("wrongpass123");
    await dialog.getByRole("button", { name: /^Log in$/i }).click();
    await expect(dialog.getByRole("alert")).toContainText(/Invalid login credentials/i, {
      timeout: 10_000,
    });

    // 2. Switch to Create Account (Sign up) — check HTML5 minLength validation & mocked confirmation
    await dialog.getByRole("button", { name: /Create an account/i }).click();
    await expect(dialog.getByLabel("Name")).toBeVisible();
    await dialog.getByLabel("Name").fill("QA Tester");
    await dialog.getByLabel("Email").fill("qa-signup@example.com");
    await dialog.getByLabel("Password").fill("123"); // too short (<6)
    await dialog.getByRole("button", { name: /Create account/i }).click();
    const pwValid = await dialog
      .getByLabel("Password")
      .evaluate((el) => (el as HTMLInputElement).checkValidity());
    expect(pwValid).toBe(false);

    await dialog.getByLabel("Password").fill("StrongPass!2026");
    await dialog.getByRole("button", { name: /Create account/i }).click();
    await expect(dialog.getByRole("status")).toContainText(/Check your email/i, {
      timeout: 10_000,
    });

    // 3. Switch to Forgot password — mocked reset link notice
    await dialog.getByRole("button", { name: /Back to log in/i }).click();
    await dialog.getByRole("button", { name: /Forgot password\?/i }).click();
    await dialog.getByLabel("Email").fill("qa-signup@example.com");
    await dialog.getByRole("button", { name: /Send reset link/i }).click();
    await expect(dialog.getByRole("status")).toContainText(/link to set a new password/i, {
      timeout: 10_000,
    });

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("handles /reset-password invalid link and mocked recovery flow", async ({ page }) => {
    const telemetry = attachTelemetry(page);
    await blockProdSupabase(page);

    // 1. Direct visit without recovery hash or session -> invalid link message
    await page.goto("/reset-password", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Choose a new password/i })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/This link is no longer valid/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("link", { name: /Back to my resumes/i })).toBeVisible();

    // 2. Fresh navigation with #type=recovery hash -> form shown; mock updateUser error handling
    await page.unroute(/lovable\.cloud/i);
    await page.route(/lovable\.cloud\/auth\/v1\/user/i, async (route) => {
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          message: "New password should be different from the old password.",
        }),
      });
    });

    await page.goto("about:blank");
    await page.goto("/reset-password#access_token=fake&type=recovery", {
      waitUntil: "domcontentloaded",
    });
    const pwInput = page.getByLabel("New password");
    const saveBtn = page.getByRole("button", { name: /Save new password/i });
    await expect(pwInput).toBeVisible({ timeout: 10_000 });
    await expect(saveBtn).toBeEnabled({ timeout: 10_000 });
    await pwInput.fill("NewValidPass123!");
    await saveBtn.click();
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("logs in with real test account, verifies cloud sync, handles failed sync gracefully, and logs out cleanly", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      !process.env["QA_TEST_EMAIL"] || !process.env["QA_TEST_PASSWORD"],
      "Test account credentials not provided",
    );
    // Run live account sync test on desktop only to avoid duplicate mutations on the shared test account
    test.skip(isMobile, "Live account write/cleanup runs once on desktop project");

    const telemetry = attachTelemetry(page);
    await openFreshHome(page, false);

    // Log in with real test account
    await loginWithTestAccount(page);

    // Wait for initial cloud sync to finish: either Start Screen with signed-in sidebar (Log out visible),
    // Overview with "Signed in as", or Editor with sync-status="saved"
    const startScreen = page.getByTestId("start-screen");
    const syncStatus = page.getByTestId("sync-status");
    await expect(
      page
        .getByRole("button", { name: /^Log out$/i })
        .or(page.getByTestId("account-note").filter({ hasText: /Saved to your account/i }))
        .or(syncStatus)
        .first(),
    ).toBeVisible({ timeout: 15_000 });
    // Brief settle so any StartScreen loading flicker completes
    await page.waitForTimeout(800);

    // If the test account has no cloud resumes yet, pick a template to enter the editor;
    // if it landed on Overview, open the first resume to enter the editor.
    let createdTempResume = false;
    if (await startScreen.isVisible().catch(() => false)) {
      await startScreen
        .getByRole("button", { name: /^Use the .+ template$/i })
        .first()
        .click();
      await expect(startScreen).toBeHidden({ timeout: 10_000 });
      createdTempResume = true;
    } else if (
      await page
        .getByRole("heading", { name: /My Resumes/i })
        .isVisible()
        .catch(() => false)
    ) {
      await page
        .getByRole("button", { name: /^Open /i })
        .first()
        .click();
    }

    // Verify sync status indicator is visible and settled
    await expect(syncStatus).toBeVisible({ timeout: 15_000 });
    await expect(syncStatus).toHaveAttribute("data-status", "saved", { timeout: 15_000 });

    // Verify AccountButton shows user
    await expect(page.getByTestId("account-name")).toBeVisible();

    // Simulate failed Supabase sync (500) on edit -> status shows "error" ("Not saved") without losing local edit
    await page.route(/lovable\.cloud\/rest\/v1\/resumes/i, async (route) => {
      if (route.request().method() !== "GET") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ message: "Simulated server error" }),
        });
      } else {
        await route.continue();
      }
    });

    // Make a small harmless edit to trigger a save attempt
    await page.getByLabel("Edit Personal Details").click();
    const firstInput = page.locator("aside input[type='text']").first();
    await firstInput.fill("QA Cloud Sync Check");
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Sync status should transition to error ("Not saved")
    await expect(syncStatus).toHaveAttribute("data-status", "error", { timeout: 15_000 });
    // Local edit must still be preserved in the preview
    await expect(page.locator("#resume-print-area")).toContainText("QA Cloud Sync Check");

    // Unroute 500 and trigger save again -> recovers cleanly to "saved"
    await page.unroute(/lovable\.cloud\/rest\/v1\/resumes/i);
    await page.getByLabel("Edit Personal Details").click();
    await page.locator("aside input[type='text']").first().fill("QA Cloud Sync Recovered");
    await page.getByRole("button", { name: /^Done$/i }).click();
    await expect(syncStatus).toHaveAttribute("data-status", "saved", { timeout: 15_000 });

    // Clean up temporary QA resume so the test account remains tidy
    if (
      createdTempResume ||
      (await page.locator("#resume-print-area").textContent())?.includes("QA Cloud Sync")
    ) {
      await page.getByRole("button", { name: /^Overview$/i }).click();
      await page
        .getByRole("button", { name: /More actions for/i })
        .first()
        .click();
      await page.getByRole("menuitem", { name: /^Delete$/i }).click();
      await page.getByRole("button", { name: /^Confirm$/i }).click();
      // Wait briefly for cloud delete to settle
      await page.waitForTimeout(1500);
    }

    // Log out cleanly (works from Start Screen, Overview sidebar, or Editor header)
    const logoutBtn = page.getByRole("button", { name: /Log out/i }).first();
    const accountBtn = page.getByRole("button", { name: /^Account$/i });
    await expect(logoutBtn.or(accountBtn).first()).toBeVisible({ timeout: 10_000 });
    if (await logoutBtn.isVisible().catch(() => false)) {
      await logoutBtn.click();
    } else {
      await accountBtn.click();
      await page.getByRole("menuitem", { name: /Log out/i }).click();
    }
    await expect(page.getByRole("button", { name: /^(Login|Log in)$/i }).first()).toBeVisible({
      timeout: 10_000,
    });

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("enforces RLS: unauthenticated REST request to resumes table returns 0 rows", async ({
    request,
    isMobile,
  }) => {
    test.skip(isMobile, "API security check only needs one run");

    const supabaseUrl = "https://c--8beefc7c-142c-4e3f-a1d1-7474c98231c9-prod.lovable.cloud";
    const anonKey = "sb_publishable_OYRH0fxiWfRYSCMNaZRNFA_TYW1AeNv";

    const res = await request.get(`${supabaseUrl}/rest/v1/resumes?select=*`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });
    if (res.status() === 200) {
      const rows = await res.json();
      expect(Array.isArray(rows) ? rows.length : -1, "Anon key must see 0 resumes via RLS").toBe(0);
    } else {
      expect([401, 403]).toContain(res.status());
    }
  });
});
