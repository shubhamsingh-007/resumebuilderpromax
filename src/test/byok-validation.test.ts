import { describe, expect, it } from "vitest";

import {
  ByokApiError,
  computeByokFingerprint,
  defaultByokConfig,
  isByokAuthError,
  isByokVerified,
  markByokVerified,
} from "@/lib/byok-ai";

describe("PR 8: strict BYOK key verification", () => {
  it("treats an unverified key as not verified until markByokVerified is called", () => {
    const raw = { ...defaultByokConfig("gemini"), apiKey: "AIza-untested-key" };
    expect(isByokVerified(raw)).toBe(false);

    const verified = markByokVerified(raw);
    expect(verified.verifiedFingerprint).toBe(computeByokFingerprint(raw));
    expect(isByokVerified(verified)).toBe(true);
  });

  it("invalidates verification immediately if key, model, or provider changes", () => {
    const verified = markByokVerified({
      ...defaultByokConfig("gemini"),
      apiKey: "AIza-valid-key",
    });
    expect(isByokVerified(verified)).toBe(true);
    expect(isByokVerified({ ...verified, apiKey: "AIza-edited-key" })).toBe(false);
    expect(isByokVerified({ ...verified, model: "gemini-2.5-pro" })).toBe(false);
    expect(isByokVerified({ ...verified, provider: "openai" })).toBe(false);
  });

  it("identifies 401/403 and invalid key messages as auth errors", () => {
    expect(isByokAuthError(new ByokApiError("Unauthorized", "Gemini", 401))).toBe(true);
    expect(isByokAuthError(new ByokApiError("Forbidden", "OpenAI", 403))).toBe(true);
    expect(isByokAuthError(new Error("API key not valid. Please pass a valid API key."))).toBe(
      true,
    );
    expect(isByokAuthError(new ByokApiError("Rate limit", "Gemini", 429))).toBe(false);
  });
});
