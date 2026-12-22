import React from "react";
import { AlertCircle, CheckCircle2, ChevronDown, KeyRound, Loader2 } from "lucide-react";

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
}: ByokSettingsCardProps) {
  const preset = getProviderPreset(config.provider);
  const configured = isByokConfigured(config);
  const presetHasModel = preset.models.some((m) => m.value === config.model);

  const handleProviderChange = (nextProvider: ByokProvider) => {
    const nextPreset = getProviderPreset(nextProvider);
    onChange({
      ...config,
      provider: nextProvider,
      model: nextPreset.defaultModel,
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={onToggleOpen}
        data-testid="byok-settings-toggle"
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#18152B] hover:bg-slate-50 transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          <KeyRound className="w-3.5 h-3.5 text-[#5B45FF] shrink-0" />
          <span className="truncate">API Settings (BYOK)</span>
          <span
            data-testid="byok-status-badge"
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
              configured
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {configured ? `${preset.shortLabel} Active` : "Key Required"}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {testStatus && testStatus.type === "success" && (
        <div
          data-testid="byok-test-status"
          className="px-4 py-2 border-t border-emerald-100 bg-emerald-50/80 text-emerald-800 text-[11px] font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{testStatus.message}</span>
        </div>
      )}

      {open && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-3 bg-[#FAF9FC]">
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Bring your own API key to use AI tools. Your key stays strictly in your browser’s{" "}
            <code>localStorage</code> and connects directly to your chosen provider—never through our server.
          </p>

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
                  {p.label}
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
            {/* API Key */}
            <div>
              <label className="block text-[11px] font-bold text-[#18152B] mb-1">
                {preset.keyLabel}
              </label>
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
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                Clear Key
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={onSave}
              data-testid="byok-save-btn"
              className="px-3.5 py-1.5 rounded-lg bg-[#5B45FF] text-white text-xs font-semibold hover:brightness-105 disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? "Testing & Saving…" : "Save Settings"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
