/**
 * Server-side Headless Chromium PDF renderer.
 * Supports:
 *   1. Cloudflare Browser Rendering REST API (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN)
 *   2. Self-hosted Gotenberg or custom Playwright PDF endpoint (PDF_RENDERER_URL + optional PDF_RENDERER_TOKEN)
 * Gracefully signals fallback to native browser print if no PDF service is configured.
 */

export interface RenderPdfRequest {
  html: string;
  paperSize: "A4" | "Letter";
  fileName: string;
}

export type RenderPdfResult =
  | {
      ok: true;
      base64Pdf: string;
      fileName: string;
      provider: "cloudflare" | "gotenberg" | "custom";
    }
  | {
      ok: false;
      fallback: "print";
      reason: string;
    };

function readEnv(key: string): string | undefined {
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    return process.env[key];
  }
  return undefined;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function renderResumePdfServer(req: RenderPdfRequest): Promise<RenderPdfResult> {
  const cfAccountId = readEnv("CLOUDFLARE_ACCOUNT_ID");
  const cfApiToken = readEnv("CLOUDFLARE_API_TOKEN");

  // 1. Cloudflare Browser Rendering REST API
  if (cfAccountId && cfApiToken) {
    try {
      const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/browser-rendering/pdf`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfApiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          html: req.html,
          gotoOptions: { waitUntil: "networkidle0" },
          pdfOptions: {
            format: req.paperSize,
            printBackground: true,
            preferCSSPageSize: true,
            margin: { top: "0", right: "0", bottom: "0", left: "0" },
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        return {
          ok: false,
          fallback: "print",
          reason: `Cloudflare PDF rendering failed (${response.status}): ${errText.slice(0, 140)}`,
        };
      }

      const buf = await response.arrayBuffer();
      return {
        ok: true,
        base64Pdf: arrayBufferToBase64(buf),
        fileName: req.fileName,
        provider: "cloudflare",
      };
    } catch (err) {
      return {
        ok: false,
        fallback: "print",
        reason: err instanceof Error ? err.message : "Cloudflare PDF renderer unreachable.",
      };
    }
  }

  // 2. Self-hosted Gotenberg or custom Playwright PDF endpoint
  const rendererUrl = readEnv("PDF_RENDERER_URL");
  const rendererToken = readEnv("PDF_RENDERER_TOKEN");

  if (rendererUrl) {
    try {
      const headers: Record<string, string> = {};
      if (rendererToken) headers["Authorization"] = `Bearer ${rendererToken}`;

      const isGotenberg = /\/forms\/chromium\/convert\/html/i.test(rendererUrl);
      let response: Response;

      if (isGotenberg) {
        const form = new FormData();
        form.append("files", new Blob([req.html], { type: "text/html;charset=utf-8" }), "index.html");
        form.append("preferCssPageSize", "true");
        form.append("printBackground", "true");
        form.append("marginTop", "0");
        form.append("marginBottom", "0");
        form.append("marginLeft", "0");
        form.append("marginRight", "0");
        response = await fetch(rendererUrl, { method: "POST", headers, body: form });
      } else {
        headers["Content-Type"] = "application/json";
        response = await fetch(rendererUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            html: req.html,
            paperSize: req.paperSize,
            printBackground: true,
          }),
        });
      }

      if (!response.ok) {
        return {
          ok: false,
          fallback: "print",
          reason: `PDF service returned HTTP ${response.status}.`,
        };
      }

      const buf = await response.arrayBuffer();
      return {
        ok: true,
        base64Pdf: arrayBufferToBase64(buf),
        fileName: req.fileName,
        provider: isGotenberg ? "gotenberg" : "custom",
      };
    } catch (err) {
      return {
        ok: false,
        fallback: "print",
        reason: err instanceof Error ? err.message : "PDF service unreachable.",
      };
    }
  }

  return {
    ok: false,
    fallback: "print",
    reason: "No server PDF renderer configured (set CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN or PDF_RENDERER_URL).",
  };
}
