import { test, expect } from "./fixtures";
import {
  attachTelemetry,
  assertNoHorizontalOverflow,
  openFreshHome,
  pickFirstTemplate,
} from "./helpers";

test.describe("Group 2: Resume CRUD & Overview", () => {
  test("creates, renames (normal, empty, long, special/XSS), persists on reload", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Go to Overview
    const overviewBtn = page.getByRole("button", { name: /^(Back to )?Overview$/i }).first();
    await overviewBtn.click();
    await expect(page.getByRole("heading", { name: /My Resumes/i })).toBeVisible({
      timeout: 10_000,
    });

    // Open menu for Resume 1 and test Rename
    const moreBtn = page.getByRole("button", { name: /More actions for Resume 1/i });
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await page.getByRole("menuitem", { name: /^Rename$/i }).click();

    const nameInput = page.getByLabel("Resume name");
    await expect(nameInput).toBeVisible();

    // 1. Empty / whitespace rename should not overwrite or close with blank name
    await nameInput.fill("    ");
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(nameInput).toBeVisible(); // stays open when empty

    // 2. Normal rename
    await nameInput.fill("Product Analyst 2026");
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(nameInput).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Product Analyst 2026", exact: true }),
    ).toBeVisible();

    // Reload persistence check
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("button", { name: "Product Analyst 2026", exact: true }),
    ).toBeVisible({
      timeout: 10_000,
    });

    // 3. Special characters & XSS payload rename
    let alertFired = false;
    page.on("dialog", async (dialog) => {
      alertFired = true;
      await dialog.dismiss();
    });

    const xssName = `<img src=x onerror=alert(1)> & "BA" 🚀`;
    await page.getByRole("button", { name: /More actions for Product Analyst 2026/i }).click();
    await page.getByRole("menuitem", { name: /^Rename$/i }).click();
    await page.getByLabel("Resume name").fill(xssName);
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(page.getByRole("button", { name: xssName, exact: true })).toBeVisible();
    expect(alertFired, "XSS payload in resume name must not execute").toBe(false);

    // 4. Very long rename (220 chars) — check no horizontal overflow
    const longName = "Senior Staff Business Systems Analyst ".repeat(6).trim();
    await page
      .getByRole("button", { name: new RegExp(`More actions for`) })
      .first()
      .click();
    await page.getByRole("menuitem", { name: /^Rename$/i }).click();
    await page.getByLabel("Resume name").fill(longName);
    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(page.getByRole("button", { name: longName, exact: true })).toBeVisible();
    await assertNoHorizontalOverflow(
      page,
      `Overview with 220-char resume name (${isMobile ? "mobile" : "desktop"})`,
    );

    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
  });

  test("duplicates resume independently, switches between resumes, and deletes with cancel/confirm", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Edit Personal Details on Resume 1 so we can verify independence after duplication
    await page
      .getByText(/Your name/i)
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /Edit Personal Details/i })).toBeVisible();
    const fullNameInput = page.locator("input[type='text']").first();
    await fullNameInput.fill("Original Candidate");
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Go to Overview
    await page
      .getByRole("button", { name: /^(Back to )?Overview$/i })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /My Resumes/i })).toBeVisible();

    // Duplicate Resume 1
    await page.getByRole("button", { name: /More actions for Resume 1/i }).click();
    await page.getByRole("menuitem", { name: /^Duplicate$/i }).click();
    await expect(page.getByRole("button", { name: "Resume 1 (Copy)", exact: true })).toBeVisible();

    // Open the Copy and edit its full name
    await page.getByRole("button", { name: "Resume 1 (Copy)", exact: true }).click();
    await page.getByText("Original Candidate").first().click();
    await page.locator("input[type='text']").first().fill("Duplicated Candidate");
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Return to Overview and open original Resume 1 — must still have "Original Candidate"
    await page
      .getByRole("button", { name: /^(Back to )?Overview$/i })
      .first()
      .click();
    await page.getByRole("button", { name: "Resume 1", exact: true }).click();
    await expect(page.getByText("Original Candidate").first()).toBeVisible();

    // Back to Overview: create a 3rd resume via "+ New resume"
    await page
      .getByRole("button", { name: /^(Back to )?Overview$/i })
      .first()
      .click();
    await page.getByRole("button", { name: /New resume/i }).click();
    await expect(page.getByTestId("start-screen")).toBeVisible();
    await pickFirstTemplate(page);
    await page
      .getByRole("button", { name: /^(Back to )?Overview$/i })
      .first()
      .click();
    await expect(page.getByRole("button", { name: "Resume 3", exact: true })).toBeVisible();

    // Delete Resume 3: test Cancel first
    await page.getByRole("button", { name: /More actions for Resume 3/i }).click();
    await page.getByRole("menuitem", { name: /^Delete$/i }).click();
    await expect(page.getByRole("heading", { name: /Delete Resume\?/i })).toBeVisible();
    await page.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(page.getByRole("button", { name: "Resume 3", exact: true })).toBeVisible();

    // Now confirm Delete Resume 3
    await page.getByRole("button", { name: /More actions for Resume 3/i }).click();
    await page.getByRole("menuitem", { name: /^Delete$/i }).click();
    await page.getByRole("button", { name: /^Confirm$/i }).click();
    await expect(page.getByRole("button", { name: "Resume 3", exact: true })).toBeHidden();

    // Verify deletion persists on reload
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Resume 3", exact: true })).toBeHidden();
    await expect(page.getByRole("button", { name: "Resume 1", exact: true })).toBeVisible();

    // Delete remaining 2 resumes to verify deleting the last resume recovers cleanly to Start Screen
    for (const rName of ["Resume 1 (Copy)", "Resume 1"]) {
      await page.getByRole("button", { name: `More actions for ${rName}` }).click();
      await page.getByRole("menuitem", { name: /^Delete$/i }).click();
      await page.getByRole("button", { name: /^Confirm$/i }).click();
    }
    await expect(page.getByTestId("start-screen")).toBeVisible({ timeout: 10_000 });

    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
  });

  test("handles valid and invalid JSON backup import", async ({ page }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Go to Overview where Import JSON button is visible
    await page
      .getByRole("button", { name: /^(Back to )?Overview$/i })
      .first()
      .click();

    // 1. Invalid JSON file -> error toast, no crash
    const jsonInput = page.locator('input[type="file"][accept=".json"]');
    await jsonInput.setInputFiles({
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{not valid json!!!", "utf-8"),
    });
    await expect(page.getByRole("status")).toContainText(/Could not parse JSON/i);

    // 2. Valid JSON but wrong schema -> validation toast
    await jsonInput.setInputFiles({
      name: "wrong-schema.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ hello: "world" }), "utf-8"),
    });
    await expect(page.getByRole("status")).toContainText(/not look like a valid ResumeFlow JSON/i);

    // 3. Valid ResumeFlow JSON backup -> imports and opens editor
    const validBackup = {
      id: "backup-1",
      name: "Imported JSON QA",
      started: true,
      personal: { fullName: "Ada Lovelace", title: "Staff Engineer" },
      sections: [
        {
          id: "s1",
          type: "summary",
          title: "Summary",
          visible: true,
          summaryText: "Pioneering analytical engine architect.",
        },
      ],
    };
    await jsonInput.setInputFiles({
      name: "ada.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(validBackup), "utf-8"),
    });
    await expect(page.getByText("Ada Lovelace").first()).toBeVisible({ timeout: 10_000 });

    expect(telemetry.pageErrors).toEqual([]);
  });
});
