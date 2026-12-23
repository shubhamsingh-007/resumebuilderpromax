import { describe, expect, it, vi } from "vitest";

import {
  BYOK_PROVIDERS,
  BYOK_STORAGE_KEY,
  callByokAI,
  defaultByokConfig,
  formatProviderApiError,
  isByokConfigured,
  loadByokConfig,
  migrateDeprecatedModel,
  parseJsonFromModelText,
  testByokConnection,
} from "@/lib/byok-ai";
import { isLocalParseWeak, parseResumeTextLocally } from "@/lib/resume-local-parser";

describe("offline local resume parser", () => {
  it("extracts personal details, summary, experience, education, and skill groups offline", () => {
    const sample = `
Alex Rivera
Senior Business Analyst
alex.rivera@example.com | +91 9876543210 | Gurgaon, HR | example.com/alex

SUMMARY
Senior Business Analyst with 4+ years of experience driving end-to-end product delivery.

WORK EXPERIENCE
Acme Health Systems, Business Analyst | Sep 2023 – Present | Gurgaon
• Led requirements and delivery for regulatory releases.
• Facilitated bi-weekly structured business reviews with client BAs.

FinServe Corp, Sales Consultant | Jun 2019 – May 2020 | Gurgaon
• Scaled monthly revenue targets by 13x in 10 months.

EDUCATION
MBA, National School of Management | Jun 2021 – Mar 2023
BBA, City College of Higher Education | Aug 2016 – Apr 2019

SKILLS
Product & Agile Delivery: Roadmap Prioritization, Requirements Elicitation, UAT
Technical Ecosystems: Salesforce, Jira, SQL, Microsoft 365
`;

    const parsed = parseResumeTextLocally(sample);
    expect(parsed.fullName).toBe("Alex Rivera");
    expect(parsed.title).toBe("Senior Business Analyst");
    expect(parsed.email).toBe("alex.rivera@example.com");
    expect(parsed.phone).toContain("9876543210");
    expect(parsed.location).toBe("Gurgaon, HR");
    expect(parsed.summary).toContain("4+ years of experience");
    expect(isLocalParseWeak(parsed)).toBe(false);

    const exp = parsed.sections.find((s) => s.kind === "experience");
    expect(exp?.entries).toHaveLength(2);
    expect(exp?.entries[0]).toMatchObject({
      heading: "Acme Health Systems",
      subheading: "Business Analyst",
      startDate: "2023-09",
      endDate: "",
      current: true,
      location: "Gurgaon",
    });
    expect(exp?.entries[0]?.description).toContain("• Led requirements");

    const edu = parsed.sections.find((s) => s.kind === "education");
    expect(edu?.entries).toHaveLength(2);
    expect(edu?.entries[0]?.startDate).toBe("2021-06");
    expect(edu?.entries[0]?.endDate).toBe("2023-03");

    const skills = parsed.sections.find((s) => s.kind === "skills");
    expect(skills?.groups).toHaveLength(2);
    expect(skills?.groups[0]).toEqual({
      name: "Product & Agile Delivery",
      items: "Roadmap Prioritization, Requirements Elicitation, UAT",
    });
  });

  it("flags weak local parses so BYOK AI fallback can trigger if a user key is configured", () => {
    const weak = parseResumeTextLocally("Just some unstructured words with no headings");
    expect(isLocalParseWeak(weak)).toBe(true);
  });
});

describe("multi-provider BYOK AI engine", () => {
  it("blocks requests cleanly when no user key is configured", async () => {
    await expect(
      callByokAI({
        config: defaultByokConfig("gemini"),
        prompt: "Test",
      }),
    ).rejects.toThrow(/Add your own API key/i);
  });

  it("detects configured state correctly across providers including Cloudflare Workers AI", () => {
    expect(isByokConfigured(defaultByokConfig("gemini"))).toBe(false);
    expect(isByokConfigured({ ...defaultByokConfig("gemini"), apiKey: "test-key" })).toBe(true);
    expect(isByokConfigured({ ...defaultByokConfig("cloudflare"), accountId: "acct123" })).toBe(
      false,
    );
    expect(
      isByokConfigured({
        ...defaultByokConfig("cloudflare"),
        accountId: "acct123",
        apiKey: "cf-tok",
      }),
    ).toBe(true);
    expect(
      isByokConfigured({ ...defaultByokConfig("cloudflare"), baseUrl: "https://example.com/v1" }),
    ).toBe(true);
    expect(
      isByokConfigured({ ...defaultByokConfig("custom"), baseUrl: "http://localhost:11434/v1" }),
    ).toBe(true);
  });

  it("sends Anthropic direct-browser header and extracts fenced JSON", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        content: [{ type: "text", text: '```json\n{"score": 92}\n```' }],
      }),
    })) as unknown as typeof fetch;

    const result = await callByokAI({
      config: { ...defaultByokConfig("anthropic"), apiKey: "test-anthropic-key" },
      prompt: "Analyze",
      expectJson: true,
      fetchImpl: mockFetch,
    });

    expect(result).toEqual({ score: 92 });
    const [url, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(String(url)).toContain("/v1/messages");
    expect((init as RequestInit).headers).toMatchObject({
      "anthropic-dangerous-direct-browser-access": "true",
      "x-api-key": "test-anthropic-key",
    });
  });

  it("routes Cloudflare Workers AI using Account ID or custom Worker wrapper URL", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Polished bullet" } }],
      }),
    })) as unknown as typeof fetch;

    const out = await callByokAI({
      config: {
        ...defaultByokConfig("cloudflare"),
        accountId: "abc123",
        apiKey: "cf-secret",
      },
      prompt: "Polish",
      fetchImpl: mockFetch,
    });
    expect(out).toBe("Polished bullet");
    expect(String((mockFetch as ReturnType<typeof vi.fn>).mock.calls[0]![0])).toContain(
      "/accounts/abc123/ai/v1/chat/completions",
    );

    await callByokAI({
      config: {
        ...defaultByokConfig("cloudflare"),
        baseUrl: "https://example.com/v1",
      },
      prompt: "Polish",
      fetchImpl: mockFetch,
    });
    expect((mockFetch as ReturnType<typeof vi.fn>).mock.calls[1]![0]).toBe(
      "https://example.com/v1/chat/completions",
    );
  });

  it("parses raw or markdown-fenced JSON cleanly", () => {
    expect(parseJsonFromModelText('Here is JSON:\n```json\n{"grade":"A"}\n```')).toEqual({
      grade: "A",
    });
  });

  it("uses current latest default models for all providers", () => {
    const defaults = Object.fromEntries(BYOK_PROVIDERS.map((p) => [p.id, p.defaultModel]));
    expect(defaults).toMatchObject({
      gemini: "gemini-helium",
      openai: "gpt-6-luna",
      anthropic: "claude-haiku-5-5",
      openrouter: "google/gemini-3.7-flash",
      cloudflare: "@cf/meta/llama-4-scout-17b-16e-instruct",
      custom: "llama-3.3-70b-versatile",
    });
  });

  it("auto-migrates deprecated saved models while preserving custom model IDs", () => {
    expect(migrateDeprecatedModel("gemini", "gemini-2.5-pro")).toBe("gemini-4-carbon");
    expect(migrateDeprecatedModel("gemini", "gemini-2.5-flash")).toBe("gemini-helium");
    expect(migrateDeprecatedModel("openai", "gpt-4o-mini")).toBe("gpt-6-luna");
    expect(migrateDeprecatedModel("anthropic", "claude-3-5-haiku-latest")).toBe("claude-haiku-5-5");
    expect(migrateDeprecatedModel("gemini", "my-custom-finetuned-model")).toBe(
      "my-custom-finetuned-model",
    );

    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    });
    try {
      localStorage.setItem(
        BYOK_STORAGE_KEY,
        JSON.stringify({
          provider: "gemini",
          apiKey: "test-key",
          model: "gemini-2.5-pro",
          accountId: "",
          baseUrl: "",
        }),
      );
      const loaded = loadByokConfig();
      expect(loaded.model).toBe("gemini-4-carbon");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("tests live BYOK connection and returns confirmation on valid model reply", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "OK" }] } }],
      }),
    })) as unknown as typeof fetch;

    const result = await testByokConnection(
      { ...defaultByokConfig("gemini"), apiKey: "AIza-test-key" },
      mockFetch,
    );
    expect(result).toMatchObject({
      ok: true,
      provider: "gemini",
      providerLabel: "Gemini",
      model: "gemini-helium",
      reply: "OK",
      message: "API Settings Configured — Gemini Active",
    });
    expect(String((mockFetch as ReturnType<typeof vi.fn>).mock.calls[0]![0])).toContain(
      "/models/gemini-helium:generateContent",
    );
  });

  it("rejects connection test on API error, empty reply, or missing key", async () => {
    await expect(testByokConnection(defaultByokConfig("gemini"))).rejects.toThrow(
      /enter your API key/i,
    );

    const failFetch = vi.fn(async () => ({
      ok: false,
      status: 404,
      text: async () => "Model not found",
    })) as unknown as typeof fetch;

    await expect(
      testByokConnection({ ...defaultByokConfig("gemini"), apiKey: "AIza-test-key" }, failFetch),
    ).rejects.toThrow(/Gemini API error \(404\)/);

    const emptyFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: "   " }] } }] }),
    })) as unknown as typeof fetch;

    await expect(
      testByokConnection({ ...defaultByokConfig("gemini"), apiKey: "AIza-test-key" }, emptyFetch),
    ).rejects.toThrow(/did not return a valid reply/i);
  });

  it("parses JSON error payloads cleanly across Gemini, Cloudflare, and plain-text errors", async () => {
    const gemini503 = JSON.stringify({
      error: {
        code: 503,
        message:
          "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.",
        status: "UNAVAILABLE",
      },
    });
    expect(formatProviderApiError("Gemini", 503, gemini503)).toBe(
      "Gemini API error (503): This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.",
    );

    const cfError = JSON.stringify({ errors: [{ code: 10000, message: "Authentication error" }] });
    expect(formatProviderApiError("Cloudflare AI", 401, cfError)).toBe(
      "Cloudflare AI API error (401): Authentication error",
    );

    expect(formatProviderApiError("OpenAI", 500, "")).toBe(
      "OpenAI API error (500): Request failed",
    );

    const fail503Fetch = vi.fn(async () => ({
      ok: false,
      status: 503,
      text: async () => gemini503,
    })) as unknown as typeof fetch;
    await expect(
      callByokAI({
        config: { ...defaultByokConfig("gemini"), apiKey: "AIza-key" },
        prompt: "Hi",
        fetchImpl: fail503Fetch,
      }),
    ).rejects.toThrow(
      "Gemini API error (503): This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.",
    );
  });

  it("sends Gemini API key in x-goog-api-key header instead of URL query string", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "OK" }] } }],
      }),
    })) as unknown as typeof fetch;

    await callByokAI({
      config: { ...defaultByokConfig("gemini"), apiKey: "AIza-secret-header-key" },
      prompt: "Ping",
      fetchImpl: mockFetch,
    });

    const [url, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(String(url)).not.toContain("AIza-secret-header-key");
    expect(String(url)).not.toContain("?key=");
    expect((init as RequestInit).headers).toMatchObject({
      "x-goog-api-key": "AIza-secret-header-key",
    });
    expect((init as RequestInit).signal).toBeInstanceOf(AbortSignal);
  });

  it("aborts and throws a clear timeout error when an AI provider hangs", async () => {
    const hangingFetch = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    ) as unknown as typeof fetch;

    await expect(
      callByokAI({
        config: { ...defaultByokConfig("openai"), apiKey: "sk-test" },
        prompt: "Hang",
        fetchImpl: hangingFetch,
        timeoutMs: 20,
      }),
    ).rejects.toThrow(/OpenAI request timed out/i);
  });
});
