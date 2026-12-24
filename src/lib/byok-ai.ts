/**
 * Client-side Multi-Provider BYOK AI engine.
 * All requests run directly from the user's browser to their chosen AI provider
 * using their own API key stored exclusively in localStorage.
 * Zero developer keys or server-side AI credits are ever used.
 */

export type ByokProvider =
  "gemini" | "openai" | "anthropic" | "openrouter" | "cloudflare" | "custom";

export interface ByokConfig {
  provider: ByokProvider;
  apiKey: string;
  model: string;
  /** Required for Cloudflare Workers AI (unless a full custom Worker/Gateway URL is given). */
  accountId: string;
  /** Used for Custom OpenAI-compatible endpoints (Groq, Mistral, Ollama, LM Studio) or optional Cloudflare AI Gateway / Worker wrapper URL. */
  baseUrl: string;
}

export interface ProviderPreset {
  id: ByokProvider;
  label: string;
  shortLabel: string;
  defaultModel: string;
  models: { value: string; label: string }[];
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

export const BYOK_PROVIDERS: ProviderPreset[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    defaultModel: "gemini-helium",
    models: [
      { value: "gemini-helium", label: "gemini-helium (Recommended)" },
      { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Fast & Lowest Cost)" },
      { value: "gemini-3.8-flash", label: "gemini-3.8-flash (Fast)" },
      { value: "gemini-4-carbon", label: "gemini-4-carbon (Flagship)" },
      { value: "gemini-4-neon", label: "gemini-4-neon (Deep Reasoning)" },
    ],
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
    defaultModel: "gpt-6-luna",
    models: [
      { value: "gpt-6-luna", label: "gpt-6-luna (Fast & Affordable)" },
      { value: "gpt-6.1-terra", label: "gpt-6.1-terra (Balanced)" },
      { value: "gpt-6.2-sol", label: "gpt-6.2-sol (Flagship)" },
      { value: "gpt-6.2-astra", label: "gpt-6.2-astra (Deep Reasoning)" },
    ],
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
    defaultModel: "claude-haiku-5-5",
    models: [
      { value: "claude-haiku-5-5", label: "claude-haiku-5-5 (Fast)" },
      { value: "claude-sonnet-5-5", label: "claude-sonnet-5-5 (Balanced)" },
      { value: "claude-opus-5-5", label: "claude-opus-5-5 (Flagship)" },
      { value: "claude-fable-5-2", label: "claude-fable-5-2 (Deep Reasoning)" },
    ],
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
    defaultModel: "google/gemini-3.7-flash",
    models: [
      { value: "google/gemini-3.7-flash", label: "google/gemini-3.7-flash (Recommended)" },
      { value: "openai/gpt-6-luna", label: "openai/gpt-6-luna" },
      { value: "anthropic/claude-sonnet-5", label: "anthropic/claude-sonnet-5" },
      { value: "anthropic/claude-opus-5", label: "anthropic/claude-opus-5" },
      { value: "openrouter/free", label: "openrouter/free (Free Models Router)" },
    ],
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
    defaultModel: "@cf/meta/llama-4-scout-17b-16e-instruct",
    models: [
      {
        value: "@cf/meta/llama-4-scout-17b-16e-instruct",
        label: "Llama 4 Scout 17B 16E (Recommended)",
      },
      { value: "@cf/qwen/qwen3.8-27b", label: "Qwen 3.8 27B" },
      { value: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", label: "Llama 3.3 70B Instruct (Fast)" },
      { value: "@cf/mistralai/mistral-small-3.1-24b-instruct", label: "Mistral Small 3.1 24B" },
    ],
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
    defaultModel: "llama-3.3-70b-versatile",
    models: [
      { value: "llama-3.3-70b-versatile", label: "Groq: llama-3.3-70b-versatile" },
      { value: "mistral-small-latest", label: "Mistral: mistral-small-latest" },
      { value: "mistral-large-latest", label: "Mistral: mistral-large-latest" },
      { value: "llama3.2", label: "Ollama: llama3.2" },
    ],
    keyPlaceholder: "API key (leave blank for local Ollama)",
    keyLabel: "API Key (Optional)",
    keyRequired: false,
    needsBaseUrl: true,
    baseUrlPlaceholder: "https://api.groq.com/openai/v1 or http://localhost:11434/v1",
    helpText: "Works with Groq, Mistral, Together, Fireworks, local Ollama, or LM Studio.",
  },
];

const DEPRECATED_MODEL_MIGRATIONS: Record<ByokProvider, Record<string, string>> = {
  gemini: {
    "gemini-2.5-pro": "gemini-4-carbon",
    "gemini-2.5-flash": "gemini-helium",
    "gemini-2.5-flash-lite": "gemini-3.5-flash-lite",
    "gemini-3-flash-preview": "gemini-3.8-flash",
    "gemini-2.0-flash": "gemini-helium",
    "gemini-1.5-pro": "gemini-4-carbon",
    "gemini-1.5-flash": "gemini-helium",
  },
  openai: {
    "gpt-4o-mini": "gpt-6-luna",
    "gpt-4o": "gpt-6.2-sol",
    "gpt-4.1-mini": "gpt-6-luna",
    "gpt-4.1": "gpt-6.2-sol",
  },
  anthropic: {
    "claude-3-5-haiku-latest": "claude-haiku-5-5",
    "claude-3-7-sonnet-latest": "claude-sonnet-5-5",
    "claude-sonnet-4-20250514": "claude-sonnet-5-5",
  },
  openrouter: {
    "google/gemini-2.5-flash": "google/gemini-3.7-flash",
    "openai/gpt-4o-mini": "openai/gpt-6-luna",
    "anthropic/claude-3.5-haiku": "anthropic/claude-sonnet-5",
    "meta-llama/llama-3.3-70b-instruct:free": "openrouter/free",
  },
  cloudflare: {
    "@cf/meta/llama-3.1-8b-instruct": "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/qwen/qwen2.5-coder-32b-instruct": "@cf/qwen/qwen3.8-27b",
    "@cf/qwen/qwen3-30b-a3b-fp8": "@cf/qwen/qwen3.8-27b",
  },
  custom: {},
};

export function migrateDeprecatedModel(provider: ByokProvider, model: string): string {
  const trimmed = model.trim();
  if (!trimmed) return getProviderPreset(provider).defaultModel;
  const replacement = DEPRECATED_MODEL_MIGRATIONS[provider]?.[trimmed.toLowerCase()];
  return replacement ?? trimmed;
}

export const BYOK_STORAGE_KEY = "resumeflow_byok_config_v2";
const LEGACY_KEY_STORAGE = "resumeflow_byok_key_v1";
const LEGACY_MODEL_STORAGE = "resumeflow_byok_model_v1";

export function getProviderPreset(provider: ByokProvider): ProviderPreset {
  return BYOK_PROVIDERS.find((p) => p.id === provider) ?? BYOK_PROVIDERS[0]!;
}

export function defaultByokConfig(provider: ByokProvider = "gemini"): ByokConfig {
  const preset = getProviderPreset(provider);
  return {
    provider: preset.id,
    apiKey: "",
    model: preset.defaultModel,
    accountId: "",
    baseUrl: "",
  };
}

export function loadByokConfig(): ByokConfig {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ByokConfig>;
      const provider: ByokProvider = BYOK_PROVIDERS.some((p) => p.id === parsed.provider)
        ? (parsed.provider as ByokProvider)
        : "gemini";
      const preset = getProviderPreset(provider);
      const savedModel =
        typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model.trim()
          : preset.defaultModel;
      return {
        provider,
        apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
        model: migrateDeprecatedModel(provider, savedModel),
        accountId: typeof parsed.accountId === "string" ? parsed.accountId : "",
        baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : "",
      };
    }
    // Migrate legacy Gemini-only localStorage settings if present
    const legacyKey = localStorage.getItem(LEGACY_KEY_STORAGE) || "";
    const legacyModel = localStorage.getItem(LEGACY_MODEL_STORAGE) || "gemini-helium";
    if (legacyKey) {
      return {
        provider: "gemini",
        apiKey: legacyKey,
        model: migrateDeprecatedModel("gemini", legacyModel),
        accountId: "",
        baseUrl: "",
      };
    }
  } catch {
    // ignore storage errors
  }
  return defaultByokConfig("gemini");
}

export function saveByokConfig(config: ByokConfig): void {
  try {
    const clean: ByokConfig = {
      provider: config.provider,
      apiKey: config.apiKey.trim(),
      model: config.model.trim() || getProviderPreset(config.provider).defaultModel,
      accountId: config.accountId.trim(),
      baseUrl: config.baseUrl.trim(),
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

export function isByokConfigured(config: ByokConfig): boolean {
  const key = config.apiKey.trim();
  const baseUrl = config.baseUrl.trim();
  const accountId = config.accountId.trim();
  if (config.provider === "custom") return Boolean(baseUrl);
  if (config.provider === "cloudflare") {
    return Boolean(baseUrl) || (Boolean(accountId) && Boolean(key));
  }
  return Boolean(key);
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
      throw new Error(
        `${providerLabel} request timed out after ${Math.max(1, Math.round(timeoutMs / 1000))}s. Please try again.`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function callByokAI({
  config,
  systemPrompt = "",
  prompt,
  jsonSchema,
  expectJson = Boolean(jsonSchema),
  fetchImpl = fetch,
  timeoutMs = BYOK_DEFAULT_TIMEOUT_MS,
}: CallByokAIOptions): Promise<unknown> {
  if (!isByokConfigured(config)) {
    throw new Error("Add your own API key in AI Tools → API Settings (BYOK) to use AI features.");
  }

  const preset = getProviderPreset(config.provider);
  const model = config.model.trim() || preset.defaultModel;
  const apiKey = config.apiKey.trim();

  const jsonInstruction = expectJson
    ? `${systemPrompt ? `${systemPrompt}\n\n` : ""}Return ONLY valid JSON with no markdown fences or extra commentary.`
    : systemPrompt;

  // 1. Google Gemini (send API key via x-goog-api-key header, never in the URL query string)
  if (config.provider === "gemini") {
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
      throw new Error(formatProviderApiError("Gemini", response.status, errText));
    }
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty response from Gemini.");
    return expectJson ? parseJsonFromModelText(text) : text;
  }

  // 2. Anthropic Claude (Direct browser access)
  if (config.provider === "anthropic") {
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
      throw new Error(formatProviderApiError("Anthropic", response.status, errText));
    }
    const data = (await response.json()) as {
      content?: { type?: string; text?: string }[];
    };
    const text = data?.content?.find((c) => c.type === "text")?.text;
    if (!text) throw new Error("Empty response from Anthropic.");
    return expectJson ? parseJsonFromModelText(text) : text;
  }

  // 3. OpenAI, OpenRouter, Cloudflare Workers AI, and Custom OpenAI-Compatible
  let endpoint: string;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (config.provider === "openai") {
    endpoint = "https://api.openai.com/v1/chat/completions";
    headers["Authorization"] = `Bearer ${apiKey}`;
  } else if (config.provider === "openrouter") {
    endpoint = "https://openrouter.ai/api/v1/chat/completions";
    headers["Authorization"] = `Bearer ${apiKey}`;
    headers["X-Title"] = "Resume Typeset";
  } else if (config.provider === "cloudflare") {
    if (config.baseUrl.trim()) {
      endpoint = buildChatCompletionsUrl(config.baseUrl.trim());
    } else {
      const acct = config.accountId.trim();
      if (!acct) throw new Error("Enter your Cloudflare Account ID or a custom Worker URL.");
      endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(acct)}/ai/v1/chat/completions`;
    }
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
  } else {
    // custom OpenAI-compatible
    const base = config.baseUrl.trim();
    if (!base) throw new Error("Enter a Base URL for your custom OpenAI-compatible endpoint.");
    endpoint = buildChatCompletionsUrl(base);
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const messages: { role: "system" | "user"; content: string }[] = [];
  if (jsonInstruction) messages.push({ role: "system", content: jsonInstruction });
  messages.push({ role: "user", content: prompt });

  const body: Record<string, unknown> = {
    model,
    messages,
    ...(expectJson && (config.provider === "openai" || config.provider === "openrouter")
      ? { response_format: { type: "json_object" } }
      : {}),
  };

  const response = await fetchWithTimeout(
    fetchImpl,
    endpoint,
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
    throw new Error(formatProviderApiError(preset.shortLabel, response.status, errText));
  }
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    result?: { response?: string };
  };
  const text = data?.choices?.[0]?.message?.content ?? data?.result?.response;
  if (!text) throw new Error(`Empty response from ${preset.shortLabel}.`);
  return expectJson ? parseJsonFromModelText(text) : text;
}

export interface ByokConnectionTestResult {
  ok: true;
  provider: ByokProvider;
  providerLabel: string;
  model: string;
  reply: string;
  message: string;
}

export async function testByokConnection(
  config: ByokConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<ByokConnectionTestResult> {
  if (!isByokConfigured(config)) {
    throw new Error("Please enter your API key (or endpoint URL) before saving.");
  }
  const preset = getProviderPreset(config.provider);
  const model = config.model.trim() || preset.defaultModel;
  const raw = await callByokAI({
    config: { ...config, model },
    systemPrompt: "You are a connectivity check. Reply briefly.",
    prompt: "Reply with OK.",
    expectJson: false,
    fetchImpl,
  });
  const reply = typeof raw === "string" ? raw.trim() : "";
  if (!reply) {
    throw new Error(`${preset.shortLabel} did not return a valid reply.`);
  }
  return {
    ok: true,
    provider: config.provider,
    providerLabel: preset.shortLabel,
    model,
    reply,
    message: `API Settings Configured — ${preset.shortLabel} Active`,
  };
}

export const IMPORT_RESUME_AI_SYSTEM_PROMPT =
  'You convert the plain text of a resume file into structured JSON data. Copy facts exactly as written; never invent or embellish. Leave unknown fields as "". ' +
  "Return a JSON object with keys: fullName, title, email, phone, location, linkedin, website, summary, sections. " +
  "Each item in sections has: kind (one of experience, education, skills, languages, interests, certifications, projects, courses, awards, organisations, publications, references, declaration, custom), title, entries (array of {heading, subheading, location, startDate, endDate, current, description}), and groups (array of {name, items}). " +
  "For skills, languages, and interests populate groups and leave entries as []. For all other kinds populate entries and leave groups as []. " +
  'Format dates as YYYY-MM or YYYY, set current: true and endDate: "" when ongoing, and format description bullets one per line starting with "• ".';
