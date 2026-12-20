import { describe, expect, it, vi } from "vitest";

import {
  callByokAI,
  defaultByokConfig,
  isByokConfigured,
  parseJsonFromModelText,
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
    expect(isByokConfigured({ ...defaultByokConfig("cloudflare"), accountId: "acct123" })).toBe(false);
    expect(
      isByokConfigured({ ...defaultByokConfig("cloudflare"), accountId: "acct123", apiKey: "cf-tok" }),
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
    expect(parseJsonFromModelText('Here is JSON:\n```json\n{"grade":"A"}\n```')).toEqual({ grade: "A" });
  });
});
