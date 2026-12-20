/**
 * Client-side Multi-Provider BYOK AI engine.
 * All requests run directly from the user's browser to their chosen AI provider
 * using their own API key stored exclusively in localStorage.
 * Zero developer keys or server-side AI credits are ever used.
 */

export type ByokProvider =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "cloudflare"
  | "custom";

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
    defaultModel: "gemini-2.5-flash",
    models: [
      { value: "gemini-2.5-flash", label: "gemini-2.5-flash (Recommended)" },
      { value: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite (Fast)" },
      { value: "gemini-2.5-pro", label: "gemini-2.5-pro" },
      { value: "gemini-3-flash-preview", label: "gemini-3-flash-preview" },
    ],
    keyPlaceholder: "AIzaSy...",
    keyLabel: "Gemini API Key",
    keyRequired: true,
    helpText: "Create a free or paid key in Google AI Studio. Sent directly to Google's API.",
  },
  {
    id: "openai",
    label: "OpenAI (GPT)",
    shortLabel: "OpenAI",
    defaultModel: "gpt-4o-mini",
    models: [
      { value: "gpt-4o-mini", label: "gpt-4o-mini (Fast & Affordable)" },
      { value: "gpt-4o", label: "gpt-4o" },
      { value: "gpt-4.1-mini", label: "gpt-4.1-mini" },
      { value: "gpt-4.1", label: "gpt-4.1" },
    ],
    keyPlaceholder: "sk-...",
    keyLabel: "OpenAI API Key",
    keyRequired: true,
    helpText: "Sent directly from your browser to api.openai.com.",
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    shortLabel: "Claude",
    defaultModel: "claude-3-5-haiku-latest",
    models: [
      { value: "claude-3-5-haiku-latest", label: "claude-3-5-haiku-latest (Fast)" },
      { value: "claude-sonnet-4-20250514", label: "claude-sonnet-4-20250514" },
      { value: "claude-3-7-sonnet-latest", label: "claude-3-7-sonnet-latest" },
    ],
    keyPlaceholder: "sk-ant-...",
    keyLabel: "Anthropic API Key",
    keyRequired: true,
    helpText: "Uses Anthropic's direct browser access header. Key never touches our server.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    shortLabel: "OpenRouter",
    defaultModel: "google/gemini-2.5-flash",
    models: [
      { value: "google/gemini-2.5-flash", label: "google/gemini-2.5-flash" },
      { value: "openai/gpt-4o-mini", label: "openai/gpt-4o-mini" },
      { value: "anthropic/claude-3.5-haiku", label: "anthropic/claude-3.5-haiku" },
      { value: "meta-llama/llama-3.3-70b-instruct:free", label: "llama-3.3-70b-instruct (Free)" },
    ],
    keyPlaceholder: "sk-or-v1-...",
    keyLabel: "OpenRouter API Key",
    keyRequired: true,
    helpText: "Access 200+ models (including free tiers) through openrouter.ai.",
  },
  {
    id: "cloudflare",
    label: "Cloudflare Workers AI",
    shortLabel: "Cloudflare AI",
    defaultModel: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    models: [
      { value: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", label: "Llama 3.3 70B Instruct (Fast)" },
      { value: "@cf/meta/llama-3.1-8b-instruct", label: "Llama 3.1 8B Instruct" },
      { value: "@cf/qwen/qwen2.5-coder-32b-instruct", label: "Qwen 2.5 32B Instruct" },
      { value: "@cf/mistralai/mistral-small-3.1-24b-instruct", label: "Mistral Small 3.1 24B" },
    ],
    keyPlaceholder: "Cloudflare API Token (optional for custom Worker)",
    keyLabel: "API Token",
    keyRequired: false,
    needsAccountId: true,
    optionalBaseUrl: true,
    baseUrlPlaceholder: "https://your-worker.workers.dev/v1 (optional wrapper/gateway URL)",
    helpText: "Enter Account ID + API Token for Cloudflare Workers AI, or paste your own Cloudflare Worker / AI Gateway OpenAI-compatible wrapper URL.",
  },
  {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    shortLabel: "Custom AI",
    defaultModel: "llama-3.3-70b-versatile",
    models: [
      { value: "llama-3.3-70b-versatile", label: "Groq: llama-3.3-70b-versatile" },
      { value: "mistral-small-latest", label: "Mistral: mistral-small-latest" },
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
      return {
        provider,
        apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
        model: typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : preset.defaultModel,
        accountId: typeof parsed.accountId === "string" ? parsed.accountId : "",
        baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl : "",
      };
    }
    // Migrate legacy Gemini-only localStorage settings if present
    const legacyKey = localStorage.getItem(LEGACY_KEY_STORAGE) || "";
    const legacyModel = localStorage.getItem(LEGACY_MODEL_STORAGE) || "gemini-2.5-flash";
    if (legacyKey) {
      return {
        provider: "gemini",
        apiKey: legacyKey,
        model: legacyModel,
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

export interface CallByokAIOptions {
  config: ByokConfig;
  systemPrompt?: string;
  prompt: string;
  /** Gemini-style schema (also used as a hint for JSON-output providers). */
  jsonSchema?: Record<string, unknown>;
  expectJson?: boolean;
  fetchImpl?: typeof fetch;
}

export async function callByokAI({
  config,
  systemPrompt = "",
  prompt,
  jsonSchema,
  expectJson = Boolean(jsonSchema),
  fetchImpl = fetch,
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

  // 1. Google Gemini
  if (config.provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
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

    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 160) || "Request failed"}`);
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
    const response = await fetchImpl("https://api.anthropic.com/v1/messages", {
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
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Anthropic API error (${response.status}): ${errText.slice(0, 160) || "Request failed"}`);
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
    headers["X-Title"] = "ResumeFlow";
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

  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`${preset.shortLabel} API error (${response.status}): ${errText.slice(0, 160) || "Request failed"}`);
  }
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    result?: { response?: string };
  };
  const text = data?.choices?.[0]?.message?.content ?? data?.result?.response;
  if (!text) throw new Error(`Empty response from ${preset.shortLabel}.`);
  return expectJson ? parseJsonFromModelText(text) : text;
}

export const IMPORT_RESUME_AI_SYSTEM_PROMPT =
  'You convert the plain text of a resume file into structured JSON data. Copy facts exactly as written; never invent or embellish. Leave unknown fields as "". ' +
  'Return a JSON object with keys: fullName, title, email, phone, location, linkedin, website, summary, sections. ' +
  'Each item in sections has: kind (one of experience, education, skills, languages, interests, certifications, projects, courses, awards, organisations, publications, references, declaration, custom), title, entries (array of {heading, subheading, location, startDate, endDate, current, description}), and groups (array of {name, items}). ' +
  'For skills, languages, and interests populate groups and leave entries as []. For all other kinds populate entries and leave groups as []. ' +
  'Format dates as YYYY-MM or YYYY, set current: true and endDate: "" when ongoing, and format description bullets one per line starting with "• ".';
