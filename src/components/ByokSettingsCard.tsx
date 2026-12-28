import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Info,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";

import { AppSelect } from "@/components/ui/select";
import { subscribeModelCatalog } from "@/lib/ai-model-catalog";
import {
  clearByokConfig,
  defaultByokEndpoint,
  getByokProviders,
  getModelFallbackChain,
  getProviderPreset,
  hasByokFallback,
  isByokConfigured,
  isByokVerified,
  type ByokConfig,
  type ByokEndpointConfig,
  type ByokProvider,
} from "@/lib/byok-ai";

export interface ByokTestStatus {
  type: "success" | "error";
  message: string;
}

interface ByokSettingsCardProps {
  config: ByokConfig;
  open: boolean;
  onToggleOpen: () => void;
  onChange: (next: ByokConfig) => void;
  onSave: () => void;
  onClear: () => void;
  saving?: boolean;
  testStatus?: ByokTestStatus | null;
  /** "gate" renders the full 1-step setup card when unconfigured; "pill" renders the compact top status bar. */
  mode?: "gate" | "pill";
}

function pickDefaultFallbackProvider(primary: ByokProvider): ByokProvider {
  if (primary === "gemini") return "openrouter";
  return "gemini";
}

export function ByokSettingsCard({
  config,
  open,
  onToggleOpen,
  onChange,
  onSave,
  onClear,
  saving = false,
  testStatus = null,
  mode = "pill",
}: ByokSettingsCardProps) {
  const [, setCatalogVersion] = useState(0);
  useEffect(() => subscribeModelCatalog(() => setCatalogVersion((v) => v + 1)), []);

  const providers = getByokProviders();
  const preset = getProviderPreset(config.provider);
  const configured = isByokConfigured(config);
  const fallbackConfigured = hasByokFallback(config);
  const fallbackPreset = config.fallback ? getProviderPreset(config.fallback.provider) : null;
  const activeModel = config.model.trim() || preset.defaultModel;
  const presetHasModel = preset.models.some((m) => m.value === config.model);
  const modelFallbackChain = getModelFallbackChain(config.provider, activeModel);
  const autoModelFallbackEnabled = config.autoModelFallback !== false;
  const isGate = mode === "gate";

  const [fallbackOpen, setFallbackOpen] = useState(() => Boolean(config.fallback));

  const handleProviderChange = (nextProvider: ByokProvider) => {
    const nextPreset = getProviderPreset(nextProvider);
    onChange({
      ...config,
      provider: nextProvider,
      model: nextPreset.defaultModel,
    });
  };

  const ensureFallbackDraft = (): ByokEndpointConfig =>
    config.fallback ?? defaultByokEndpoint(pickDefaultFallbackProvider(config.provider));

  const updateFallback = (nextFallback: ByokEndpointConfig | null) => {
    onChange({
      ...config,
      fallback: nextFallback,
    });
  };

  const handleToggleFallback = () => {
    if (!fallbackOpen) {
      if (!config.fallback) {
        updateFallback(defaultByokEndpoint(pickDefaultFallbackProvider(config.provider)));
      }
      setFallbackOpen(true);
    } else {
      setFallbackOpen(false);
    }
  };

  const handleRemoveFallback = () => {
    updateFallback(null);
    setFallbackOpen(false);
  };

  const fallbackDraft = config.fallback ?? null;
  const fallbackDraftPreset = fallbackDraft ? getProviderPreset(fallbackDraft.provider) : null;
  const fallbackPresetHasModel =
    fallbackDraft && fallbackDraftPreset
      ? fallbackDraftPreset.models.some((m) => m.value === fallbackDraft.model)
      : false;

  const formFields = (
    <div className="space-y-3">
      {/* Provider */}
      <div>
        <label className="block text-[11px] font-bold text-[#18152B] mb-1">AI Provider</label>
        <AppSelect
          value={config.provider}
          onValueChange={(next) => handleProviderChange(next as ByokProvider)}
          dataTestId="byok-provider-select"
          ariaLabel="AI Provider"
          className="py-2 pl-3 pr-3.5 text-xs font-medium"
          itemClassName="text-xs"
          options={providers.map((p) => ({
            value: p.id,
            label: p.id === "gemini" ? "Google Gemini (Free tier)" : p.label,
          }))}
        />
        <p className="mt-1 text-[10px] text-slate-600">{preset.helpText}</p>
      </div>

      {/* Cloudflare Account ID */}
      {preset.needsAccountId && (
        <div>
          <label className="block text-[11px] font-bold text-[#18152B] mb-1">
            Cloudflare Account ID
          </label>
          <input
            type="text"
            value={config.accountId}
            onChange={(e) => onChange({ ...config, accountId: e.target.value })}
            placeholder="32-character Cloudflare Account ID"
            data-testid="byok-account-id"
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-brand-primary"
          />
        </div>
      )}

      {/* Base URL (Custom or Cloudflare optional wrapper/gateway URL) */}
      {(preset.needsBaseUrl || preset.optionalBaseUrl) && (
        <div>
          <label className="block text-[11px] font-bold text-[#18152B] mb-1">
            {preset.needsBaseUrl
              ? "Base URL (OpenAI-Compatible)"
              : "Custom Worker / AI Gateway URL (Optional)"}
          </label>
          <input
            type="url"
            value={config.baseUrl}
            onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
            placeholder={preset.baseUrlPlaceholder}
            data-testid="byok-base-url"
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-brand-primary"
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* API Key + Get API Key link */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="block text-[11px] font-bold text-[#18152B] truncate">
              {preset.keyLabel}
            </label>
            {preset.keyUrl && (
              <a
                href={preset.keyUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="byok-get-key-link"
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-brand-primary hover:underline shrink-0"
              >
                <span>Get API key</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <input
            type="password"
            value={config.apiKey}
            onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
            placeholder={preset.keyPlaceholder}
            data-testid="byok-api-key"
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-brand-primary"
          />
        </div>

        {/* Model preset */}
        <div>
          <label className="block text-[11px] font-bold text-[#18152B] mb-1">Model</label>
          <AppSelect
            value={presetHasModel ? config.model : "__custom__"}
            onValueChange={(next) => {
              if (next !== "__custom__") {
                onChange({ ...config, model: next });
              }
            }}
            dataTestId="byok-model-select"
            ariaLabel="Model"
            className="py-2 pl-3 pr-3.5 text-xs"
            itemClassName="text-xs"
            options={[
              ...preset.models.map((m) => ({ value: m.value, label: m.label })),
              { value: "__custom__", label: "Custom model ID…" },
            ]}
          />
        </div>
      </div>

      {/* Custom model ID override */}
      <div>
        <label className="block text-[11px] font-bold text-[#18152B] mb-1">
          Model ID (Editable)
        </label>
        <input
          type="text"
          value={config.model}
          onChange={(e) => onChange({ ...config, model: e.target.value })}
          placeholder={preset.defaultModel}
          data-testid="byok-model-input"
          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono focus:outline-hidden focus:border-brand-primary"
        />
      </div>

      {/* Automatic same-key backup model step-down */}
      {modelFallbackChain.length > 0 && (
        <label className="flex items-start gap-2 rounded-xl border border-[#ECE7E4] bg-white px-3 py-2 cursor-pointer hover:bg-[#FBF8F6] transition-colors">
          <input
            type="checkbox"
            checked={autoModelFallbackEnabled}
            onChange={(e) =>
              onChange({
                ...config,
                autoModelFallback: e.target.checked,
              })
            }
            data-testid="byok-auto-model-fallback"
            className="mt-0.5 h-3.5 w-3.5 rounded accent-brand-primary cursor-pointer shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-[11px] font-bold text-[#18152B]">
              Auto-switch to a backup model if busy
            </span>
            <span
              data-testid="byok-model-fallback-chain"
              className="block text-[10px] text-slate-600 truncate"
            >
              Backup order: {modelFallbackChain.join(" → ")}
            </span>
          </span>
        </label>
      )}

      {/* Automatic Fallback API Key (Optional) */}
      <div className="rounded-xl border border-[#ECE7E4] bg-white overflow-hidden">
        <button
          type="button"
          onClick={handleToggleFallback}
          aria-expanded={fallbackOpen}
          data-testid="byok-fallback-toggle"
          className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FBF8F6] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-primary shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#18152B] flex items-center gap-1.5 flex-wrap">
                <span>Automatic Fallback Key</span>
                <span className="text-[10px] font-medium text-slate-500">(Optional)</span>
                {fallbackConfigured && fallbackPreset && (
                  <span
                    data-testid="byok-fallback-ready-badge"
                    className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                  >
                    {fallbackPreset.shortLabel} ready
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-600 truncate">
                Auto-switches if your primary key hits high demand or rate limits
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform ${
              fallbackOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {fallbackOpen && fallbackDraft && fallbackDraftPreset && (
          <div
            data-testid="byok-fallback-panel"
            className="px-3 pb-3 pt-2.5 border-t border-[#ECE7E4] bg-[#FAF9FC] space-y-2.5"
          >
            <div>
              <label className="block text-[11px] font-bold text-[#18152B] mb-1">
                Fallback Provider
              </label>
              <AppSelect
                value={fallbackDraft.provider}
                onValueChange={(next) => {
                  const nextProvider = next as ByokProvider;
                  const nextPreset = getProviderPreset(nextProvider);
                  updateFallback({
                    ...ensureFallbackDraft(),
                    provider: nextProvider,
                    model: nextPreset.defaultModel,
                  });
                }}
                dataTestId="byok-fallback-provider-select"
                ariaLabel="Fallback Provider"
                className="py-2 pl-3 pr-3.5 text-xs font-medium"
                itemClassName="text-xs"
                options={providers.map((p) => ({
                  value: p.id,
                  label: p.id === "gemini" ? "Google Gemini (Free tier)" : p.label,
                }))}
              />
            </div>

            {fallbackDraftPreset.needsAccountId && (
              <div>
                <label className="block text-[11px] font-bold text-[#18152B] mb-1">
                  Fallback Cloudflare Account ID
                </label>
                <input
                  type="text"
                  value={fallbackDraft.accountId}
                  onChange={(e) =>
                    updateFallback({ ...ensureFallbackDraft(), accountId: e.target.value })
                  }
                  placeholder="32-character Cloudflare Account ID"
                  data-testid="byok-fallback-account-id"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-brand-primary"
                />
              </div>
            )}

            {(fallbackDraftPreset.needsBaseUrl || fallbackDraftPreset.optionalBaseUrl) && (
              <div>
                <label className="block text-[11px] font-bold text-[#18152B] mb-1">
                  {fallbackDraftPreset.needsBaseUrl
                    ? "Fallback Base URL (OpenAI-Compatible)"
                    : "Fallback Worker / AI Gateway URL (Optional)"}
                </label>
                <input
                  type="url"
                  value={fallbackDraft.baseUrl}
                  onChange={(e) =>
                    updateFallback({ ...ensureFallbackDraft(), baseUrl: e.target.value })
                  }
                  placeholder={fallbackDraftPreset.baseUrlPlaceholder}
                  data-testid="byok-fallback-base-url"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-brand-primary"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-bold text-[#18152B] truncate">
                    Fallback {fallbackDraftPreset.keyLabel}
                  </label>
                  {fallbackDraftPreset.keyUrl && (
                    <a
                      href={fallbackDraftPreset.keyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-bold text-brand-primary hover:underline shrink-0"
                    >
                      <span>Get key</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <input
                  type="password"
                  value={fallbackDraft.apiKey}
                  onChange={(e) =>
                    updateFallback({ ...ensureFallbackDraft(), apiKey: e.target.value })
                  }
                  placeholder={fallbackDraftPreset.keyPlaceholder}
                  data-testid="byok-fallback-api-key"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-brand-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#18152B] mb-1">
                  Fallback Model
                </label>
                <AppSelect
                  value={fallbackPresetHasModel ? fallbackDraft.model : "__custom__"}
                  onValueChange={(next) => {
                    if (next !== "__custom__") {
                      updateFallback({ ...ensureFallbackDraft(), model: next });
                    }
                  }}
                  dataTestId="byok-fallback-model-select"
                  ariaLabel="Fallback Model"
                  className="py-2 pl-3 pr-3.5 text-xs"
                  itemClassName="text-xs"
                  options={[
                    ...fallbackDraftPreset.models.map((m) => ({ value: m.value, label: m.label })),
                    { value: "__custom__", label: "Custom model ID…" },
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#18152B] mb-1">
                Fallback Model ID (Editable)
              </label>
              <input
                type="text"
                value={fallbackDraft.model}
                onChange={(e) =>
                  updateFallback({ ...ensureFallbackDraft(), model: e.target.value })
                }
                placeholder={fallbackDraftPreset.defaultModel}
                data-testid="byok-fallback-model-input"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono focus:outline-hidden focus:border-brand-primary"
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[10px] text-slate-500">
                You can use a second key from the same provider or a different provider.
              </span>
              <button
                type="button"
                onClick={handleRemoveFallback}
                data-testid="byok-fallback-remove-btn"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Remove
              </button>
            </div>
          </div>
        )}
      </div>

      {testStatus && testStatus.type === "error" && (
        <div
          data-testid="byok-test-status"
          role="alert"
          className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[11px] flex items-start gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
          <span className="break-words">{testStatus.message}</span>
        </div>
      )}

      {isGate ? (
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          data-testid="byok-save-btn"
          className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{saving ? "Testing & Connecting…" : `Test & Connect ${preset.shortLabel}`}</span>
        </button>
      ) : (
        <div className="flex justify-end gap-2 pt-1">
          {configured && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                clearByokConfig();
                onClear();
              }}
              data-testid="byok-clear-btn"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
            >
              Clear Key
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            data-testid="byok-save-btn"
            className="px-3.5 py-1.5 rounded-lg bg-[#292524] text-white text-xs font-semibold hover:bg-[#1C1917] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? "Testing & Saving…" : "Save Settings"}
          </button>
        </div>
      )}
    </div>
  );

  // 1-Step Unconfigured Setup Gate (compact banner by default, expands setup form on click)
  if (isGate) {
    return (
      <div
        data-testid="byok-connect-banner"
        className="bg-white rounded-2xl border border-[#DDD6FE] shadow-xs overflow-hidden"
      >
        <button
          type="button"
          onClick={onToggleOpen}
          data-testid="byok-connect-toggle"
          aria-expanded={open}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left bg-brand-selected-bg/50 hover:bg-brand-selected-bg/80 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-brand-primary text-white flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#18152B] truncate">
                Connect your AI key to unlock AI tools
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                1-step setup · Stays strictly in your browser
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-[#292524] text-white text-[11px] font-bold shrink-0">
            {open ? "Close" : "Connect Key"}
          </span>
        </button>

        {open && (
          <div
            data-testid="byok-setup-gate"
            className="p-4 border-t border-[#ECE7E4] bg-white space-y-3.5"
          >
            <div
              data-testid="byok-free-tier-note"
              className="px-3.5 py-2.5 rounded-xl bg-brand-selected-bg/70 border border-brand-primary/20 text-[11px] text-brand-selected-text flex items-start gap-2 leading-relaxed"
            >
              <Info className="w-3.5 h-3.5 text-brand-primary shrink-0 mt-0.5" />
              <span>
                <strong>Don&apos;t have a paid AI subscription?</strong> We suggest using{" "}
                <strong>Google Gemini&apos;s free tier</strong> — you can generate a free key in{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline hover:text-brand-primary"
                >
                  Google AI Studio
                </a>{" "}
                in ~30 seconds.
              </span>
            </div>

            {config.provider === "gemini" && (
              <ol
                data-testid="byok-guided-steps"
                className="rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] px-3.5 py-2.5 space-y-1.5 text-[11px] text-[#4A4658]"
              >
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#292524] text-[10px] font-bold text-white mt-0.5">
                    1
                  </span>
                  <span>
                    Open{" "}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-brand-primary underline"
                    >
                      Google AI Studio
                    </a>{" "}
                    and sign in with your Google account (no credit card needed).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#292524] text-[10px] font-bold text-white mt-0.5">
                    2
                  </span>
                  <span>
                    Click <strong>Create API key</strong> and copy the key starting with{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                      AIza…
                    </code>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#292524] text-[10px] font-bold text-white mt-0.5">
                    3
                  </span>
                  <span>
                    Paste it below and click <strong>Test &amp; Connect Gemini</strong> — we verify
                    it once before unlocking AI tools.
                  </span>
                </li>
              </ol>
            )}

            {configured && !isByokVerified(config) && (
              <div
                data-testid="byok-unverified-notice"
                className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-[11px] flex items-start gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  This API key hasn&apos;t passed a connection check yet. Click{" "}
                  <strong>Test &amp; Connect</strong> below to verify it.
                </span>
              </div>
            )}

            {formFields}
          </div>
        )}
      </div>
    );
  }

  // Configured Compact Status Pill + Expandable Drawer
  return (
    <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs overflow-hidden">
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              configured ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span
            data-testid="byok-status-badge"
            className="text-xs font-bold text-[#18152B] truncate"
          >
            {configured ? `${preset.shortLabel} Active` : "Key Required"}
          </span>
          {configured && (
            <span className="text-[11px] text-slate-600 truncate hidden sm:inline">
              · {config.model || preset.defaultModel}
            </span>
          )}
          {configured && fallbackConfigured && fallbackPreset && (
            <span
              data-testid="byok-pill-fallback-badge"
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-brand-selected-bg px-2 py-0.5 text-[10px] font-semibold text-brand-selected-text shrink-0"
            >
              <ShieldCheck className="w-2.5 h-2.5" />+ {fallbackPreset.shortLabel} fallback
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          data-testid="byok-settings-toggle"
          className="text-[11px] font-bold text-brand-primary hover:underline shrink-0 cursor-pointer"
        >
          {open ? "Close Settings" : "API Settings"}
        </button>
      </div>

      {testStatus && testStatus.type === "success" && (
        <div
          data-testid="byok-test-status"
          className="px-3.5 py-2 border-t border-emerald-100 bg-emerald-50/80 text-emerald-800 text-[11px] font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{testStatus.message}</span>
        </div>
      )}

      {open && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-[#FAF9FC]">{formFields}</div>
      )}
    </div>
  );
}
