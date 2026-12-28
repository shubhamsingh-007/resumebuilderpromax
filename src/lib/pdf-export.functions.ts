import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

z.config({ jitless: true });

export const MAX_PDF_HTML_CHARS = 550_000;

export const renderResumePdfSchema = z.object({
  html: z.string().min(1).max(MAX_PDF_HTML_CHARS),
  pageFormat: z.enum(["A4", "Letter"]).default("A4"),
  fileName: z.string().trim().min(1).max(160).default("Resume.pdf"),
});

export type RenderResumePdfResult =
  | { ok: true; pdfBase64: string; fileName: string }
  | {
      ok: false;
      fallback: true;
      reason: "not_configured" | "quota_or_busy" | "render_failed";
      message?: string;
    };

/**
 * Strips executable markup and unsafe URI schemes from client-supplied resume HTML
 * before sending it to headless Chromium (Cloudflare Browser Run).
 */
export function sanitizeResumeHtmlForPdf(rawHtml: string): string {
  return rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*>/gi, "")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(['"])\s*(?:javascript|vbscript|data:text\/html):[^'"]*\2/gi, '$1="#"');
}

export function isServerPdfConfigured(env: Record<string, string | undefined> = process.env): boolean {
  const accountId = (env["CF_ACCOUNT_ID"] || "").trim();
  const token = (env["CF_BROWSER_RENDERING_API_TOKEN"] || "").trim();
  return Boolean(accountId && token);
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Server-side 1-tap PDF generator powered by Cloudflare Browser Run REST API (/pdf).
 *
 * Security & Resilience:
 * - If CF_ACCOUNT_ID or CF_BROWSER_RENDERING_API_TOKEN is not set, returns { ok: false, fallback: true }
 *   so the client seamlessly falls back to window.print() with zero errors.
 * - Sanitizes HTML (no scripts, iframes, or inline event handlers).
 * - Blocks all external network requests inside headless Chromium except Google Fonts
 *   (fonts.googleapis.com / fonts.gstatic.com) to prevent SSRF.
 */
export const renderResumePdf = createServerFn({ method: "POST" })
  .inputValidator((d) => renderResumePdfSchema.parse(d))
  .handler(async ({ data }): Promise<RenderResumePdfResult> => {
    const accountId = (process.env["CF_ACCOUNT_ID"] || "").trim();
    const apiToken = (process.env["CF_BROWSER_RENDERING_API_TOKEN"] || "").trim();

    if (!accountId || !apiToken) {
      return {
        ok: false,
        fallback: true,
        reason: "not_configured",
      };
    }

    const cleanHtml = sanitizeResumeHtmlForPdf(data.html);
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/browser-run/pdf`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          html: cleanHtml,
          pdfOptions: {
            format: data.pageFormat === "Letter" ? "letter" : "a4",
            printBackground: true,
            preferCSSPageSize: true,
            margin: { top: "0", right: "0", bottom: "0", left: "0" },
          },
          // SSRF guard: only permit Google Fonts CSS/woff2 and data: URIs (inline photos/SVGs).
          allowRequestPattern: [
            "^data:",
            "^https://fonts\\.googleapis\\.com/",
            "^https://fonts\\.gstatic\\.com/",
          ],
          gotoOptions: {
            waitUntil: "networkidle0",
            timeout: 15000,
          },
        }),
      });

      if (response.status === 429 || response.status === 503 || response.status === 402) {
        return {
          ok: false,
          fallback: true,
          reason: "quota_or_busy",
          message: "Server PDF quota reached or temporarily busy.",
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          fallback: true,
          reason: "render_failed",
          message: `PDF renderer returned status ${response.status}.`,
        };
      }

      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (!contentType.includes("application/pdf")) {
        return {
          ok: false,
          fallback: true,
          reason: "render_failed",
          message: "Unexpected non-PDF response from renderer.",
        };
      }

      const arrayBuffer = await response.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      if (bytes.byteLength < 100) {
        return {
          ok: false,
          fallback: true,
          reason: "render_failed",
          message: "Generated PDF was empty.",
        };
      }

      return {
        ok: true,
        pdfBase64: uint8ArrayToBase64(bytes),
        fileName: data.fileName,
      };
    } catch (err) {
      console.warn("Server PDF export failed, falling back to browser print:", err);
      return {
        ok: false,
        fallback: true,
        reason: "render_failed",
        message: err instanceof Error ? err.message : "Network error during PDF rendering.",
      };
    }
  });
