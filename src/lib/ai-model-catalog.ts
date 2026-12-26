/**
 * Remote-updatable AI Model Catalog with 24-hour localStorage cache and bundled offline fallback.
 *
 * - Boots instantaneously from localStorage cache or the bundled catalog (zero UI blocking).
 * - Refreshes silently in the background from Supabase's read-only `ai_model_catalog` table
 *   once every 24 hours, or on-demand in the background when a provider error occurs.
 */

export type CatalogProviderId =
  "gemini" | "openai" | "anthropic" | "openrouter" | "cloudflare" | "custom";

export interface AiModelOption {
  value: string;
  label: string;
}

export interface AiProviderCatalogEntry {
  defaultModel: string;
  models: AiModelOption[];
  /** Cost-safe same-key step-down chains (max 2 hops; never upgrades to a pricier tier). */
  fallbackChains: Record<string, string[]>;
  /** Lowercased retired model ID -> replacement model ID. */
  migrations: Record<string, string>;
}

export interface AiModelCatalog {
  version: number;
  updatedAt: string;
  providers: Record<CatalogProviderId, AiProviderCatalogEntry>;
}

interface CachedModelCatalog {
  fetchedAt: number;
  catalog: AiModelCatalog;
}

export const AI_MODEL_CATALOG_STORAGE_KEY = "resumeflow_ai_model_catalog_v1";
export const AI_MODEL_CATALOG_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const AI_MODEL_CATALOG_ERROR_COOLDOWN_MS = 60 * 1000; // 60s throttle for error-triggered refreshes
export const AI_MODEL_CATALOG_EVENT = "resumeflow:ai-model-catalog-updated";

const ALL_PROVIDER_IDS: CatalogProviderId[] = [
  "gemini",
  "openai",
  "anthropic",
  "openrouter",
  "cloudflare",
  "custom",
];

export const BUNDLED_AI_MODEL_CATALOG: AiModelCatalog = {
  version: 1,
  updatedAt: "2026-12-26T00:00:00Z",
  providers: {
    gemini: {
      defaultModel: "gemini-helium",
      models: [
        { value: "gemini-helium", label: "gemini-helium (Recommended)" },
        { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Fast & Lowest Cost)" },
        { value: "gemini-3.8-flash", label: "gemini-3.8-flash (Fast)" },
        { value: "gemini-4-carbon", label: "gemini-4-carbon (Flagship)" },
        { value: "gemini-4-neon", label: "gemini-4-neon (Deep Reasoning)" },
      ],
      fallbackChains: {
        "gemini-helium": ["gemini-3.8-flash", "gemini-3.5-flash-lite"],
        "gemini-4-carbon": ["gemini-helium", "gemini-3.8-flash"],
        "gemini-4-neon": ["gemini-helium", "gemini-3.8-flash"],
        "gemini-3.8-flash": ["gemini-3.5-flash-lite"],
      },
      migrations: {
        "gemini-2.5-pro": "gemini-4-carbon",
        "gemini-2.5-flash": "gemini-helium",
        "gemini-2.5-flash-lite": "gemini-3.5-flash-lite",
        "gemini-3-flash-preview": "gemini-3.8-flash",
        "gemini-2.0-flash": "gemini-helium",
        "gemini-1.5-pro": "gemini-4-carbon",
        "gemini-1.5-flash": "gemini-helium",
      },
    },
    openai: {
      defaultModel: "gpt-6-luna",
      models: [
        { value: "gpt-6-luna", label: "gpt-6-luna (Fast & Affordable)" },
        { value: "gpt-6.1-terra", label: "gpt-6.1-terra (Balanced)" },
        { value: "gpt-6.2-sol", label: "gpt-6.2-sol (Flagship)" },
        { value: "gpt-6.2-astra", label: "gpt-6.2-astra (Deep Reasoning)" },
      ],
      fallbackChains: {
        "gpt-6.2-sol": ["gpt-6.1-terra", "gpt-6-luna"],
        "gpt-6.2-astra": ["gpt-6.1-terra", "gpt-6-luna"],
        "gpt-6.1-terra": ["gpt-6-luna"],
      },
      migrations: {
        "gpt-4o-mini": "gpt-6-luna",
        "gpt-4o": "gpt-6.2-sol",
        "gpt-4.1-mini": "gpt-6-luna",
        "gpt-4.1": "gpt-6.2-sol",
      },
    },
    anthropic: {
      defaultModel: "claude-haiku-5-5",
      models: [
        { value: "claude-haiku-5-5", label: "claude-haiku-5-5 (Fast)" },
        { value: "claude-sonnet-5-5", label: "claude-sonnet-5-5 (Balanced)" },
        { value: "claude-opus-5-5", label: "claude-opus-5-5 (Flagship)" },
        { value: "claude-fable-5-2", label: "claude-fable-5-2 (Deep Reasoning)" },
      ],
      fallbackChains: {
        "claude-opus-5-5": ["claude-sonnet-5-5", "claude-haiku-5-5"],
        "claude-fable-5-2": ["claude-sonnet-5-5", "claude-haiku-5-5"],
        "claude-sonnet-5-5": ["claude-haiku-5-5"],
      },
      migrations: {
        "claude-3-5-haiku-latest": "claude-haiku-5-5",
        "claude-3-7-sonnet-latest": "claude-sonnet-5-5",
        "claude-sonnet-4-20250514": "claude-sonnet-5-5",
      },
    },
    openrouter: {
      defaultModel: "google/gemini-3.7-flash",
      models: [
        { value: "google/gemini-3.7-flash", label: "google/gemini-3.7-flash (Recommended)" },
        { value: "openai/gpt-6-luna", label: "openai/gpt-6-luna" },
        { value: "anthropic/claude-sonnet-5", label: "anthropic/claude-sonnet-5" },
        { value: "anthropic/claude-opus-5", label: "anthropic/claude-opus-5" },
        { value: "openrouter/free", label: "openrouter/free (Free Models Router)" },
      ],
      fallbackChains: {
        "anthropic/claude-opus-5": ["google/gemini-3.7-flash", "openrouter/free"],
        "anthropic/claude-sonnet-5": ["google/gemini-3.7-flash", "openrouter/free"],
        "openai/gpt-6-luna": ["google/gemini-3.7-flash", "openrouter/free"],
        "google/gemini-3.7-flash": ["openrouter/free"],
      },
      migrations: {
        "google/gemini-2.5-flash": "google/gemini-3.7-flash",
        "openai/gpt-4o-mini": "openai/gpt-6-luna",
        "anthropic/claude-3.5-haiku": "anthropic/claude-sonnet-5",
        "meta-llama/llama-3.3-70b-instruct:free": "openrouter/free",
      },
    },
    cloudflare: {
      defaultModel: "@cf/meta/llama-4-scout-17b-16e-instruct",
      models: [
        {
          value: "@cf/meta/llama-4-scout-17b-16e-instruct",
          label: "Llama 4 Scout 17B 16E (Recommended)",
        },
        { value: "@cf/qwen/qwen3.8-27b", label: "Qwen 3.8 27B" },
        {
          value: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          label: "Llama 3.3 70B Instruct (Fast)",
        },
        { value: "@cf/mistralai/mistral-small-3.1-24b-instruct", label: "Mistral Small 3.1 24B" },
      ],
      fallbackChains: {
        "@cf/meta/llama-4-scout-17b-16e-instruct": [
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          "@cf/mistralai/mistral-small-3.1-24b-instruct",
        ],
        "@cf/qwen/qwen3.8-27b": [
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          "@cf/mistralai/mistral-small-3.1-24b-instruct",
        ],
        "@cf/meta/llama-3.3-70b-instruct-fp8-fast": [
          "@cf/mistralai/mistral-small-3.1-24b-instruct",
        ],
      },
      migrations: {
        "@cf/meta/llama-3.1-8b-instruct": "@cf/meta/llama-4-scout-17b-16e-instruct",
        "@cf/qwen/qwen2.5-coder-32b-instruct": "@cf/qwen/qwen3.8-27b",
        "@cf/qwen/qwen3-30b-a3b-fp8": "@cf/qwen/qwen3.8-27b",
      },
    },
    custom: {
      defaultModel: "llama-3.3-70b-versatile",
      models: [
        { value: "llama-3.3-70b-versatile", label: "Groq: llama-3.3-70b-versatile" },
        { value: "mistral-small-latest", label: "Mistral: mistral-small-latest" },
        { value: "mistral-large-latest", label: "Mistral: mistral-large-latest" },
        { value: "llama3.2", label: "Ollama: llama3.2" },
      ],
      fallbackChains: {},
      migrations: {},
    },
  },
};

function sanitizeModels(raw: unknown, fallback: AiModelOption[]): AiModelOption[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned: AiModelOption[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const value = typeof obj["value"] === "string" ? obj["value"].trim() : "";
    const label = typeof obj["label"] === "string" ? obj["label"].trim() : value;
    if (!value || seen.has(value)) continue;
    seen.add(value);
    cleaned.push({ value, label: label || value });
  }
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeFallbackChains(
  raw: unknown,
  fallback: Record<string, string[]>,
): Record<string, string[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const result: Record<string, string[]> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || !Array.isArray(val)) continue;
    const hops = val
      .filter((v): v is string => typeof v === "string")
      .map((v) => v.trim())
      .filter((v) => Boolean(v) && v !== cleanKey)
      .slice(0, 2);
    if (hops.length > 0) {
      result[cleanKey] = hops;
    }
  }
  return result;
}

function sanitizeMigrations(
  raw: unknown,
  fallback: Record<string, string>,
): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim().toLowerCase();
    const cleanVal = typeof val === "string" ? val.trim() : "";
    if (cleanKey && cleanVal) {
      result[cleanKey] = cleanVal;
    }
  }
  return result;
}

/**
 * Validates and merges a remote catalog JSON payload over the bundled offline catalog so
 * partial or malformed remote records can never break any provider.
 */
export function normalizeModelCatalog(raw: unknown): AiModelCatalog | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawProviders = obj["providers"];
  if (!rawProviders || typeof rawProviders !== "object" || Array.isArray(rawProviders)) {
    return null;
  }

  const providers = {} as Record<CatalogProviderId, AiProviderCatalogEntry>;
  const providersMap = rawProviders as Record<string, unknown>;

  for (const id of ALL_PROVIDER_IDS) {
    const base = BUNDLED_AI_MODEL_CATALOG.providers[id];
    const incoming = providersMap[id];
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      providers[id] = base;
      continue;
    }
    const entry = incoming as Record<string, unknown>;
    const models = sanitizeModels(entry["models"], base.models);
    const defaultModel =
      typeof entry["defaultModel"] === "string" && entry["defaultModel"].trim()
        ? entry["defaultModel"].trim()
        : (models[0]?.value ?? base.defaultModel);
    providers[id] = {
      defaultModel,
      models,
      fallbackChains: sanitizeFallbackChains(entry["fallbackChains"], base.fallbackChains),
      migrations: sanitizeMigrations(entry["migrations"], base.migrations),
    };
  }

  return {
    version:
      typeof obj["version"] === "number" && Number.isFinite(obj["version"])
        ? obj["version"]
        : BUNDLED_AI_MODEL_CATALOG.version,
    updatedAt:
      typeof obj["updatedAt"] === "string" && obj["updatedAt"].trim()
        ? obj["updatedAt"].trim()
        : new Date().toISOString(),
    providers,
  };
}

let memoryCatalog: AiModelCatalog | null = null;
let memoryFetchedAt = 0;
let lastForcedAttemptAt = 0;
let inFlightRefresh: Promise<AiModelCatalog> | null = null;
const listeners = new Set<(catalog: AiModelCatalog) => void>();

function readCachedCatalog(): CachedModelCatalog | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(AI_MODEL_CATALOG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const fetchedAt = typeof parsed["fetchedAt"] === "number" ? parsed["fetchedAt"] : 0;
    const catalog = normalizeModelCatalog(parsed["catalog"]);
    if (!catalog) return null;
    return { fetchedAt, catalog };
  } catch {
    return null;
  }
}

function writeCachedCatalog(catalog: AiModelCatalog, fetchedAt: number): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      AI_MODEL_CATALOG_STORAGE_KEY,
      JSON.stringify({ fetchedAt, catalog } satisfies CachedModelCatalog),
    );
  } catch {
    // ignore storage quota errors
  }
}

function notifyCatalogListeners(catalog: AiModelCatalog): void {
  for (const listener of listeners) {
    try {
      listener(catalog);
    } catch {
      // ignore subscriber errors
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<AiModelCatalog>(AI_MODEL_CATALOG_EVENT, { detail: catalog }),
    );
  }
}

/**
 * Returns the active AI model catalog synchronously (in-memory -> localStorage cache -> bundled fallback).
 */
export function getActiveModelCatalog(): AiModelCatalog {
  if (memoryCatalog) return memoryCatalog;
  const cached = readCachedCatalog();
  if (cached) {
    memoryCatalog = cached.catalog;
    memoryFetchedAt = cached.fetchedAt;
    return memoryCatalog;
  }
  return BUNDLED_AI_MODEL_CATALOG;
}

export function subscribeModelCatalog(listener: (catalog: AiModelCatalog) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Resets in-memory catalog state (used in unit tests). */
export function resetModelCatalogMemoryState(): void {
  memoryCatalog = null;
  memoryFetchedAt = 0;
  lastForcedAttemptAt = 0;
  inFlightRefresh = null;
}

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function readSupabaseCatalogEnv(): { url: string; key: string } | null {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const procEnv = typeof process !== "undefined" ? process.env : undefined;
    const url = (metaEnv?.["VITE_SUPABASE_URL"] || procEnv?.["SUPABASE_URL"] || "").replace(
      /\/+$/,
      "",
    );
    const key =
      metaEnv?.["VITE_SUPABASE_PUBLISHABLE_KEY"] || procEnv?.["SUPABASE_PUBLISHABLE_KEY"] || "";
    if (!url || !key) return null;
    return { url, key };
  } catch {
    return null;
  }
}

export interface RefreshModelCatalogOptions {
  /** Force a refresh even if the 24-hour cache is still fresh (e.g., after an API error). */
  force?: boolean;
  /** Skip the 60s error-refresh cooldown (useful for tests or explicit user refresh). */
  bypassCooldown?: boolean;
  fetchImpl?: typeof fetch;
  now?: number;
  supabaseUrl?: string;
  supabaseKey?: string;
}

/**
 * Fetches the remote curated model catalog from Supabase (`ai_model_catalog` table) if the
 * 24-hour cache has expired or `force` is true. Never throws; silently falls back to the
 * active cached or bundled catalog on any error.
 */
export async function refreshModelCatalog(
  options: RefreshModelCatalogOptions = {},
): Promise<AiModelCatalog> {
  const { force = false, bypassCooldown = false, fetchImpl = fetch, now = Date.now() } = options;
  const active = getActiveModelCatalog();
  const cached = readCachedCatalog();
  const lastFetchedAt = Math.max(memoryFetchedAt, cached?.fetchedAt ?? 0);

  if (!force && lastFetchedAt > 0 && now - lastFetchedAt < AI_MODEL_CATALOG_TTL_MS) {
    return active;
  }

  if (
    force &&
    !bypassCooldown &&
    lastForcedAttemptAt > 0 &&
    now - lastForcedAttemptAt < AI_MODEL_CATALOG_ERROR_COOLDOWN_MS
  ) {
    return active;
  }

  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const env =
    options.supabaseUrl && options.supabaseKey
      ? { url: options.supabaseUrl.replace(/\/+$/, ""), key: options.supabaseKey }
      : readSupabaseCatalogEnv();

  if (!env || typeof fetchImpl !== "function") {
    return active;
  }

  if (force) {
    lastForcedAttemptAt = now;
  }

  const run = (async (): Promise<AiModelCatalog> => {
    try {
      const endpoint = `${env.url}/rest/v1/ai_model_catalog?id=eq.default&select=catalog&limit=1`;
      const headers: Record<string, string> = {
        apikey: env.key,
        Accept: "application/json",
      };
      if (!isNewSupabaseApiKey(env.key)) {
        headers["Authorization"] = `Bearer ${env.key}`;
      }

      const response = await fetchImpl(endpoint, { method: "GET", headers });
      if (!response.ok) {
        return active;
      }

      const rows = (await response.json()) as unknown;
      const firstRow = Array.isArray(rows) ? rows[0] : rows;
      const rawCatalog =
        firstRow && typeof firstRow === "object" && "catalog" in firstRow
          ? (firstRow as Record<string, unknown>)["catalog"]
          : firstRow;

      const normalized = normalizeModelCatalog(rawCatalog);
      if (!normalized) {
        return active;
      }

      const changed = JSON.stringify(normalized) !== JSON.stringify(active);
      memoryCatalog = normalized;
      memoryFetchedAt = now;
      writeCachedCatalog(normalized, now);
      if (changed) {
        notifyCatalogListeners(normalized);
      }
      return normalized;
    } catch {
      return active;
    } finally {
      inFlightRefresh = null;
    }
  })();

  inFlightRefresh = run;
  return run;
}

/**
 * Fire-and-forget background catalog refresh safe to invoke on app boot or after AI errors.
 */
export function triggerBackgroundModelCatalogRefresh(
  options: RefreshModelCatalogOptions = {},
): void {
  if (typeof window === "undefined" && !options.fetchImpl) return;
  void refreshModelCatalog(options).catch(() => {
    // Never surface background catalog refresh failures to the user
  });
}
