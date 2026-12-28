import { describe, expect, it } from "vitest";

import {
  isServerPdfConfigured,
  sanitizeResumeHtmlForPdf,
} from "@/lib/pdf-export.functions";
import { base64ToUint8Array } from "@/lib/client-pdf-export";

describe("PR 7: server-side PDF export helpers", () => {
  it("strips script, iframe, object, embed, inline event handlers, and javascript: URLs", () => {
    const dirty = `
      <!DOCTYPE html>
      <html>
        <head><script>alert(1)</script></head>
        <body onload="evil()">
          <div onclick="steal()">Hello Resume</div>
          <a href="javascript:alert(2)">Link</a>
          <iframe src="https://evil.example/x"></iframe>
          <object data="x"></object>
          <embed src="x" />
        </body>
      </html>
    `;
    const clean = sanitizeResumeHtmlForPdf(dirty);
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).not.toMatch(/<object/i);
    expect(clean).not.toMatch(/<embed/i);
    expect(clean).not.toMatch(/onload=/i);
    expect(clean).not.toMatch(/onclick=/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).toContain("Hello Resume");
  });

  it("reports not configured when CF_ACCOUNT_ID or CF_BROWSER_RENDERING_API_TOKEN is missing", () => {
    expect(isServerPdfConfigured({})).toBe(false);
    expect(isServerPdfConfigured({ CF_ACCOUNT_ID: "abc" })).toBe(false);
    expect(isServerPdfConfigured({ CF_BROWSER_RENDERING_API_TOKEN: "tok" })).toBe(false);
    expect(
      isServerPdfConfigured({
        CF_ACCOUNT_ID: "abc123",
        CF_BROWSER_RENDERING_API_TOKEN: "tok456",
      }),
    ).toBe(true);
  });

  it("decodes base64 PDF payload cleanly into Uint8Array", () => {
    const sample = "%PDF-1.4\n%test";
    const bytes = base64ToUint8Array(btoa(sample));
    const decoded = new TextDecoder().decode(bytes);
    expect(decoded).toBe(sample);
  });
});
