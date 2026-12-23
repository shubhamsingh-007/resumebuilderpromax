import { describe, expect, it } from "vitest";

import { applySecurityHeaders } from "@/server";

describe("SSR HTTP Security Headers (F-04)", () => {
  it("attaches baseline security headers while preserving status, body, and existing headers", async () => {
    const original = new Response("<h1>Hello</h1>", {
      status: 201,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-custom": "keep-me",
      },
    });

    const secured = applySecurityHeaders(original);

    expect(secured.status).toBe(201);
    expect(await secured.text()).toBe("<h1>Hello</h1>");
    expect(secured.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(secured.headers.get("x-custom")).toBe("keep-me");
    expect(secured.headers.get("x-content-type-options")).toBe("nosniff");
    expect(secured.headers.get("x-frame-options")).toBe("DENY");
    expect(secured.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(secured.headers.get("permissions-policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
    expect(secured.headers.get("strict-transport-security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
    const csp = secured.headers.get("content-security-policy");
    expect(csp).toBeTruthy();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("https://fonts.googleapis.com");
    expect(csp).toContain("https://fonts.gstatic.com");
  });

  it("does not overwrite a security header already set by a route", () => {
    const original = new Response("ok", {
      headers: {
        "x-frame-options": "SAMEORIGIN",
        "content-security-policy": "default-src 'none'",
      },
    });

    const secured = applySecurityHeaders(original);
    expect(secured.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(secured.headers.get("content-security-policy")).toBe("default-src 'none'");
  });
});
