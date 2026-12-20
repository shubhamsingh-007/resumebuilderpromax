/**
 * Captures the live rendered #resume-print-area DOM and active stylesheets into
 * a self-contained HTML5 document suitable for Headless Chromium PDF rendering.
 */
export function buildStandaloneResumeHtml(paperSize: "A4" | "Letter" = "A4"): string | null {
  if (typeof document === "undefined") return null;
  const source = document.getElementById("resume-print-area");
  if (!source) return null;

  const clone = source.cloneNode(true) as HTMLElement;
  clone.style.transform = "none";
  clone.style.boxShadow = "none";
  clone.style.margin = "0";
  clone.style.borderRadius = "0";

  // Remove interactive/preview-only chrome inside the sheet if any
  clone.querySelectorAll(".no-print").forEach((el) => el.remove());

  // Collect all inline/loaded CSS rules from the current page
  const styleChunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      let cssText = "";
      for (const rule of Array.from(rules)) {
        cssText += `${rule.cssText}\n`;
      }
      if (cssText) styleChunks.push(cssText);
    } catch {
      // Cross-origin stylesheet (e.g., Google Fonts) — preserve via <link> below
    }
  }

  // Preserve external font <link> tags
  const linkTags = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((el) => el.getAttribute("href"))
    .filter((href): href is string => Boolean(href && /^https?:\/\//i.test(href)))
    .map((href) => `<link rel="stylesheet" href="${href.replace(/"/g, "&quot;")}" />`)
    .join("\n  ");

  const pageCss = paperSize === "Letter" ? "8.5in 11in" : "210mm 297mm";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${linkTags}
  <style>
${styleChunks.join("\n")}
@page {
  size: ${pageCss};
  margin: 0;
}
html, body {
  margin: 0;
  padding: 0;
  background: #ffffff !important;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
#resume-print-area {
  transform: none !important;
  box-shadow: none !important;
  margin: 0 !important;
}
  </style>
</head>
<body>
${clone.outerHTML}
</body>
</html>`;
}
