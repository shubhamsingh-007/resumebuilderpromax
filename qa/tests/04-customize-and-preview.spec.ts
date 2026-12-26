import { test, expect } from "./fixtures";
import {
  attachTelemetry,
  assertNoHorizontalOverflow,
  openFreshHome,
  pickFirstTemplate,
} from "./helpers";

test.describe("Group 4: Customize Design & Live Paged Preview", () => {
  test("switches templates without losing content, updates layout/colors/footer/format, and persists", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Add personal name so we can verify template switching preserves user data
    await page
      .getByText(/Your name/i)
      .first()
      .click();
    await page.locator("aside input[type='text']").first().fill("Rohan Mehta");
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Open Customize tab
    await page
      .getByRole("button", { name: /^Customize$/i })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /Document Settings/i })).toBeVisible({
      timeout: 10_000,
    });

    // 1. Change Page Format to US Letter
    const pageFormatSelect = page.locator("#cust-document select").nth(2);
    await pageFormatSelect.selectOption("Letter");
    await expect(pageFormatSelect).toHaveValue("Letter");

    if (!isMobile) {
      const widthStyle = await page
        .locator("#resume-print-area")
        .evaluate((el) => (el as HTMLElement).style.width);
      expect(widthStyle).toBe("215.9mm");
    }

    // 2. Browse templates modal -> filter Modern -> apply ATLANTIC BLUE
    await page.getByRole("button", { name: /Browse templates/i }).click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await modal.getByRole("button", { name: /Modern/i }).click();
    await modal.getByRole("button", { name: /ATLANTIC BLUE/i }).click();
    await expect(modal).toBeHidden();

    if (!isMobile) {
      await expect(
        page.locator("#resume-print-area").getByTestId("sidebar-panel-left"),
      ).toBeVisible();
      await expect(page.locator("#resume-print-area")).toContainText("Rohan Mehta");
    }

    // 3. Switch back to CLASSIC CLEAR (standard 1-col) so we can verify footer & border color
    await page.getByRole("button", { name: /Browse templates/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /All Templates/i })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /CLASSIC CLEAR/i })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();

    // 4. Colors: select Border mode & Royal Blue swatch
    await page.locator("#cust-colors").getByRole("button", { name: "Border" }).click();
    await page.locator('#cust-colors button[title="Royal Blue"]').click();

    // 5. Footer: enable page numbers and custom footer text
    const footerCard = page.locator("#cust-footer");
    await footerCard.locator('input[type="checkbox"]').check();
    await footerCard.locator('input[type="text"]').fill("QA Confidential Footer");

    if (!isMobile) {
      const preview = page.locator("#resume-print-area");
      await expect(preview).toContainText("QA Confidential Footer");
      await expect(preview).toContainText("Page 1");

      // 6. Preview Zoom In, Zoom Out, Fit, and Full-Screen Lightbox
      const zoomIn = page.locator('button[title="Zoom In"]');
      const zoomOut = page.locator('button[title="Zoom Out"]');
      await zoomIn.click();
      await zoomOut.click();
      await page.getByRole("button", { name: /^Fit$/i }).click();

      await page.getByRole("button", { name: /Expand full-screen preview/i }).click();
      const lightbox = page.getByRole("dialog", { name: /Full-screen resume preview/i });
      await expect(lightbox).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(lightbox).toBeHidden();
    }

    await assertNoHorizontalOverflow(page, `Customize (${isMobile ? "mobile" : "desktop"})`);

    // 7. Reload persistence check
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#cust-footer input[type='text']")).toHaveValue(
      "QA Confidential Footer",
      { timeout: 10_000 },
    );
    await expect(page.locator("#cust-document select").nth(2)).toHaveValue("Letter");

    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
  });
});
