import * as fs from "node:fs";
import * as path from "node:path";
import { test, expect } from "./fixtures";
import { attachTelemetry, openFreshHome, pickFirstTemplate } from "./helpers";

const ARTIFACTS_DIR = path.resolve(process.cwd(), "qa/artifacts");

/** Builds a minimal, standards-compliant PDF-1.4 with real extractable text for offline PDF import testing. */
function buildMinimalTextPdf(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const streamLines = [
    "BT",
    "/F1 12 Tf",
    "50 760 Td",
    "16 TL",
    ...lines.map((line, i) => `${i === 0 ? "" : "T* "}(${esc(line)}) Tj`),
    "ET",
  ].join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamLines, "utf8")} >>\nstream\n${streamLines}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

test.describe("Group 5: Resume Import (PDF/DOCX) & Export (PDF/DOCX)", () => {
  test("5A: exports valid DOCX, invokes print-to-PDF with clean print stylesheet, handles corrupt file, and imports back DOCX", async ({
    page,
    isMobile,
  }) => {
    const telemetry = attachTelemetry(page);

    await page.addInitScript(() => {
      const origCreateObjectURL = URL.createObjectURL.bind(URL);
      (
        window as unknown as { __capturedBlobs?: Array<{ type: string; bytes: number[] }> }
      ).__capturedBlobs = [];
      URL.createObjectURL = (obj: Blob | MediaSource) => {
        if (obj instanceof Blob) {
          obj.arrayBuffer().then((buf) => {
            const arr = Array.from(new Uint8Array(buf));
            (
              window as unknown as { __capturedBlobs: Array<{ type: string; bytes: number[] }> }
            ).__capturedBlobs.push({ type: obj.type, bytes: arr });
          });
        }
        return origCreateObjectURL(obj);
      };
    });

    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Populate a rich, verifiable resume
    await page
      .getByText(/Your name/i)
      .first()
      .click();
    const inputs = page.locator("aside input[type='text']");
    await inputs.nth(0).fill("Vikram Nair");
    await inputs.nth(1).fill("Principal Systems Architect");
    await page.getByPlaceholder("Enter email...").fill("vikram.nair@example.com");
    await page.getByPlaceholder("Enter phone...").fill("+1 415 555 0199");
    await page.getByPlaceholder("Enter location...").fill("Bengaluru, India");
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Add Summary
    await page.getByRole("button", { name: /Add Content/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Summary/i })
      .first()
      .click();
    const summaryBox = page.locator('[contenteditable="true"]').first();
    await summaryBox.click();
    await page.keyboard.type(
      "Architect with 12 years scaling distributed payment platforms to 99.99% uptime.",
    );
    await page.getByRole("button", { name: /^Done$/i }).click();
    await page.getByRole("button", { name: /^Done$/i }).click();

    // Add Experience
    await page.getByRole("button", { name: /Add Content/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Professional Experience/i })
      .click();
    await page.locator('input[type="text"]').first().fill("Staff Platform Engineer");
    await page.locator('input[type="text"]').nth(1).fill("FinScale Systems");
    const descBox = page.locator('[contenteditable="true"]').first();
    await descBox.click();
    await page.keyboard.insertText(
      "• Reduced checkout p99 latency by 48% across 14M daily transactions.\n• Led 9-engineer reliability initiative saving $1.2M annually.",
    );
    await page.getByRole("button", { name: /^Done$/i }).click();
    await page.getByRole("button", { name: /^Done$/i }).click();

    // 1. Export DOCX and inspect downloaded binary
    fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
    const docxPath = path.join(ARTIFACTS_DIR, `exported-${isMobile ? "mobile" : "desktop"}.docx`);

    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 15_000 }),
      (async () => {
        if (isMobile) {
          await page.getByRole("button", { name: /Download resume/i }).click();
          await page.getByRole("button", { name: /Download as Word/i }).click();
        } else {
          await page.getByTestId("download-menu-chevron").click();
          await page.getByTestId("download-opt-docx").click();
        }
      })(),
    ]);

    expect(download.suggestedFilename()).toMatch(/Vikram_Nair_Resume\.docx$/i);
    try {
      await download.saveAs(docxPath);
    } catch {
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                (window as unknown as { __capturedBlobs?: Array<{ bytes: number[] }> })
                  .__capturedBlobs?.length ?? 0,
            ),
          { timeout: 5_000 },
        )
        .toBeGreaterThan(0);
      const capturedBytes = await page.evaluate(() => {
        const blobs =
          (window as unknown as { __capturedBlobs?: Array<{ bytes: number[] }> }).__capturedBlobs ??
          [];
        return blobs[blobs.length - 1]?.bytes ?? [];
      });
      fs.writeFileSync(docxPath, Buffer.from(capturedBytes));
    }

    const docxBytes = fs.readFileSync(docxPath);
    expect(docxBytes.length, "Exported DOCX should be non-empty").toBeGreaterThan(1000);
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);

    // 2. Verify Download PDF triggers window.print()
    await page.evaluate(() => {
      (window as unknown as { __printCalls?: number }).__printCalls = 0;
      window.print = () => {
        (window as unknown as { __printCalls?: number }).__printCalls =
          ((window as unknown as { __printCalls?: number }).__printCalls ?? 0) + 1;
      };
    });

    if (isMobile) {
      await page.getByRole("button", { name: /Download resume/i }).click();
      await page.getByRole("button", { name: /Download as PDF/i }).click();
      await expect
        .poll(
          () => page.evaluate(() => (window as unknown as { __printCalls?: number }).__printCalls),
          {
            timeout: 5_000,
          },
        )
        .toBe(1);
    } else {
      await page.getByTestId("download-pdf-primary").click();
      const printCalls = await page.evaluate(
        () => (window as unknown as { __printCalls?: number }).__printCalls,
      );
      expect(printCalls).toBe(1);

      // 3. Emulate print media & inspect layout, dimensions, and zero UI chrome leakage
      await page.emulateMedia({ media: "print" });
      const printArea = page.locator("#resume-print-area");
      await expect(printArea).toBeVisible();
      await expect(printArea).toContainText("Vikram Nair");
      await expect(printArea).toContainText("FinScale Systems");

      const visibleNoPrintCount = await page.evaluate(() => {
        return Array.from(document.querySelectorAll(".no-print")).filter((el) => {
          const st = window.getComputedStyle(el);
          return st.display !== "none" && st.visibility !== "hidden";
        }).length;
      });
      expect(visibleNoPrintCount, "All .no-print chrome must be hidden in print media").toBe(0);

      const printBox = await printArea.boundingBox();
      expect(printBox).not.toBeNull();
      expect(printBox!.width).toBeGreaterThan(750);
      expect(printBox!.width).toBeLessThan(840);
      expect(printBox!.height).toBeGreaterThan(900);

      await page.screenshot({
        path: path.join(ARTIFACTS_DIR, "print-media-desktop.png"),
        fullPage: true,
      });
      await page.emulateMedia({ media: "screen" });

      // 4. Test Resume Import with corrupt file & valid exported DOCX
      const importInput = page.getByTestId("import-resume-input");

      await importInput.setInputFiles({
        name: "corrupt.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: Buffer.from("not a real zip/docx binary", "utf-8"),
      });
      await expect(page.getByRole("status")).toBeVisible({ timeout: 10_000 });

      await importInput.setInputFiles(docxPath);
      await expect(page.getByRole("status")).toContainText(/imported/i, { timeout: 15_000 });
      await expect(page.locator("#resume-print-area")).toContainText("Vikram Nair");
    }

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("5B [BUG-02 repro]: imports a valid text PDF offline without pdfjs-dist 404 error", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "PDF import module load is identical across viewports");
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
    const samplePdfPath = path.join(ARTIFACTS_DIR, "sample-import.pdf");
    fs.writeFileSync(
      samplePdfPath,
      buildMinimalTextPdf([
        "Ananya Rao",
        "Staff Product Designer",
        "ananya.rao@example.com | +1 650 555 0144 | San Francisco, CA",
        "SUMMARY",
        "Design systems leader with 9 years building accessible SaaS products.",
        "EXPERIENCE",
        "Lead Product Designer - Stripe",
        "Jan 2021 - Present",
        "- Built unified design system adopted by 60+ engineers.",
      ]),
    );

    const importInput = page.getByTestId("import-resume-input");
    await importInput.setInputFiles(samplePdfPath);
    await expect(
      page.getByRole("status"),
      "Valid text PDF should import offline cleanly (currently fails with 404 on /node_modules/.vite/deps/pdfjs-dist.js)",
    ).toContainText(/imported/i, { timeout: 15_000 });
    await expect(page.locator("#resume-print-area")).toContainText("Ananya Rao");
  });
});
