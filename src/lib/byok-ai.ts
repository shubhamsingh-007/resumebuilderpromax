/**
 * Client-side Multi-Provider BYOK AI engine.
 * All requests run directly from the user's browser to their chosen AI provider
 * using their own API key stored exclusively in localStorage.
 * Zero developer keys or server-side AI credits are ever used.
 */

import {
  BUNDLED_AI_MODEL_CATALOG,
  getActiveModelCatalog,
  triggerBackgroundModelCatalogRefresh,
  type AiModelOption,
} from "@/lib/ai-model-catalog";
import { isLikelyFreeTierProvider, trackEvent } from "@/lib/telemetry";

export type ByokProvider =
  "gemini" | "openai" | "anthropic" | "openrouter" | "cloudflare" | "custom";

export interface ByokEndpointConfig {
  provider: ByokProvider;
  apiKey: string;
  model: string;
  /** Required for Cloudflare Workers AI (unless a full custom Worker/Gateway URL is given). */
  accountId: string;
  /** Used for Custom OpenAI-compatible endpoints (Groq, Mistral, Ollama, LM Studio) or optional Cloudflare AI Gateway / Worker wrapper URL. */
  baseUrl: string;
}

export interface ByokConfig extends ByokEndpointConfig {
  /** Automatically step down to a lower-cost sibling model on the same key when busy (default true). */
  autoModelFallback?: boolean;
  /** Optional backup provider/key used automatically when the primary hits rate limits, high demand, or transient outages. */
  fallback?: ByokEndpointConfig | null;
  /** Hash fingerprint recorded only after testByokConnection succeeds for the current endpoint config. */
  verifiedFingerprint?: string;
}

export interface ByokFallbackEventDetail {
  kind: "model" | "key" | "deprecated";
  primaryProvider: ByokProvider;
  primaryLabel: string;
  primaryModel: string;
  fallbackProvider: ByokProvider;
  fallbackLabel: string;
  fallbackModel: string;
  reason: string;
}

export const BYOK_FALLBACK_EVENT = "resumeflow:byok-fallback-used";
export const BYOK_AUTH_INVALID_EVENT = "resumeflow:byok-auth-invalid";

export interface ProviderPreset {
  id: ByokProvider;
  label: string;
  shortLabel: string;
  defaultModel: string;
  models: AiModelOption[];
  keyPlaceholder: string;
  keyLabel: string;
  keyRequired: boolean;
  keyUrl?: string;
  needsAccountId?: boolean;
  needsBaseUrl?: boolean;
  optionalBaseUrl?: boolean;
  baseUrlPlaceholder?: string;
  helpText: string;
}

interface ProviderStaticMeta {
  id: ByokProvider;
  label: string;
  shortLabel: string;
  keyPlaceholder: string;
  keyLabel: string;
  keyRequired: boolean;
  keyUrl?: string;
  needsAccountId?: boolean;
  needsBaseUrl?: boolean;
  optionalBaseUrl?: boolean;
  baseUrlPlaceholder?: string;
  helpText: string;
}

const PROVIDER_STATIC_META: ProviderStaticMeta[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    keyPlaceholder: "AIzaSy...",
    keyLabel: "Gemini API Key",
    keyRequired: true,
    keyUrl: "https://aistudio.google.com/apikey",
    helpText: "Create a free or paid key in Google AI Studio. Sent directly to Google's API.",
  },
  {
    id: "openai",
    label: "OpenAI (GPT)",
    shortLabel: "OpenAI",
    keyPlaceholder: "sk-...",
    keyLabel: "OpenAI API Key",
    keyRequired: true,
    keyUrl: "https://platform.openai.com/api-keys",
    helpText: "Sent directly from your browser to api.openai.com.",
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    shortLabel: "Claude",
    keyPlaceholder: "sk-ant-...",
    keyLabel: "Anthropic API Key",
    keyRequired: true,
    keyUrl: "https://console.anthropic.com/settings/keys",
    helpText: "Uses Anthropic's direct browser access header. Key never touches our server.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    shortLabel: "OpenRouter",
    keyPlaceholder: "sk-or-v1-...",
    keyLabel: "OpenRouter API Key",
    keyRequired: true,
    keyUrl: "https://openrouter.ai/keys",
    helpText: "Access 200+ models (including free tiers) through openrouter.ai.",
  },
  {
    id: "cloudflare",
    label: "Cloudflare Workers AI",
    shortLabel: "Cloudflare AI",
    keyPlaceholder: "Cloudflare API Token (optional for custom Worker)",
    keyLabel: "API Token",
    keyRequired: false,
    keyUrl: "https://dash.cloudflare.com/profile/api-tokens",
    needsAccountId: true,
    optionalBaseUrl: true,
    baseUrlPlaceholder: "https://your-worker.workers.dev/v1 (optional wrapper/gateway URL)",
    helpText:
      "Enter Account ID + API Token for Cloudflare Workers AI, or paste your own Cloudflare Worker / AI Gateway OpenAI-compatible wrapper URL.",
  },
  {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    shortLabel: "Custom AI",
    keyPlaceholder: "API key (leave blank for local Ollama)",
    keyLabel: "API Key (Optional)",
    keyRequired: false,
    needsBaseUrl: true,
    baseUrlPlaceholder: "https://api.groq.com/openai/v1 or http://localhost:11434/v1",
    helpText: "Works with Groq, Mistral, Together, Fireworks, local Ollama, or LM Studio.",
  },
];

function buildProviderPreset(
  meta: ProviderStaticMeta,
  catalog = getActiveModelCatalog(),
): ProviderPreset {
  const entry = catalog.providers[meta.id] ?? BUNDLED_AI_MODEL_CATALOG.providers[meta.id];
  return {
    ...meta,
    defaultModel: entry.defaultModel,
    models: entry.models,
  };
}

/** Static bundled snapshot exported for backwards compatibility. Prefer `getByokProviders()` for live catalog updates. */
export const BYOK_PROVIDERS: ProviderPreset[] = PROVIDER_STATIC_META.map((meta) =>
  buildProviderPreset(meta, BUNDLED_AI_MODEL_CATALOG),
);

/** Returns provider presets hydrated from the active (cached/remote or bundled) model catalog. */
export function getByokProviders(): ProviderPreset[] {
  const catalog = getActiveModelCatalog();
  return PROVIDER_STATIC_META.map((meta) => buildProviderPreset(meta, catalog));
}

export function getProviderPreset(provider: ByokProvider): ProviderPreset {
  const meta = PROVIDER_STATIC_META.find((p) => p.id === provider) ?? PROVIDER_STATIC_META[0]!;
  return buildProviderPreset(meta, getActiveModelCatalog());
}

/**
 * Returns the cost-safe same-key step-down models for a provider/model pair (max 2 hops).
 * Always empty for `custom` endpoints or models already at the lowest tier.
 */
export function getModelFallbackChain(provider: ByokProvider, model: string): string[] {
  if (provider === "custom") return [];
  const trimmed = model.trim();
  if (!trimmed) return [];
  const entry = getActiveModelCatalog().providers[provider];
  const hops = entry?.fallbackChains[trimmed] ?? [];
  return hops.filter((m) => m && m !== trimmed).slice(0, 2);
}

export function migrateDeprecatedModel(provider: ByokProvider, model: string): string {
  const trimmed = model.trim();
  if (!trimmed) return getProviderPreset(provider).defaultModel;
  const migrations = getActiveModelCatalog().providers[provider]?.migrations;
  const replacement = migrations?.[trimmed.toLowerCase()];
  return replacement ?? trimmed;
}

export const BYOK_STORAGE_KEY = "resumeflow_byok_config_v2";
const LEGACY_KEY_STORAGE = "resumeflow_byok_key_v1";
const LEGACY_MODEL_STORAGE = "resumeflow_byok_model_v1";

export function defaultByokEndpoint(provider: ByokProvider = "gemini"): ByokEndpointConfig {
  const preset = getProviderPreset(provider);
  return {
    provider: preset.id,
    apiKey: "",
    model: preset.defaultModel,
    accountId: "",
    baseUrl: "",
  };
}

export function defaultByokConfig(provider: ByokProvider = "gemini"): ByokConfig {
  return {
    ...defaultByokEndpoint(provider),
    autoModelFallback: true,
  };
}

function normalizeByokEndpoint(
  raw: Partial<ByokEndpointConfig> | null | undefined,
  defaultProvider: ByokProvider = "gemini",
): ByokEndpointConfig {
  const provider: ByokProvider = PROVIDER_STATIC_META.some((p) => p.id === raw?.provider)
    ? (raw!.provider as ByokProvider)
    : defaultProvider;
  const preset = getProviderPreset(provider);
  const savedModel =
    typeof raw?.model === "string" && raw.model.trim() ? raw.model.trim() : preset.defaultModel;
  return {
    provider,
    apiKey: typeof raw?.apiKey === "string" ? raw.apiKey : "",
    model: migrateDeprecatedModel(provider, savedModel),
    accountId: typeof raw?.accountId === "string" ? raw.accountId : "",
    baseUrl: typeof raw?.baseUrl === "string" ? raw.baseUrl : "",
  };
}

function sanitizeByokEndpoint(endpoint: ByokEndpointConfig): ByokEndpointConfig {
  return {
    provider: endpoint.provider,
    apiKey: endpoint.apiKey.trim(),
    model: endpoint.model.trim() || getProviderPreset(endpoint.provider).defaultModel,
    accountId: endpoint.accountId.trim(),
    baseUrl: endpoint.baseUrl.trim(),
  };
}

export function loadByokConfig(): ByokConfig {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ByokConfig>;
      const primary = normalizeByokEndpoint(parsed, "gemini");
      const autoModelFallback = parsed.autoModelFallback !== false;
      const fallback =
        parsed.fallback && typeof parsed.fallback === "object"
          ? normalizeByokEndpoint(parsed.fallback, "openrouter")
          : null;
      const verifiedFingerprint =
        typeof parsed.verifiedFingerprint === "string" && parsed.verifiedFingerprint.trim()
          ? parsed.verifiedFingerprint.trim()
          : undefined;
      return {
        ...primary,
        autoModelFallback,
        ...(fallback && isByokConfigured(fallback) ? { fallback } : {}),
        ...(verifiedFingerprint ? { verifiedFingerprint } : {}),
      };
    }
    // Migrate legacy Gemini-only localStorage settings if present
    const legacyKey = localStorage.getItem(LEGACY_KEY_STORAGE) || "";
    const legacyModel =
      localStorage.getItem(LEGACY_MODEL_STORAGE) || getProviderPreset("gemini").defaultModel;
    if (legacyKey) {
      return {
        provider: "gemini",
        apiKey: legacyKey,
        model: migrateDeprecatedModel("gemini", legacyModel),
        accountId: "",
        baseUrl: "",
        autoModelFallback: true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return defaultByokConfig("gemini");
}

export function saveByokConfig(config: ByokConfig): void {
  try {
    const cleanPrimary = sanitizeByokEndpoint(config);
    const autoModelFallback = config.autoModelFallback !== false;
    const cleanFallback = config.fallback ? sanitizeByokEndpoint(config.fallback) : null;
    const verifiedFingerprint =
      config.verifiedFingerprint &&
      config.verifiedFingerprint === computeByokFingerprint(cleanPrimary)
        ? config.verifiedFingerprint
        : undefined;
    const clean: ByokConfig = {
      ...cleanPrimary,
      autoModelFallback,
      ...(cleanFallback && isByokConfigured(cleanFallback) ? { fallback: cleanFallback } : {}),
      ...(verifiedFingerprint ? { verifiedFingerprint } : {}),
    };
    localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
}

export function clearByokConfig(): void {
  try {
    localStorage.removeItem(BYOK_STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY_STORAGE);
    localStorage.removeItem(LEGACY_MODEL_STORAGE);
  } catch {
    // ignore storage errors
  }
}

export function isByokConfigured(config: ByokEndpointConfig): boolean {
  const key = config.apiKey.trim();
  const baseUrl = config.baseUrl.trim();
  const accountId = config.accountId.trim();
  if (config.provider === "custom") return Boolean(baseUrl);
  if (config.provider === "cloudflare") {
    return Boolean(baseUrl) || (Boolean(accountId) && Boolean(key));
  }
  return Boolean(key);
}

function fnv1aHex(input: string, seed: number): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function computeByokFingerprint(endpoint: ByokEndpointConfig): string {
  const clean = sanitizeByokEndpoint(endpoint);
  const canonical = `${clean.provider}|${clean.model}|${clean.accountId}|${clean.baseUrl}|${clean.apiKey}`;
  return `v1:${fnv1aHex(canonical, 0x811c9dc5)}${fnv1aHex(canonical, 0x9e3779b1)}`;
}

export function markByokVerified(config: ByokConfig): ByokConfig {
  const cleanPrimary = sanitizeByokEndpoint(config);
  return {
    ...config,
    ...cleanPrimary,
    verifiedFingerprint: computeByokFingerprint(cleanPrimary),
  };
}

export function isByokVerified(config: ByokConfig): boolean {
  if (!isByokConfigured(config)) return false;
  if (!config.verifiedFingerprint) return false;
  return config.verifiedFingerprint === computeByokFingerprint(config);
}

export function hasByokFallback(config: ByokConfig): boolean {
  return Boolean(config.fallback && isByokConfigured(config.fallback));
}

/** Extracts valid JSON even if a model wrapped it in ```json ... ``` fences. */
export function parseJsonFromModelText(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf("{");
    const firstBracket = trimmed.indexOf("[");
    const start =
      firstBrace >= 0 && (firstBracket < 0 || firstBrace < firstBracket)
        ? firstBrace
        : firstBracket;
    if (start >= 0) {
      const end = trimmed[start] === "{" ? trimmed.lastIndexOf("}") : trimmed.lastIndexOf("]");
      if (end > start) {
        return JSON.parse(trimmed.slice(start, end + 1));
      }
    }
    throw new Error("The AI model returned an invalid JSON response. Please try again.");
  }
}

function buildChatCompletionsUrl(baseUrl: string): string {
  const clean = baseUrl.replace(/\/+$/, "");
  if (clean.endsWith("/chat/completions")) return clean;
  return `${clean}/chat/completions`;
}

/**
 * Extracts a clean, human-readable error message from JSON or plain-text API error payloads
 * across Gemini, OpenAI, Anthropic, OpenRouter, Cloudflare Workers AI, and custom endpoints.
 */
export function formatProviderApiError(
  providerLabel: string,
  status: number,
  rawBody: string,
): string {
  const trimmed = rawBody.trim();
  let detail = "";

  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const errObj = parsed["error"];
      const errsArr = parsed["errors"];
      if (
        errObj &&
        typeof errObj === "object" &&
        typeof (errObj as Record<string, unknown>)["message"] === "string"
      ) {
        detail = String((errObj as Record<string, unknown>)["message"]).trim();
      } else if (typeof errObj === "string" && errObj.trim()) {
        detail = errObj.trim();
      } else if (
        Array.isArray(errsArr) &&
        errsArr.length > 0 &&
        errsArr[0] &&
        typeof errsArr[0] === "object" &&
        typeof (errsArr[0] as Record<string, unknown>)["message"] === "string"
      ) {
        detail = String((errsArr[0] as Record<string, unknown>)["message"]).trim();
      } else if (typeof parsed["message"] === "string" && parsed["message"].trim()) {
        detail = parsed["message"].trim();
      } else if (typeof parsed["detail"] === "string" && parsed["detail"].trim()) {
        detail = parsed["detail"].trim();
      }
    } catch {
      // Not JSON — fall back to collapsed plain text
    }

    if (!detail) {
      const singleLine = trimmed.replace(/\s+/g, " ");
      detail = singleLine.length > 240 ? `${singleLine.slice(0, 237)}...` : singleLine;
    }
  }

  return `${providerLabel} API error (${status}): ${detail || "Request failed"}`;
}

export class ByokApiError extends Error {
  readonly status: number | undefined;
  readonly providerLabel: string;

  constructor(message: string, providerLabel: string, status?: number) {
    super(message);
    this.name = "ByokApiError";
    this.providerLabel = providerLabel;
    this.status = status;
  }
}

const FALLBACK_HTTP_STATUSES = new Set([402, 429, 500, 502, 503, 504, 529]);
const FALLBACK_MESSAGE_PATTERN =
  /high demand|rate[\s_-]?limit|too many requests|quota|overloaded|capacity|temporarily unavailable|resource[\s_-]?exhausted|busy|try again later|timed out|credit balance|insufficient[\s_-]?quota|failed to fetch|networkerror/i;

const ACCOUNT_WIDE_QUOTA_PATTERN =
  /credit balance|insufficient[\s_-]?quota|payment required|billing|exceeded your current quota/i;

const MODEL_DEPRECATED_OR_NOT_FOUND_PATTERN =
  /model[\s\S]{0,40}(not found|does not exist|deprecated|decommissioned|retired|no longer available|not supported for generatecontent)/i;

/**
 * Determines whether a primary provider error should automatically trigger fallback
 * (rate limits, high demand, quota, transient server outages, timeouts, or network drops).
 */
export function shouldTriggerByokFallback(error: unknown): boolean {
  if (error instanceof ByokApiError && error.status !== undefined) {
    if (FALLBACK_HTTP_STATUSES.has(error.status)) return true;
  }
  const message = error instanceof Error ? error.message : String(error ?? "");
  return FALLBACK_MESSAGE_PATTERN.test(message);
}

/**
 * Detects account-wide billing/credit exhaustion errors where trying a sibling model on the
 * same API key would also fail, so we should jump straight to Tier 2 (fallback API key).
 */
export function isAccountWideQuotaError(error: unknown): boolean {
  if (error instanceof ByokApiError && error.status === 402) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return ACCOUNT_WIDE_QUOTA_PATTERN.test(message);
}

/**
 * Detects retired or non-existent model errors (HTTP 404 or provider deprecation messages)
 * so we can self-heal once to the provider's migrated or recommended model on the same key.
 */
export function isModelDeprecatedOrNotFoundError(error: unknown): boolean {
  if (error instanceof ByokApiError && error.status === 404) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return MODEL_DEPRECATED_OR_NOT_FOUND_PATTERN.test(message);
}

const BYOK_AUTH_ERROR_PATTERN =
  /invalid[\s_-]?api[\s_-]?key|api[\s_-]?key[\s_-]?(?:not\s+valid|invalid)|unauthorized|forbidden|authentication|invalid[\s_-]?x-api-key|permission[\s_-]?denied/i;

export function isByokAuthError(error: unknown): boolean {
  if (error instanceof ByokApiError && (error.status === 401 || error.status === 403)) {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error ?? "");
  return BYOK_AUTH_ERROR_PATTERN.test(message);
}

export type AiRateLimitErrorType = "rate_limit_429" | "high_demand_503" | "quota_402" | "timeout";

export function classifyRateLimitErrorType(error: unknown): AiRateLimitErrorType | null {
  if (error instanceof ByokApiError && error.status !== undefined) {
    if (error.status === 429) return "rate_limit_429";
    if (error.status === 503 || error.status === 529) return "high_demand_503";
    if (error.status === 402) return "quota_402";
  }
  const message = (error instanceof Error ? error.message : String(error ?? "")).toLowerCase();
  if (message.includes("timed out")) return "timeout";
  if (
    message.includes("rate limit") ||
    message.includes("rate_limit") ||
    message.includes("too many requests") ||
    message.includes("resource_exhausted")
  ) {
    return "rate_limit_429";
  }
  if (
    message.includes("high demand") ||
    message.includes("overloaded") ||
    message.includes("capacity") ||
    message.includes("busy")
  ) {
    return "high_demand_503";
  }
  if (
    message.includes("quota") ||
    message.includes("credit balance") ||
    message.includes("billing")
  ) {
    return "quota_402";
  }
  return null;
}

export const BYOK_DEFAULT_TIMEOUT_MS = 30_000;

export interface CallByokAIOptions {
  config: ByokConfig;
  systemPrompt?: string;
  prompt: string;
  /** Gemini-style schema (also used as a hint for JSON-output providers). */
  jsonSchema?: Record<string, unknown>;
  expectJson?: boolean;
  fetchImpl?: typeof fetch;
  /** Request timeout in milliseconds (defaults to 30s). */
  timeoutMs?: number;
  /** Set false to disable automatic failover (used when testing an individual key). */
  allowFallback?: boolean;
  /** Optional hook invoked whenever a request automatically succeeds via a backup model or fallback key. */
  onFallbackUsed?: (detail: ByokFallbackEventDetail) => void;
}

function emitFallbackEvent(
  detail: ByokFallbackEventDetail,
  onFallbackUsed?: (detail: ByokFallbackEventDetail) => void,
): void {
  onFallbackUsed?.(detail);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<ByokFallbackEventDetail>(BYOK_FALLBACK_EVENT, { detail }));
  }
}

function persistAutoMigratedModel(
  provider: ByokProvider,
  oldModel: string,
  newModel: string,
): void {
  try {
    if (typeof localStorage === "undefined") return;
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return;
    const saved = loadByokConfig();
    if (saved.provider === provider && saved.model === oldModel) {
      const wasVerified = isByokVerified(saved);
      const updated: ByokConfig = { ...saved, model: newModel };
      saveByokConfig(wasVerified ? markByokVerified(updated) : updated);
    }
  } catch {
    // ignore storage errors
  }
}

function invalidateSavedByokVerification(): void {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(BYOK_STORAGE_KEY);
      if (raw) {
        const saved = loadByokConfig();
        if (saved.verifiedFingerprint) {
          const { verifiedFingerprint: _ignored, ...rest } = saved;
          saveByokConfig(rest);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(BYOK_AUTH_INVALID_EVENT));
  }
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  providerLabel: string,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
      throw new ByokApiError(
        `${providerLabel} request timed out after ${Math.max(1, Math.round(timeoutMs / 1000))}s. Please try again.`,
        providerLabel,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callSingleByokEndpoint({
  endpoint,
  systemPrompt,
  prompt,
  jsonSchema,
  expectJson,
  fetchImpl,
  timeoutMs,
}: {
  endpoint: ByokEndpointConfig;
  systemPrompt: string;
  prompt: string;
  jsonSchema?: Record<string, unknown> | undefined;
  expectJson: boolean;
  fetchImpl: typeof fetch;
  timeoutMs: number;
}): Promise<unknown> {
  const preset = getProviderPreset(endpoint.provider);
  const model = endpoint.model.trim() || preset.defaultModel;
  const apiKey = endpoint.apiKey.trim();

  const jsonInstruction = expectJson
    ? `${systemPrompt ? `${systemPrompt}\n\n` : ""}Return ONLY valid JSON with no markdown fences or extra commentary.`
    : systemPrompt;

  // 1. Google Gemini (send API key via x-goog-api-key header, never in the URL query string)
  if (endpoint.provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
      ...(expectJson
        ? {
            generationConfig: {
              responseMimeType: "application/json",
              ...(jsonSchema ? { responseSchema: jsonSchema } : {}),
            },
          }
        : {}),
    };

    const response = await fetchWithTimeout(
      fetchImpl,
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
      },
      timeoutMs,
      "Gemini",
    );
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new ByokApiError(
        formatProviderApiError("Gemini", response.status, errText),
        "Gemini",
        response.status,
      );
    }
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty response from Gemini.");
    return expectJson ? parseJsonFromModelText(text) : text;
  }

  // 2. Anthropic Claude (Direct browser access)
  if (endpoint.provider === "anthropic") {
    const response = await fetchWithTimeout(
      fetchImpl,
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          ...(jsonInstruction ? { system: jsonInstruction } : {}),
          messages: [{ role: "user", content: prompt }],
        }),
      },
      timeoutMs,
      "Anthropic",
    );
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new ByokApiError(
        formatProviderApiError("Anthropic", response.status, errText),
        "Anthropic",
        response.status,
      );
    }
    const data = (await response.json()) as {
      content?: { type?: string; text?: string }[];
    };
    const text = data?.content?.find((c) => c.type === "text")?.text;
    if (!text) throw new Error("Empty response from Anthropic.");
    return expectJson ? parseJsonFromModelText(text) : text;
  }

  // 3. OpenAI, OpenRouter, Cloudflare Workers AI, and Custom OpenAI-Compatible
  let url: string;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (endpoint.provider === "openai") {
    url = "https://api.openai.com/v1/chat/completions";
    headers["Authorization"] = `Bearer ${apiKey}`;
  } else if (endpoint.provider === "openrouter") {
    url = "https://openrouter.ai/api/v1/chat/completions";
    headers["Authorization"] = `Bearer ${apiKey}`;
    headers["X-Title"] = "Resume Typeset";
  } else if (endpoint.provider === "cloudflare") {
    if (endpoint.baseUrl.trim()) {
      url = buildChatCompletionsUrl(endpoint.baseUrl.trim());
    } else {
      const acct = endpoint.accountId.trim();
      if (!acct) throw new Error("Enter your Cloudflare Account ID or a custom Worker URL.");
      url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(acct)}/ai/v1/chat/completions`;
    }
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
  } else {
    // custom OpenAI-compatible
    const base = endpoint.baseUrl.trim();
    if (!base) throw new Error("Enter a Base URL for your custom OpenAI-compatible endpoint.");
    url = buildChatCompletionsUrl(base);
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const messages: { role: "system" | "user"; content: string }[] = [];
  if (jsonInstruction) messages.push({ role: "system", content: jsonInstruction });
  messages.push({ role: "user", content: prompt });

  const body: Record<string, unknown> = {
    model,
    messages,
    ...(expectJson && (endpoint.provider === "openai" || endpoint.provider === "openrouter")
      ? { response_format: { type: "json_object" } }
      : {}),
  };

  const response = await fetchWithTimeout(
    fetchImpl,
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
    timeoutMs,
    preset.shortLabel,
  );
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new ByokApiError(
      formatProviderApiError(preset.shortLabel, response.status, errText),
      preset.shortLabel,
      response.status,
    );
  }
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    result?: { response?: string };
  };
  const text = data?.choices?.[0]?.message?.content ?? data?.result?.response;
  if (!text) throw new Error(`Empty response from ${preset.shortLabel}.`);
  return expectJson ? parseJsonFromModelText(text) : text;
}

export async function callByokAI({
  config,
  systemPrompt = "",
  prompt,
  jsonSchema,
  expectJson = Boolean(jsonSchema),
  fetchImpl = fetch,
  timeoutMs = BYOK_DEFAULT_TIMEOUT_MS,
  allowFallback = true,
  onFallbackUsed,
}: CallByokAIOptions): Promise<unknown> {
  if (!isByokConfigured(config)) {
    throw new Error("Add your own API key in AI Tools → API Settings (BYOK) to use AI features.");
  }

  const primaryPreset = getProviderPreset(config.provider);
  const primaryModel = config.model.trim() || primaryPreset.defaultModel;
  const primaryLabel = primaryPreset.shortLabel;

  try {
    return await callSingleByokEndpoint({
      endpoint: { ...config, model: primaryModel },
      systemPrompt,
      prompt,
      jsonSchema,
      expectJson,
      fetchImpl,
      timeoutMs,
    });
  } catch (primaryErr) {
    const isFallbackError = shouldTriggerByokFallback(primaryErr);
    const isDeprecatedError = isModelDeprecatedOrNotFoundError(primaryErr);
    const rateLimitErrorType = classifyRateLimitErrorType(primaryErr);
    const likelyFreeTier = isLikelyFreeTierProvider(config.provider, primaryModel);

    const trackRateLimitOutcome = (
      outcome: "recovered_same_key_model" | "recovered_fallback_key" | "shown_to_user",
    ) => {
      if (!rateLimitErrorType) return;
      trackEvent("ai_rate_limit_hit", {
        provider: config.provider,
        model: primaryModel,
        error_type: rateLimitErrorType,
        likely_free_tier: likelyFreeTier,
        outcome,
      });
    };

    // Silently refresh the remote model catalog in the background on provider/model errors
    // so subsequent requests have the latest defaults, chains, and migrations.
    if (isFallbackError || isDeprecatedError) {
      triggerBackgroundModelCatalogRefresh({ force: true });
    }

    if (!allowFallback) {
      throw primaryErr;
    }

    if (isByokAuthError(primaryErr)) {
      invalidateSavedByokVerification();
    }

    const reason = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);

    // Path A: Self-healing 404 / retired model recovery on the same key
    if (isDeprecatedError && config.provider !== "custom") {
      const migrated = migrateDeprecatedModel(config.provider, primaryModel);
      const replacementModel = migrated !== primaryModel ? migrated : primaryPreset.defaultModel;

      if (replacementModel && replacementModel !== primaryModel) {
        try {
          const recovered = await callSingleByokEndpoint({
            endpoint: { ...config, model: replacementModel },
            systemPrompt,
            prompt,
            jsonSchema,
            expectJson,
            fetchImpl,
            timeoutMs,
          });
          persistAutoMigratedModel(config.provider, primaryModel, replacementModel);
          trackEvent("ai_fallback_used", {
            kind: "deprecated",
            primary_model: primaryModel,
            fallback_model: replacementModel,
          });
          emitFallbackEvent(
            {
              kind: "deprecated",
              primaryProvider: config.provider,
              primaryLabel,
              primaryModel,
              fallbackProvider: config.provider,
              fallbackLabel: primaryLabel,
              fallbackModel: replacementModel,
              reason,
            },
            onFallbackUsed,
          );
          return recovered;
        } catch {
          // If recovery also fails, rethrow the original error
        }
      }
      throw primaryErr;
    }

    if (!isFallbackError) {
      trackRateLimitOutcome("shown_to_user");
      throw primaryErr;
    }

    // Path B (Tier 1): Same-key cost-safe model step-down (skipped on account-wide billing/quota errors)
    if (config.autoModelFallback !== false && !isAccountWideQuotaError(primaryErr)) {
      const backupModels = getModelFallbackChain(config.provider, primaryModel);
      for (const backupModel of backupModels) {
        try {
          const result = await callSingleByokEndpoint({
            endpoint: { ...config, model: backupModel },
            systemPrompt,
            prompt,
            jsonSchema,
            expectJson,
            fetchImpl,
            timeoutMs,
          });
          trackRateLimitOutcome("recovered_same_key_model");
          trackEvent("ai_fallback_used", {
            kind: "model",
            primary_model: primaryModel,
            fallback_model: backupModel,
          });
          emitFallbackEvent(
            {
              kind: "model",
              primaryProvider: config.provider,
              primaryLabel,
              primaryModel,
              fallbackProvider: config.provider,
              fallbackLabel: primaryLabel,
              fallbackModel: backupModel,
              reason,
            },
            onFallbackUsed,
          );
          return result;
        } catch (stepErr) {
          // Stop stepping down if the key itself is rejected (e.g., 401)
          if (!shouldTriggerByokFallback(stepErr) && !isModelDeprecatedOrNotFoundError(stepErr)) {
            break;
          }
        }
      }
    }

    // Path C (Tier 2): Secondary API key / provider fallback
    if (!hasByokFallback(config)) {
      trackRateLimitOutcome("shown_to_user");
      throw primaryErr;
    }

    const fallback = config.fallback!;
    const fallbackPreset = getProviderPreset(fallback.provider);
    const fallbackLabel = fallbackPreset.shortLabel;
    const fallbackModel = fallback.model.trim() || fallbackPreset.defaultModel;

    try {
      const result = await callSingleByokEndpoint({
        endpoint: { ...fallback, model: fallbackModel },
        systemPrompt,
        prompt,
        jsonSchema,
        expectJson,
        fetchImpl,
        timeoutMs,
      });

      trackRateLimitOutcome("recovered_fallback_key");
      trackEvent("ai_fallback_used", {
        kind: "key",
        primary_model: primaryModel,
        fallback_model: fallbackModel,
      });
      emitFallbackEvent(
        {
          kind: "key",
          primaryProvider: config.provider,
          primaryLabel,
          primaryModel,
          fallbackProvider: fallback.provider,
          fallbackLabel,
          fallbackModel,
          reason,
        },
        onFallbackUsed,
      );
      return result;
    } catch (fallbackErr) {
      trackRateLimitOutcome("shown_to_user");
      const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
      throw new Error(
        `${primaryLabel} was unavailable (${reason}), and fallback ${fallbackLabel} also failed: ${fallbackMsg}`,
      );
    }
  }
}

export interface ByokConnectionTestResult {
  ok: true;
  provider: ByokProvider;
  providerLabel: string;
  model: string;
  reply: string;
  message: string;
  fallbackTested?: boolean;
  fallbackLabel?: string;
}

async function testSingleEndpointConnection(
  endpoint: ByokEndpointConfig,
  fetchImpl: typeof fetch,
): Promise<{ providerLabel: string; model: string; reply: string }> {
  const preset = getProviderPreset(endpoint.provider);
  const model = endpoint.model.trim() || preset.defaultModel;
  const raw = await callByokAI({
    config: { ...endpoint, model, autoModelFallback: false, fallback: null },
    systemPrompt: "You are a connectivity check. Reply briefly.",
    prompt: "Reply with OK.",
    expectJson: false,
    fetchImpl,
    allowFallback: false,
  });
  const reply = typeof raw === "string" ? raw.trim() : "";
  if (!reply) {
    throw new Error(`${preset.shortLabel} did not return a valid reply.`);
  }
  return { providerLabel: preset.shortLabel, model, reply };
}

export async function testByokConnection(
  config: ByokConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<ByokConnectionTestResult> {
  if (!isByokConfigured(config)) {
    throw new Error("Please enter your API key (or endpoint URL) before saving.");
  }

  const primary = await testSingleEndpointConnection(config, fetchImpl);

  if (hasByokFallback(config)) {
    const fallback = config.fallback!;
    const fallbackPreset = getProviderPreset(fallback.provider);
    try {
      await testSingleEndpointConnection(fallback, fetchImpl);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`Fallback (${fallbackPreset.shortLabel}) check failed: ${detail}`);
    }
    return {
      ok: true,
      provider: config.provider,
      providerLabel: primary.providerLabel,
      model: primary.model,
      reply: primary.reply,
      fallbackTested: true,
      fallbackLabel: fallbackPreset.shortLabel,
      message: `API Settings Configured — ${primary.providerLabel} Active (Fallback: ${fallbackPreset.shortLabel})`,
    };
  }

  return {
    ok: true,
    provider: config.provider,
    providerLabel: primary.providerLabel,
    model: primary.model,
    reply: primary.reply,
    message: `API Settings Configured — ${primary.providerLabel} Active`,
  };
}

export const IMPORT_RESUME_AI_SYSTEM_PROMPT =
  'You convert the plain text of a resume file into structured JSON data. Copy facts exactly as written; never invent or embellish. Leave unknown fields as "". ' +
  "Return a JSON object with keys: fullName, title, email, phone, location, linkedin, website, summary, sections. " +
  "Each item in sections has: kind (one of experience, education, skills, languages, interests, certifications, projects, courses, awards, organisations, publications, references, declaration, custom), title, entries (array of {heading, subheading, location, startDate, endDate, current, description}), and groups (array of {name, items}). " +
  "For skills, languages, and interests populate groups and leave entries as []. For all other kinds populate entries and leave groups as []. " +
  'Format dates as YYYY-MM or YYYY, set current: true and endDate: "" when ongoing, and format description bullets one per line starting with "• ".';
