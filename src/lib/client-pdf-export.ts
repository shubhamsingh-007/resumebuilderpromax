import { triggerBlobDownload } from "@/lib/resume-docx";
import { renderResumePdf } from "@/lib/pdf-export.functions";

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Collects active document stylesheets (inlined CSS rules + Google Font links)
 * and wraps the rendered #resume-print-area DOM in a standalone print-ready HTML document.
 */
export function buildPrintableResumeDocument(
  printElement: HTMLElement,
  pageFormat: "A4" | "Letter",
): string {
  const fontLinks: string[] = [];
  const inlineCssChunks: string[] = [];

  if (typeof document !== "undefined") {
    document.querySelectorAll('link[rel="stylesheet"]').forEach((node) => {
      const href = node.getAttribute("href") || "";
      if (href.startsWith("https://fonts.googleapis.com/")) {
        fontLinks.push(`<link rel="stylesheet" href="${href.replace(/"/g, "&quot;")}" />`);
      }
    });

    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = sheet.cssRules;
        if (!rules) continue;
        let sheetText = "";
        for (const rule of Array.from(rules)) {
          sheetText += `${rule.cssText}\n`;
        }
        if (sheetText) inlineCssChunks.push(sheetText);
      } catch {
        // Cross-origin stylesheet (e.g. Google Fonts) — already preserved via <link> above.
      }
    }
  }

  const pageSizeCss = pageFormat === "Letter" ? "letter" : "A4";
  const printOverrideCss = `
    @page { margin: 0; size: ${pageSizeCss}; }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .no-print { display: none !important; }
    .pb-sheet { box-shadow: none !important; }
    #resume-print-area {
      transform: none !important;
      box-shadow: none !important;
      margin: 0 !important;
      --pb-gap: 0px !important;
      min-height: 0 !important;
      height: calc(var(--pb-pages) * var(--pb-page-h) - 0.5mm) !important;
      overflow: hidden !important;
    }
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  ${fontLinks.join("\n  ")}
  <style>
${inlineCssChunks.join("\n")}
${printOverrideCss}
  </style>
</head>
<body>
  ${printElement.outerHTML}
</body>
</html>`;
}

/**
 * Attempts 1-tap server-side PDF generation via Cloudflare Browser Run.
 * Returns true if the PDF file was downloaded directly; returns false if the server
 * renderer is unconfigured, busy, or unavailable so the caller can fall back to window.print().
 */
export async function tryServerPdfDownload({
  fileName,
  pageFormat,
}: {
  fileName: string;
  pageFormat: "A4" | "Letter";
}): Promise<boolean> {
  if (typeof document === "undefined") return false;
  const printEl = document.getElementById("resume-print-area");
  if (!printEl) return false;

  const html = buildPrintableResumeDocument(printEl, pageFormat);
  try {
    const result = await renderResumePdf({
      data: {
        html,
        pageFormat,
        fileName,
      },
    });
    if (!result.ok) return false;
    const bytes = base64ToUint8Array(result.pdfBase64);
    triggerBlobDownload(bytes, result.fileName, "application/pdf");
    return true;
  } catch (err) {
    console.warn("Server PDF download threw, falling back to browser print:", err);
    return false;
  }
}
