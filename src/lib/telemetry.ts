import { supabase } from "@/integrations/supabase/client";

export type TelemetryEventName =
  | "session_start"
  | "session_end"
  | "session_heartbeat"
  | "landing_cta_clicked"
  | "resume_started"
  | "section_edited"
  | "customize_used"
  | "export_completed"
  | "download_gate_shown"
  | "auth_completed"
  | "ai_tool_run"
  | "ai_fallback_used"
  | "ai_rate_limit_hit"
  | "job_added"
  | "job_stage_moved"
  | "app_accent_changed";

export type TelemetryPropValue = string | number | boolean | null | undefined;
export type TelemetryProps = Record<string, TelemetryPropValue>;

export type TelemetryAudience = "all" | "guest" | "signed_in";

export interface TelemetryEventRow {
  visitor_id: string;
  session_id: string;
  event_name: TelemetryEventName;
  is_signed_in: boolean;
  route: string;
  device: "mobile" | "desktop";
  active_seconds: number;
  props: Record<string, string | number | boolean>;
}

export interface TelemetryDashboardSummary {
  unique_visitors: number;
  guest_visitors: number;
  signed_in_visitors: number;
  total_sessions: number;
  avg_active_seconds: number;
  median_active_seconds: number;
  total_exports: number;
  pdf_exports: number;
  docx_exports: number;
  json_exports: number;
  ai_tool_runs: number;
  ai_tool_success: number;
  ai_fallback_recoveries: number;
  ai_rate_limit_hits: number;
  ai_rate_limit_free_tier_hits: number;
  ai_rate_limit_paid_tier_hits: number;
  ai_rate_limit_recovered: number;
  ai_rate_limit_shown_to_user: number;
}

export interface TelemetryDailyPoint {
  day: string;
  guest_visitors: number;
  signed_in_visitors: number;
  total_visitors: number;
  exports: number;
  ai_runs: number;
  rate_limit_hits: number;
}

export interface TelemetryTopFeature {
  feature_key: string;
  events: number;
  unique_visitors: number;
}

export interface TelemetryFunnel {
  visited: number;
  started_resume: number;
  hit_download_gate: number;
  signed_up: number;
  exported: number;
}

export interface TelemetryProviderStat {
  provider: string;
  runs: number;
  successes: number;
  rate_limit_hits: number;
}

export interface TelemetryRateLimitedModel {
  provider: string;
  model: string;
  hits: number;
  free_tier_hits: number;
  recovered_hits: number;
  shown_to_user_hits: number;
}

export interface TelemetryDashboardData {
  window_days: number;
  audience: TelemetryAudience;
  generated_at: string;
  summary: TelemetryDashboardSummary;
  daily: TelemetryDailyPoint[];
  top_features: TelemetryTopFeature[];
  funnel: TelemetryFunnel;
  ai_health: {
    providers: TelemetryProviderStat[];
    rate_limited_models: TelemetryRateLimitedModel[];
    error_types: {
      rate_limit_429: number;
      high_demand_503: number;
      quota_402: number;
      timeout: number;
    };
    fallback_kinds: {
      model: number;
      key: number;
      deprecated: number;
    };
  };
  top_templates: Array<{ template_id: string; starts: number }>;
  devices: { desktop: number; mobile: number };
}

export const VISITOR_ID_STORAGE_KEY = "resumeflow_visitor_id_v1";
export const SESSION_ID_STORAGE_KEY = "resumeflow_session_id_v1";
export const TELEMETRY_OPT_OUT_KEY = "resumeflow_telemetry_opt_out_v1";
const SESSION_STARTED_STORAGE_KEY = "resumeflow_session_started_v1";
const SESSION_ACTIVE_SECONDS_KEY = "resumeflow_session_active_sec_v1";
const SESSION_DEDUPE_STORAGE_KEY = "resumeflow_session_dedupe_v1";

const FLUSH_DEBOUNCE_MS = 2000;
const MAX_BATCH_SIZE = 8;
const HEARTBEAT_INTERVAL_MS = 60_000;
const MAX_PROP_KEYS = 8;
const MAX_PROP_STRING_LENGTH = 80;
const EMAIL_LIKE_REGEX = /\S+@\S+\.\S+/;

let eventQueue: TelemetryEventRow[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let signedInState = false;
let adminCheckCache: { userId: string; isAdmin: boolean } | null = null;

export function isTelemetryOptedOut(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(TELEMETRY_OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setTelemetryOptOut(optOut: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (optOut) {
      window.localStorage.setItem(TELEMETRY_OPT_OUT_KEY, "1");
      window.localStorage.removeItem(VISITOR_ID_STORAGE_KEY);
      window.sessionStorage.removeItem(SESSION_ID_STORAGE_KEY);
      eventQueue = [];
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
    } else {
      window.localStorage.removeItem(TELEMETRY_OPT_OUT_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function generateRandomId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    }
  } catch {
    // fallback below
  }
  const rand = Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${prefix}_${rand.slice(0, 24)}`;
}

export function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "v_ssr_anonymous";
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing && existing.length >= 8 && existing.length <= 64) return existing;
    const created = generateRandomId("v");
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateRandomId("v");
  }
}

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "s_ssr_anonymous";
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
    if (existing && existing.length >= 8 && existing.length <= 64) return existing;
    const created = generateRandomId("s");
    window.sessionStorage.setItem(SESSION_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateRandomId("s");
  }
}

export function sanitizeTelemetryProps(
  props?: TelemetryProps,
): Record<string, string | number | boolean> {
  if (!props) return {};
  const clean: Record<string, string | number | boolean> = {};
  let count = 0;

  for (const [rawKey, value] of Object.entries(props)) {
    if (count >= MAX_PROP_KEYS) break;
    if (value === null || value === undefined) continue;
    const key = rawKey.trim().slice(0, 40);
    if (!key) continue;

    if (typeof value === "boolean") {
      clean[key] = value;
      count += 1;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      clean[key] = Math.round(value * 100) / 100;
      count += 1;
    } else if (typeof value === "string") {
      const trimmed = value.trim().slice(0, MAX_PROP_STRING_LENGTH);
      // Zero-PII safety guard: never allow email-like strings into props
      if (!trimmed || EMAIL_LIKE_REGEX.test(trimmed)) continue;
      clean[key] = trimmed;
      count += 1;
    }
  }

  return clean;
}

export function getNormalizedRoute(): string {
  if (typeof window === "undefined") return "/";
  try {
    const pathname = window.location.pathname || "/";
    return pathname.slice(0, 120);
  } catch {
    return "/";
  }
}

export function getDeviceType(): "mobile" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  return window.innerWidth < 768 ? "mobile" : "desktop";
}

export function isLikelyFreeTierProvider(provider: string, model?: string): boolean {
  const normalizedProvider = provider.toLowerCase();
  const normalizedModel = (model ?? "").toLowerCase();
  if (normalizedProvider === "gemini" || normalizedProvider === "cloudflare") {
    return true;
  }
  if (normalizedProvider === "openrouter") {
    return normalizedModel.includes(":free") || normalizedModel === "openrouter/free";
  }
  return false;
}

export function setTelemetrySignedIn(isSignedIn: boolean): void {
  signedInState = isSignedIn;
  if (!isSignedIn) {
    adminCheckCache = null;
  }
}

function getSupabaseRestConfig(): { url: string; key: string } | null {
  try {
    const url = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "");
    const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
    if (!url || !key) return null;
    return { url, key };
  } catch {
    return null;
  }
}

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function readStoredActiveSeconds(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.sessionStorage.getItem(SESSION_ACTIVE_SECONDS_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, 86400) : 0;
  } catch {
    return 0;
  }
}

function writeStoredActiveSeconds(seconds: number): void {
  if (typeof window === "undefined") return;
  try {
    const clamped = Math.max(0, Math.min(86400, Math.round(seconds)));
    window.sessionStorage.setItem(SESSION_ACTIVE_SECONDS_KEY, String(clamped));
  } catch {
    // ignore storage quota errors
  }
}

export async function flushTelemetryQueue(keepalive = false): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (isTelemetryOptedOut()) {
    eventQueue = [];
    return;
  }
  if (eventQueue.length === 0) return;

  const batch = eventQueue.splice(0, eventQueue.length);
  const config = getSupabaseRestConfig();
  if (!config || typeof fetch !== "function") return;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: config.key,
    Prefer: "return=minimal",
  };

  if (!isNewSupabaseApiKey(config.key)) {
    headers["Authorization"] = `Bearer ${config.key}`;
  }

  try {
    await fetch(`${config.url}/rest/v1/telemetry_events`, {
      method: "POST",
      headers,
      body: JSON.stringify(batch),
      keepalive,
    });
  } catch {
    // Telemetry must never interrupt or break the user experience
  }
}

function scheduleFlush(): void {
  if (eventQueue.length >= MAX_BATCH_SIZE) {
    void flushTelemetryQueue(false);
    return;
  }
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushTelemetryQueue(false);
  }, FLUSH_DEBOUNCE_MS);
}

export function trackEvent(
  eventName: TelemetryEventName,
  props?: TelemetryProps,
  options?: { activeSeconds?: number; immediate?: boolean; keepalive?: boolean },
): void {
  if (typeof window === "undefined" || isTelemetryOptedOut()) return;
  const route = getNormalizedRoute();
  // Do not inflate product visitor metrics when the founder views the admin dashboard
  if (route.startsWith("/admin")) return;

  const row: TelemetryEventRow = {
    visitor_id: getOrCreateVisitorId(),
    session_id: getOrCreateSessionId(),
    event_name: eventName,
    is_signed_in: signedInState,
    route,
    device: getDeviceType(),
    active_seconds: Math.max(
      0,
      Math.min(86400, Math.round(options?.activeSeconds ?? readStoredActiveSeconds())),
    ),
    props: sanitizeTelemetryProps(props),
  };

  eventQueue.push(row);

  if (options?.immediate || options?.keepalive) {
    void flushTelemetryQueue(Boolean(options.keepalive));
  } else {
    scheduleFlush();
  }
}

export function trackEventOncePerSession(
  dedupeKey: string,
  eventName: TelemetryEventName,
  props?: TelemetryProps,
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(SESSION_DEDUPE_STORAGE_KEY);
    const seen = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    window.sessionStorage.setItem(SESSION_DEDUPE_STORAGE_KEY, JSON.stringify([...seen].slice(-64)));
  } catch {
    // fall through if sessionStorage is unavailable
  }
  trackEvent(eventName, props);
}

function getSafeReferrerHost(): string | undefined {
  if (typeof document === "undefined" || !document.referrer) return undefined;
  try {
    const host = new URL(document.referrer).hostname.toLowerCase();
    if (!host || host === window.location.hostname.toLowerCase()) return undefined;
    return host.slice(0, 80);
  } catch {
    return undefined;
  }
}

export function initTelemetrySession(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let visibleSinceMs: number | null = document.visibilityState === "visible" ? Date.now() : null;
  let cumulativeActiveSeconds = readStoredActiveSeconds();
  let lastReportedActiveSeconds = cumulativeActiveSeconds;

  const syncAuthStatus = async () => {
    try {
      const { data } = await supabase.auth.getSession();
      setTelemetrySignedIn(Boolean(data.session?.user));
    } catch {
      // ignore
    }
  };
  void syncAuthStatus();

  const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
    setTelemetrySignedIn(Boolean(session?.user));
  });

  const accumulateVisibleTime = () => {
    if (visibleSinceMs === null) return cumulativeActiveSeconds;
    const now = Date.now();
    const deltaSeconds = Math.max(0, Math.round((now - visibleSinceMs) / 1000));
    visibleSinceMs = document.visibilityState === "visible" ? now : null;
    if (deltaSeconds > 0) {
      cumulativeActiveSeconds = Math.min(86400, cumulativeActiveSeconds + deltaSeconds);
      writeStoredActiveSeconds(cumulativeActiveSeconds);
    }
    return cumulativeActiveSeconds;
  };

  // Fire session_start once per browser tab session
  try {
    const alreadyStarted = window.sessionStorage.getItem(SESSION_STARTED_STORAGE_KEY) === "1";
    if (!alreadyStarted) {
      window.sessionStorage.setItem(SESSION_STARTED_STORAGE_KEY, "1");
      const referrerHost = getSafeReferrerHost();
      trackEvent("session_start", referrerHost ? { referrer_host: referrerHost } : undefined, {
        activeSeconds: 0,
      });
    }
  } catch {
    trackEvent("session_start", undefined, { activeSeconds: 0 });
  }

  const handleVisibilityChange = () => {
    if (document.visibilityState === "hidden") {
      const totalSeconds = accumulateVisibleTime();
      visibleSinceMs = null;
      if (totalSeconds > lastReportedActiveSeconds) {
        lastReportedActiveSeconds = totalSeconds;
        trackEvent("session_end", undefined, {
          activeSeconds: totalSeconds,
          keepalive: true,
        });
      } else {
        void flushTelemetryQueue(true);
      }
    } else {
      visibleSinceMs = Date.now();
    }
  };

  const handlePageHide = () => {
    const totalSeconds = accumulateVisibleTime();
    visibleSinceMs = null;
    if (totalSeconds > lastReportedActiveSeconds) {
      lastReportedActiveSeconds = totalSeconds;
      trackEvent("session_end", undefined, {
        activeSeconds: totalSeconds,
        keepalive: true,
      });
    } else {
      void flushTelemetryQueue(true);
    }
  };

  const heartbeatInterval = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    const totalSeconds = accumulateVisibleTime();
    if (totalSeconds - lastReportedActiveSeconds >= 15) {
      lastReportedActiveSeconds = totalSeconds;
      trackEvent("session_heartbeat", undefined, { activeSeconds: totalSeconds });
    }
  }, HEARTBEAT_INTERVAL_MS);

  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pagehide", handlePageHide);

  return () => {
    clearInterval(heartbeatInterval);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("pagehide", handlePageHide);
    authSub.subscription.unsubscribe();
  };
}

export async function checkIsTelemetryAdmin(forceRefresh = false): Promise<boolean> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) {
      adminCheckCache = null;
      return false;
    }
    if (!forceRefresh && adminCheckCache && adminCheckCache.userId === userId) {
      return adminCheckCache.isAdmin;
    }

    const { data, error } = await (
      supabase.rpc as unknown as (
        fn: string,
        args?: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>
    )("is_telemetry_admin");

    if (error) {
      return false;
    }
    const isAdmin = data === true;
    adminCheckCache = { userId, isAdmin };
    return isAdmin;
  } catch {
    return false;
  }
}

export async function fetchTelemetryDashboard(
  days: number,
  audience: TelemetryAudience,
): Promise<TelemetryDashboardData> {
  const { data, error } = await (
    supabase.rpc as unknown as (
      fn: string,
      args?: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string } | null }>
  )("get_telemetry_dashboard", {
    p_days: days,
    p_audience: audience,
  });

  if (error) {
    throw new Error(error.message || "Could not load telemetry dashboard.");
  }
  if (!data || typeof data !== "object") {
    throw new Error("Empty telemetry dashboard response.");
  }
  return data as TelemetryDashboardData;
}

export function __resetTelemetryStateForTests(): void {
  eventQueue = [];
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  signedInState = false;
  adminCheckCache = null;
}
