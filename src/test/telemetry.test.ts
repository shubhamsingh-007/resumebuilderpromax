import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
    rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
  },
}));

import { supabase } from "@/integrations/supabase/client";
import {
  BYOK_DEFAULT_TIMEOUT_MS,
  ByokApiError,
  callByokAI,
  classifyRateLimitErrorType,
  defaultByokConfig,
} from "@/lib/byok-ai";
import {
  __resetTelemetryStateForTests,
  checkIsTelemetryAdmin,
  fetchTelemetryDashboard,
  flushTelemetryQueue,
  getOrCreateSessionId,
  getOrCreateVisitorId,
  isLikelyFreeTierProvider,
  sanitizeTelemetryProps,
  setTelemetrySignedIn,
  trackEvent,
  trackEventOncePerSession,
} from "@/lib/telemetry";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("In-house zero-PII telemetry engine", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage());
    vi.stubGlobal("sessionStorage", createMemoryStorage());
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key_123");
    fetchSpy.mockReset();
    fetchSpy.mockResolvedValue(new Response("", { status: 201 }));
    __resetTelemetryStateForTests();
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("generates persistent visitor_id and per-tab session_id", () => {
    const v1 = getOrCreateVisitorId();
    const v2 = getOrCreateVisitorId();
    const s1 = getOrCreateSessionId();
    const s2 = getOrCreateSessionId();
    expect(v1).toBe(v2);
    expect(v1.startsWith("v_")).toBe(true);
    expect(s1).toBe(s2);
    expect(s1.startsWith("s_")).toBe(true);
  });

  it("sanitizes props by stripping email-like PII, nullish values, and capping string length", () => {
    const clean = sanitizeTelemetryProps({
      provider: "gemini",
      email: "founder@example.com",
      longText: "x".repeat(120),
      count: 3.14159,
      ok: true,
      empty: undefined,
      nil: null,
    });
    expect(clean["provider"]).toBe("gemini");
    expect(clean["email"]).toBeUndefined();
    expect((clean["longText"] as string).length).toBe(80);
    expect(clean["count"]).toBe(3.14);
    expect(clean["ok"]).toBe(true);
    expect("empty" in clean).toBe(false);
    expect("nil" in clean).toBe(false);
  });

  it("classifies free-tier vs paid-tier BYOK providers accurately", () => {
    expect(isLikelyFreeTierProvider("gemini", "gemini-helium")).toBe(true);
    expect(isLikelyFreeTierProvider("cloudflare", "@cf/meta/llama-4-scout-17b-16e-instruct")).toBe(
      true,
    );
    expect(isLikelyFreeTierProvider("openrouter", "openrouter/free")).toBe(true);
    expect(isLikelyFreeTierProvider("openrouter", "meta/llama:free")).toBe(true);
    expect(isLikelyFreeTierProvider("openrouter", "anthropic/claude-sonnet-5")).toBe(false);
    expect(isLikelyFreeTierProvider("openai", "gpt-6-luna")).toBe(false);
    expect(isLikelyFreeTierProvider("anthropic", "claude-haiku-5-5")).toBe(false);
  });

  it("batches events and omits Bearer header for sb_publishable_ keys", async () => {
    setTelemetrySignedIn(true);
    trackEvent("export_completed", { format: "pdf", page_format: "a4" });
    trackEvent("customize_used", { panel: "colors" });
    await flushTelemetryQueue(false);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:54321/rest/v1/telemetry_events");
    const headers = init.headers as Record<string, string>;
    expect(headers["apikey"]).toBe("sb_publishable_test_key_123");
    expect(headers["Authorization"]).toBeUndefined();

    const body = JSON.parse(String(init.body)) as Array<Record<string, unknown>>;
    expect(body).toHaveLength(2);
    expect(body[0]?.["event_name"]).toBe("export_completed");
    expect(body[0]?.["is_signed_in"]).toBe(true);
    expect(body[1]?.["event_name"]).toBe("customize_used");
  });

  it("deduplicates once-per-session events and ignores /admin routes", async () => {
    trackEventOncePerSession("customize:colors", "customize_used", { panel: "colors" });
    trackEventOncePerSession("customize:colors", "customize_used", { panel: "colors" });

    window.history.replaceState({}, "", "/admin/analytics");
    trackEvent("session_start");

    await flushTelemetryQueue(false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String((fetchSpy.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body).toHaveLength(1);
    expect(body[0].event_name).toBe("customize_used");
  });

  it("classifies rate-limit / high-demand / quota / timeout errors and tracks BYOK rate-limit outcomes", async () => {
    expect(classifyRateLimitErrorType(new ByokApiError("Too many requests", "Gemini", 429))).toBe(
      "rate_limit_429",
    );
    expect(classifyRateLimitErrorType(new ByokApiError("High demand", "Gemini", 503))).toBe(
      "high_demand_503",
    );
    expect(classifyRateLimitErrorType(new ByokApiError("Billing quota", "OpenAI", 402))).toBe(
      "quota_402",
    );
    expect(
      classifyRateLimitErrorType(new ByokApiError("Gemini request timed out after 30s", "Gemini")),
    ).toBe("timeout");

    // Simulate Gemini 429 that auto-recovers via same-key model fallback
    const aiFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Rate limit exceeded" } }), {
          status: 429,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Recovered OK" }] } }],
          }),
          { status: 200 },
        ),
      );

    const cfg = {
      ...defaultByokConfig("gemini"),
      apiKey: "AIza-test-key",
      model: "gemini-helium",
      autoModelFallback: true,
    };

    const result = await callByokAI({
      config: cfg,
      prompt: "Test",
      expectJson: false,
      fetchImpl: aiFetch,
      timeoutMs: BYOK_DEFAULT_TIMEOUT_MS,
    });
    expect(result).toBe("Recovered OK");

    await flushTelemetryQueue(false);
    const telemetryCall = fetchSpy.mock.calls.find(
      (call) => typeof call[0] === "string" && call[0].endsWith("/rest/v1/telemetry_events"),
    ) as [string, RequestInit] | undefined;
    expect(telemetryCall).toBeDefined();
    const body = JSON.parse(String(telemetryCall![1].body)) as Array<{
      event_name: string;
      props: Record<string, unknown>;
    }>;

    const rateLimitEvt = body.find((e) => e.event_name === "ai_rate_limit_hit");
    const fallbackEvt = body.find((e) => e.event_name === "ai_fallback_used");
    expect(rateLimitEvt).toBeDefined();
    expect(rateLimitEvt?.props["provider"]).toBe("gemini");
    expect(rateLimitEvt?.props["error_type"]).toBe("rate_limit_429");
    expect(rateLimitEvt?.props["likely_free_tier"]).toBe(true);
    expect(rateLimitEvt?.props["outcome"]).toBe("recovered_same_key_model");
    expect(fallbackEvt?.props["kind"]).toBe("model");
  });

  it("checks admin status and fetches dashboard via Supabase RPC", async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
      data: { session: { user: { id: "user-admin-1" } } as never },
      error: null,
    });
    vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: true, error: null } as never);

    const isAdmin = await checkIsTelemetryAdmin(true);
    expect(isAdmin).toBe(true);

    const mockDashboard = {
      window_days: 7,
      audience: "all",
      generated_at: "2026-12-26T00:00:00Z",
      summary: { unique_visitors: 42 },
      daily: [],
      top_features: [],
      funnel: { visited: 42, started_resume: 20, hit_download_gate: 10, signed_up: 8, exported: 7 },
      ai_health: {
        providers: [],
        rate_limited_models: [],
        error_types: { rate_limit_429: 0, high_demand_503: 0, quota_402: 0, timeout: 0 },
        fallback_kinds: { model: 0, key: 0, deprecated: 0 },
      },
      top_templates: [],
      devices: { desktop: 30, mobile: 12 },
    };
    vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: mockDashboard, error: null } as never);

    const dash = await fetchTelemetryDashboard(7, "all");
    expect(dash.summary.unique_visitors).toBe(42);
    expect(supabase.rpc).toHaveBeenLastCalledWith("get_telemetry_dashboard", {
      p_days: 7,
      p_audience: "all",
    });
  });
});
