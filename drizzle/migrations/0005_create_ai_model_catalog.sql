-- One-time setup for Resume Typeset's zero-deploy AI Model Catalog.
-- Paste this into your Supabase SQL Editor and click "Run".
--
-- How it works:
-- 1. Public read-only access (anon + authenticated can SELECT).
-- 2. Only you (via Supabase Table Editor / SQL Editor) can UPDATE the JSON row.
-- 3. Browsers cache the catalog for 24 hours and refresh in the background on API errors.

create table if not exists public.ai_model_catalog (
  id text primary key,
  catalog jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.ai_model_catalog enable row level security;

drop policy if exists "Public read access for AI model catalog" on public.ai_model_catalog;

create policy "Public read access for AI model catalog"
  on public.ai_model_catalog
  for select
  to anon, authenticated
  using (true);

insert into public.ai_model_catalog (id, catalog, updated_at)
values (
  'default',
  '{
    "version": 1,
    "updatedAt": "2026-12-26T00:00:00Z",
    "providers": {
      "gemini": {
        "defaultModel": "gemini-helium",
        "models": [
          { "value": "gemini-helium", "label": "gemini-helium (Recommended)" },
          { "value": "gemini-3.5-flash-lite", "label": "gemini-3.5-flash-lite (Fast & Lowest Cost)" },
          { "value": "gemini-3.8-flash", "label": "gemini-3.8-flash (Fast)" },
          { "value": "gemini-4-carbon", "label": "gemini-4-carbon (Flagship)" },
          { "value": "gemini-4-neon", "label": "gemini-4-neon (Deep Reasoning)" }
        ],
        "fallbackChains": {
          "gemini-helium": ["gemini-3.8-flash", "gemini-3.5-flash-lite"],
          "gemini-4-carbon": ["gemini-helium", "gemini-3.8-flash"],
          "gemini-4-neon": ["gemini-helium", "gemini-3.8-flash"],
          "gemini-3.8-flash": ["gemini-3.5-flash-lite"]
        },
        "migrations": {
          "gemini-2.5-pro": "gemini-4-carbon",
          "gemini-2.5-flash": "gemini-helium",
          "gemini-2.5-flash-lite": "gemini-3.5-flash-lite",
          "gemini-3-flash-preview": "gemini-3.8-flash",
          "gemini-2.0-flash": "gemini-helium",
          "gemini-1.5-pro": "gemini-4-carbon",
          "gemini-1.5-flash": "gemini-helium"
        }
      },
      "openai": {
        "defaultModel": "gpt-6-luna",
        "models": [
          { "value": "gpt-6-luna", "label": "gpt-6-luna (Fast & Affordable)" },
          { "value": "gpt-6.1-terra", "label": "gpt-6.1-terra (Balanced)" },
          { "value": "gpt-6.2-sol", "label": "gpt-6.2-sol (Flagship)" },
          { "value": "gpt-6.2-astra", "label": "gpt-6.2-astra (Deep Reasoning)" }
        ],
        "fallbackChains": {
          "gpt-6.2-sol": ["gpt-6.1-terra", "gpt-6-luna"],
          "gpt-6.2-astra": ["gpt-6.1-terra", "gpt-6-luna"],
          "gpt-6.1-terra": ["gpt-6-luna"]
        },
        "migrations": {
          "gpt-4o-mini": "gpt-6-luna",
          "gpt-4o": "gpt-6.2-sol",
          "gpt-4.1-mini": "gpt-6-luna",
          "gpt-4.1": "gpt-6.2-sol"
        }
      },
      "anthropic": {
        "defaultModel": "claude-haiku-5-5",
        "models": [
          { "value": "claude-haiku-5-5", "label": "claude-haiku-5-5 (Fast)" },
          { "value": "claude-sonnet-5-5", "label": "claude-sonnet-5-5 (Balanced)" },
          { "value": "claude-opus-5-5", "label": "claude-opus-5-5 (Flagship)" },
          { "value": "claude-fable-5-2", "label": "claude-fable-5-2 (Deep Reasoning)" }
        ],
        "fallbackChains": {
          "claude-opus-5-5": ["claude-sonnet-5-5", "claude-haiku-5-5"],
          "claude-fable-5-2": ["claude-sonnet-5-5", "claude-haiku-5-5"],
          "claude-sonnet-5-5": ["claude-haiku-5-5"]
        },
        "migrations": {
          "claude-3-5-haiku-latest": "claude-haiku-5-5",
          "claude-3-7-sonnet-latest": "claude-sonnet-5-5",
          "claude-sonnet-4-20250514": "claude-sonnet-5-5"
        }
      },
      "openrouter": {
        "defaultModel": "google/gemini-3.7-flash",
        "models": [
          { "value": "google/gemini-3.7-flash", "label": "google/gemini-3.7-flash (Recommended)" },
          { "value": "openai/gpt-6-luna", "label": "openai/gpt-6-luna" },
          { "value": "anthropic/claude-sonnet-5", "label": "anthropic/claude-sonnet-5" },
          { "value": "anthropic/claude-opus-5", "label": "anthropic/claude-opus-5" },
          { "value": "openrouter/free", "label": "openrouter/free (Free Models Router)" }
        ],
        "fallbackChains": {
          "anthropic/claude-opus-5": ["google/gemini-3.7-flash", "openrouter/free"],
          "anthropic/claude-sonnet-5": ["google/gemini-3.7-flash", "openrouter/free"],
          "openai/gpt-6-luna": ["google/gemini-3.7-flash", "openrouter/free"],
          "google/gemini-3.7-flash": ["openrouter/free"]
        },
        "migrations": {
          "google/gemini-2.5-flash": "google/gemini-3.7-flash",
          "openai/gpt-4o-mini": "openai/gpt-6-luna",
          "anthropic/claude-3.5-haiku": "anthropic/claude-sonnet-5",
          "meta-llama/llama-3.3-70b-instruct:free": "openrouter/free"
        }
      },
      "cloudflare": {
        "defaultModel": "@cf/meta/llama-4-scout-17b-16e-instruct",
        "models": [
          { "value": "@cf/meta/llama-4-scout-17b-16e-instruct", "label": "Llama 4 Scout 17B 16E (Recommended)" },
          { "value": "@cf/qwen/qwen3.8-27b", "label": "Qwen 3.8 27B" },
          { "value": "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "label": "Llama 3.3 70B Instruct (Fast)" },
          { "value": "@cf/mistralai/mistral-small-3.1-24b-instruct", "label": "Mistral Small 3.1 24B" }
        ],
        "fallbackChains": {
          "@cf/meta/llama-4-scout-17b-16e-instruct": [
            "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "@cf/mistralai/mistral-small-3.1-24b-instruct"
          ],
          "@cf/qwen/qwen3.8-27b": [
            "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "@cf/mistralai/mistral-small-3.1-24b-instruct"
          ],
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast": [
            "@cf/mistralai/mistral-small-3.1-24b-instruct"
          ]
        },
        "migrations": {
          "@cf/meta/llama-3.1-8b-instruct": "@cf/meta/llama-4-scout-17b-16e-instruct",
          "@cf/qwen/qwen2.5-coder-32b-instruct": "@cf/qwen/qwen3.8-27b",
          "@cf/qwen/qwen3-30b-a3b-fp8": "@cf/qwen/qwen3.8-27b"
        }
      },
      "custom": {
        "defaultModel": "llama-3.3-70b-versatile",
        "models": [
          { "value": "llama-3.3-70b-versatile", "label": "Groq: llama-3.3-70b-versatile" },
          { "value": "mistral-small-latest", "label": "Mistral: mistral-small-latest" },
          { "value": "mistral-large-latest", "label": "Mistral: mistral-large-latest" },
          { "value": "llama3.2", "label": "Ollama: llama3.2" }
        ],
        "fallbackChains": {},
        "migrations": {}
      }
    }
  }'::jsonb,
  now()
)
on conflict (id) do update
  set catalog = excluded.catalog,
      updated_at = now();
