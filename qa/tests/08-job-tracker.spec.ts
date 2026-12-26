import { test, expect } from "./fixtures";
import { attachTelemetry, blockProdSupabase } from "./helpers";

test.describe("Group 8: Job Tracker (/jobs)", () => {
  test("8A: guest preview mode shows sign-in banner, sample board, search/filters, Resume Versions tab, and gates mutations", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    await blockProdSupabase(page);

    await page.goto("/jobs", { waitUntil: "domcontentloaded" });

    // 1. Guest banner visible
    const banner = page.getByTestId("job-tracker-signin-banner");
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(banner).toContainText(/Sign in to save your Job Board/i);

    // 2. Sample stage columns and job cards rendered
    await expect(page.getByRole("heading", { name: /^Saved$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Applied$/i })).toBeVisible();

    // 3. Search filter narrows cards & clear filters resets
    const searchInput = page.getByLabel("Search jobs");
    await searchInput.fill("zzzz-no-match-qa");
    await expect(page.getByText(/Drop a job here/i).first()).toBeVisible();
    if (isMobile) {
      await page.getByRole("button", { name: /^Filters$/i }).click();
    }
    await page.getByRole("button", { name: /Clear filters/i }).click();
    await expect(searchInput).toHaveValue("");

    // 4. Priority filter works
    await page.getByLabel("Filter by priority").selectOption("high");
    await page.getByRole("button", { name: /Clear filters/i }).click();

    // 5. Guest quick stage change triggers optimistic preview move + toast
    const firstStageSelect = page.locator('select[aria-label^="Change stage for "]').first();
    const initialStage = await firstStageSelect.inputValue();
    const options = await firstStageSelect
      .locator("option")
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    const otherStage = options.find((v) => v !== initialStage);
    if (otherStage) {
      await firstStageSelect.selectOption(otherStage);
      await expect(page.locator('[role="status"]:not([id^="DndLiveRegion"])')).toContainText(
        /Preview mode/i,
        { timeout: 5_000 },
      );
    }

    // 6. Resume Versions tab renders outcomes table & "Filter board" switches back to board
    await page.getByRole("button", { name: /Resume Versions/i }).click();
    await expect(page.getByRole("heading", { name: /Outcomes by Resume Version/i })).toBeVisible();
    const filterBoardBtn = page.getByRole("button", { name: /Filter board/i }).first();
    if (await filterBoardBtn.isVisible().catch(() => false)) {
      await filterBoardBtn.click();
      await expect(page.getByLabel("Search jobs")).toBeVisible();
    } else {
      await page.getByRole("button", { name: /Job Board/i }).click();
    }

    // 7. Clicking header Add Job as guest prompts sign-in dialog
    await page.getByRole("button", { name: "Add Job", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Email")).toBeVisible();
    await page.keyboard.press("Escape");

    // 8. Clicking Stages as guest prompts sign-in dialog
    await page.getByRole("button", { name: /Customize Stages/i }).click();
    await expect(page.getByRole("dialog").getByLabel("Email")).toBeVisible();
    await page.keyboard.press("Escape");

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("8B [BUG-03 repro]: clicking Add Job right after sign-in should not submit guest preview stage ID or show raw Zod JSON", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      !process.env["QA_TEST_EMAIL"] || !process.env["QA_TEST_PASSWORD"],
      "Test account credentials not provided",
    );
    test.skip(isMobile, "Live authenticated BUG-03 repro runs once on desktop project");

    await page.goto("/jobs", { waitUntil: "domcontentloaded" });
    await page
      .getByTestId("job-tracker-signin-banner")
      .getByRole("button", { name: /^Sign In$/i })
      .click();
    const loginDialog = page.getByRole("dialog");
    await loginDialog.getByLabel("Email").fill(process.env["QA_TEST_EMAIL"]!);
    await loginDialog.getByLabel("Password").fill(process.env["QA_TEST_PASSWORD"]!);
    await loginDialog.getByRole("button", { name: /^Log in$/i }).click();
    await expect(loginDialog).toBeHidden({ timeout: 15_000 });

    // Immediately click Add Job as soon as the sign-in banner disappears
    await expect(page.getByTestId("job-tracker-signin-banner")).toBeHidden({ timeout: 15_000 });
    const addJobBtn = page.getByRole("button", { name: "Add Job", exact: true });
    await expect(addJobBtn).toBeEnabled({ timeout: 15_000 });
    await addJobBtn.click();

    const addDialog = page.getByRole("dialog");
    await expect(addDialog).toBeVisible();
    await addDialog.getByLabel("Job Title *").fill(`QA Race Check ${Date.now()}`);
    await addDialog.getByLabel("Company *").fill("QA Corp");
    await addDialog.getByRole("button", { name: /Save Job/i }).click();

    const alertText = await addDialog
      .getByRole("alert")
      .textContent({ timeout: 4_000 })
      .catch(() => null);
    expect(alertText, `BUG-03: AddJobDialog returned error: ${alertText}`).toBeNull();
  });

  test("8C: authenticated Job Tracker CRUD (after cloud stages load): create, duplicate check, reload persistence, archive/restore, delete, logout", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      !process.env["QA_TEST_EMAIL"] || !process.env["QA_TEST_PASSWORD"],
      "Test account credentials not provided",
    );
    test.skip(isMobile, "Live authenticated Job Tracker CRUD runs once on desktop project");

    const telemetry = attachTelemetry(page);
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });

    // Sign in from the banner
    await page
      .getByTestId("job-tracker-signin-banner")
      .getByRole("button", { name: /^Sign In$/i })
      .click();
    const loginDialog = page.getByRole("dialog");
    await loginDialog.getByLabel("Email").fill(process.env["QA_TEST_EMAIL"]!);
    await loginDialog.getByLabel("Password").fill(process.env["QA_TEST_PASSWORD"]!);
    await loginDialog.getByRole("button", { name: /^Log in$/i }).click();
    await expect(loginDialog).toBeHidden({ timeout: 15_000 });

    // Wait for guest preview stages to be replaced by real UUID stages from Supabase
    await expect(page.getByTestId("job-tracker-signin-banner")).toBeHidden({ timeout: 15_000 });
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const cols = Array.from(document.querySelectorAll('section[id^="stage-col-"]'));
            return cols.length > 0 && cols.every((el) => !el.id.includes("preview-stage-"));
          }),
        {
          timeout: 20_000,
          message: "Waiting for real cloud stage columns to replace guest preview stages",
        },
      )
      .toBe(true);

    const uniqueTitle = `QA Staff Engineer ${Date.now()}`;

    // 1. Add Job via Manual Entry
    await page.getByRole("button", { name: "Add Job", exact: true }).click();
    const addDialog = page.getByRole("dialog");
    await expect(addDialog).toBeVisible();

    await addDialog.getByLabel("Job Title *").fill(uniqueTitle);
    await addDialog.getByLabel("Company *").fill("QA Corp");
    await addDialog.getByLabel("Location").fill("Remote");
    await addDialog.getByLabel("Priority").selectOption("high");
    await addDialog.getByRole("button", { name: /Save Job/i }).click();

    await expect(addDialog).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText(uniqueTitle, { exact: true })).toBeVisible({ timeout: 10_000 });

    // 2. Duplicate detection warning when adding same title + company
    await page.getByRole("button", { name: "Add Job", exact: true }).click();
    const dupDialog = page.getByRole("dialog");
    await dupDialog.getByLabel("Job Title *").fill(uniqueTitle);
    await dupDialog.getByLabel("Company *").fill("QA Corp");
    await expect(dupDialog.getByRole("alert")).toContainText(/Possible duplicate detected/i);
    await dupDialog.getByRole("button", { name: /^Cancel$/i }).click();

    // 3. Reload page to confirm persistence in Postgres/Supabase
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText(uniqueTitle)).toBeVisible({ timeout: 15_000 });

    // 4. Bulk select -> Archive -> View Archived -> Restore -> Permanent Delete (cleanup)
    const toastLoc = page.locator('[role="status"]:not([id^="DndLiveRegion"])');
    await page.getByLabel(`Select ${uniqueTitle} at QA Corp`).check();
    await page.getByRole("button", { name: /^Archive$/i }).click();
    await expect(toastLoc).toContainText(/Archived 1 job/i, { timeout: 10_000 });
    await expect(page.getByText(uniqueTitle)).toBeHidden();

    // View Archived and restore
    await page.getByRole("button", { name: /Archived \(/i }).click();
    await expect(page.getByText(uniqueTitle)).toBeVisible({ timeout: 10_000 });
    await page
      .getByRole("button", { name: /^Restore$/i })
      .first()
      .click();
    await expect(toastLoc).toContainText(/Restored/i, { timeout: 10_000 });

    // Switch back to active board and permanently delete all QA Staff Engineer jobs (cleanup)
    await page.getByRole("button", { name: /Viewing Archived/i }).click();
    await expect(page.getByText(uniqueTitle, { exact: true })).toBeVisible({ timeout: 10_000 });
    const qaCheckboxes = page.locator(
      'input[type="checkbox"][aria-label^="Select QA Staff Engineer "]',
    );
    const qaCount = await qaCheckboxes.count();
    for (let i = 0; i < qaCount; i++) {
      await qaCheckboxes.nth(i).check();
    }
    await page.getByRole("button", { name: /^Delete$/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Delete Permanently/i })
      .click();
    await expect(toastLoc).toContainText(/Deleted \d+ job/i, { timeout: 10_000 });
    await expect(page.getByText(uniqueTitle, { exact: true })).toBeHidden();

    // Sign out cleanly
    await page.getByRole("button", { name: /^Log out$/i }).click();
    await expect(page.getByTestId("job-tracker-signin-banner")).toBeVisible({ timeout: 10_000 });

    expect(telemetry.pageErrors).toEqual([]);
  });
});
