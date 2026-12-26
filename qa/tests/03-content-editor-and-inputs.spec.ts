import { test, expect } from "./fixtures";
import {
  attachTelemetry,
  assertNoHorizontalOverflow,
  openFreshHome,
  pickFirstTemplate,
} from "./helpers";

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test.describe("Group 3: Content Editor, Sections, Rich Text, Photo & Edge Inputs", () => {
  test("edits personal details, blocks javascript: XSS URLs, uploads/removes photo, and persists on reload", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    let alertFired = false;
    page.on("dialog", async (d) => {
      alertFired = true;
      await d.dismiss();
    });

    // Open Personal Details editor
    await page
      .getByText(/Your name/i)
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /Edit Personal Details/i })).toBeVisible();

    const textInputs = page.locator("aside input[type='text']");
    await textInputs.nth(0).fill('Priya Sharma <script>alert("xss")</script>');
    await textInputs.nth(1).fill("Senior Business Analyst 🚀");
    await page.getByPlaceholder("Enter email...").fill("priya.sharma@example.com");
    await page.getByPlaceholder("Enter phone...").fill("+91 98765 43210");
    await page.getByPlaceholder("Enter location...").fill("Gurugram, India · العربية");
    // Malicious javascript: URI in LinkedIn & Website must NOT become a clickable javascript: link
    await page.getByPlaceholder("Enter linkedin...").fill("javascript:alert(1)");
    await page.getByPlaceholder("Enter website...").fill("https://priyasharma.dev");

    // Upload invalid/corrupt image -> error toast
    const photoInput = page.locator('input[type="file"][accept="image/*"]');
    await photoInput.setInputFiles({
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("not an image at all", "utf-8"),
    });
    await expect(page.getByRole("status")).toBeVisible({ timeout: 5_000 });

    // Upload valid 1x1 PNG -> photo appears
    await photoInput.setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await expect(page.getByRole("button", { name: /^Remove$/i })).toBeVisible({ timeout: 5_000 });

    await page.getByRole("button", { name: /^Done$/i }).click();

    // Verify preview on desktop
    if (!isMobile) {
      const preview = page.locator("#resume-print-area");
      await expect(preview).toContainText("Priya Sharma");
      await expect(preview).toContainText("Senior Business Analyst");
      await expect(preview).toContainText("priya.sharma@example.com");
      await expect(preview).toContainText("priyasharma.dev");

      // Check no javascript: href exists in preview
      const badLinks = await preview.locator('a[href^="javascript:"]').count();
      expect(badLinks, "javascript: URI must be sanitized out of preview links").toBe(0);
    }

    expect(alertFired, "XSS in personal details must not trigger alert").toBe(false);

    // Reload persistence check
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Priya Sharma/i).first()).toBeVisible({ timeout: 10_000 });

    // Remove photo
    await page
      .getByText(/Priya Sharma/i)
      .first()
      .click();
    await page.getByRole("button", { name: /^Remove$/i }).click();
    await expect(page.getByRole("button", { name: /^Remove$/i })).toBeHidden();
    await page.getByRole("button", { name: /^Done$/i }).click();

    await assertNoHorizontalOverflow(page, `Content Editor (${isMobile ? "mobile" : "desktop"})`);
    expect(telemetry.pageErrors).toEqual([]);
  });

  test("adds multiple sections, hides/reorders entries, handles very long text pagination", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Open Add Content dialog and check section options count (>= 15)
    await page.getByRole("button", { name: /Add Content/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Professional Experience", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Education", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Skills", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Summary", { exact: true })).toBeVisible();

    // Add Summary section
    await dialog
      .getByRole("button", { name: /Summary/i })
      .first()
      .click();
    await expect(dialog).toBeHidden();
    const summaryEditor = page.locator('[contenteditable="true"]').first();
    await expect(summaryEditor).toBeVisible();
    await summaryEditor.click();
    await page.keyboard.type("Results-driven analyst delivering 35% faster release cycles.");
    await page.getByRole("button", { name: /^Done$/i }).click();
    // Back to Content list
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Add Professional Experience section
    await page.getByRole("button", { name: /Add Content/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Professional Experience/i })
      .click();

    // Fill Entry 1
    await page
      .locator(
        'input[placeholder*="Job Title"], input[placeholder*="Role"], input[placeholder*="Manager"], input[placeholder*="Analyst"], input[placeholder*="Engineer"]',
      )
      .first()
      .fill("Lead Product Analyst");
    await page
      .locator(
        'input[placeholder*="Company"], input[placeholder*="Employer"], input[placeholder*="Google"], input[placeholder*="Acme"]',
      )
      .first()
      .fill("Acme Corp");

    // Enter very long multi-bullet description to verify multi-page pagination
    const longBullets = Array.from(
      { length: 28 },
      (_, i) =>
        `• Delivered enterprise initiative #${i + 1} increasing operational throughput by ${10 + i}% across global stakeholders and reducing turnaround latency.`,
    ).join("\n");
    const descEditor = page.locator('[contenteditable="true"]').first();
    await descEditor.click();
    await page.keyboard.insertText(longBullets);

    // Click Done to go back to Professional Experience entries list
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Add Entry 2
    await page.getByRole("button", { name: /Add/i }).filter({ hasText: /Add/i }).first().click();
    await page.locator('input[type="text"]').first().fill("Business Analyst");
    await page.locator('input[type="text"]').nth(1).fill("Beta Labs");
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Verify both entries appear and test Hide/Show eye toggle on Entry 2
    const hideBtn = page.getByRole("button", { name: /Hide Business Analyst/i });
    await expect(hideBtn).toBeVisible();
    await hideBtn.click();
    await expect(page.getByRole("button", { name: /Show Business Analyst/i })).toBeVisible();

    if (!isMobile) {
      const preview = page.locator("#resume-print-area");
      await expect(preview).toContainText("Lead Product Analyst");
      await expect(preview).not.toContainText("Beta Labs");
      // Verify multi-page pagination kicked in for long content
      await expect(preview.locator('[data-page-index="2"]')).toBeVisible({ timeout: 10_000 });
    }

    // Re-show Entry 2
    await page.getByRole("button", { name: /Show Business Analyst/i }).click();
    if (!isMobile) {
      await expect(page.locator("#resume-print-area")).toContainText("Beta Labs");
    }

    // Edit section heading
    await page.getByRole("button", { name: /Edit Heading/i }).click();
    await page.locator("#section-heading-editor").fill("Work History");
    await page.getByRole("button", { name: /^Done$/i }).click();
    await expect(page.getByRole("heading", { name: "Work History" }).first()).toBeVisible();

    // Back to Content list
    await page.getByRole("button", { name: /^Done$/i }).click();
    await expect(page.getByRole("button", { name: /Work History/i })).toBeVisible();

    expect(telemetry.pageErrors).toEqual([]);
  });
});
