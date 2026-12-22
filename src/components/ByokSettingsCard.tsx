import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  Loader2,
  Sparkles,
} from "lucide-react";

import {
  BYOK_PROVIDERS,
  clearByokConfig,
  getProviderPreset,
  isByokConfigured,
  type ByokConfig,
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
  const preset = getProviderPreset(config.provider);
  const configured = isByokConfigured(config);
  const presetHasModel = preset.models.some((m) => m.value === config.model);
  const isGate = mode === "gate";

  const handleProviderChange = (nextProvider: ByokProvider) => {
    const nextPreset = getProviderPreset(nextProvider);
    onChange({
      ...config,
      provider: nextProvider,
      model: nextPreset.defaultModel,
    });
  };

  const formFields = (
    <div className="space-y-3">
      {/* Provider */}
      <div>
        <label className="block text-[11px] font-bold text-[#18152B] mb-1">AI Provider</label>
        <select
          value={config.provider}
          onChange={(e) => handleProviderChange(e.target.value as ByokProvider)}
          data-testid="byok-provider-select"
          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-[#18152B] focus:outline-hidden focus:border-[#5B45FF]"
        >
          {BYOK_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id === "gemini" ? "Google Gemini (Free tier)" : p.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[10px] text-slate-500">{preset.helpText}</p>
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
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-[#5B45FF]"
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
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-[#5B45FF]"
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
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#5B45FF] hover:underline shrink-0"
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
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-[#5B45FF]"
          />
        </div>

        {/* Model preset */}
        <div>
          <label className="block text-[11px] font-bold text-[#18152B] mb-1">Model</label>
          <select
            value={presetHasModel ? config.model : "__custom__"}
            onChange={(e) => {
              if (e.target.value !== "__custom__") {
                onChange({ ...config, model: e.target.value });
              }
            }}
            data-testid="byok-model-select"
            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-hidden focus:border-[#5B45FF]"
          >
            {preset.models.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
            <option value="__custom__">Custom model ID…</option>
          </select>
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
          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono focus:outline-hidden focus:border-[#5B45FF]"
        />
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
          className="w-full py-2.5 rounded-xl bg-linear-to-r from-[#5B45FF] to-[#7C5CFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm cursor-pointer"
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
            className="px-3.5 py-1.5 rounded-lg bg-[#5B45FF] text-white text-xs font-semibold hover:brightness-105 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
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
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left bg-[#F3F0FF]/50 hover:bg-[#F3F0FF]/80 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#5B45FF] text-white flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#18152B] truncate">
                Connect your AI key to unlock AI tools
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                1-step setup · Stays strictly in your browser
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-[#5B45FF] text-white text-[11px] font-bold shrink-0">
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
              className="px-3.5 py-2.5 rounded-xl bg-[#F3F0FF]/70 border border-[#5B45FF]/20 text-[11px] text-[#3B2E8C] flex items-start gap-2 leading-relaxed"
            >
              <Info className="w-3.5 h-3.5 text-[#5B45FF] shrink-0 mt-0.5" />
              <span>
                <strong>Don&apos;t have a paid AI subscription?</strong> We suggest using{" "}
                <strong>Google Gemini&apos;s free tier</strong> — you can generate a free key in{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline hover:text-[#5B45FF]"
                >
                  Google AI Studio
                </a>{" "}
                in ~30 seconds.
              </span>
            </div>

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
            <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
              · {config.model || preset.defaultModel}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          data-testid="byok-settings-toggle"
          className="text-[11px] font-bold text-[#5B45FF] hover:underline shrink-0 cursor-pointer"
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
        <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-[#FAF9FC]">
          {formFields}
        </div>
      )}
    </div>
  );
}
