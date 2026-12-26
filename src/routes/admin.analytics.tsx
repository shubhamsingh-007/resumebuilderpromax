import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Clock,
  Download,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  checkIsTelemetryAdmin,
  fetchTelemetryDashboard,
  type TelemetryAudience,
  type TelemetryDashboardData,
} from "@/lib/telemetry";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({
    meta: [
      { title: "Founder Analytics — Resume Typeset" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminAnalyticsPage,
});

const WINDOW_OPTIONS = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
] as const;

const AUDIENCE_OPTIONS: Array<{ label: string; value: TelemetryAudience }> = [
  { label: "All users", value: "all" },
  { label: "Guests", value: "guest" },
  { label: "Signed-in", value: "signed_in" },
];

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

function formatPercent(part: number, total: number): string {
  if (!total || total <= 0) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

function formatFeatureLabel(key: string): string {
  const [group, rawName] = key.split(":");
  const name = (rawName ?? key).replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
  switch (group) {
    case "ai":
      return `AI · ${name}`;
    case "customize":
      return `Customize · ${name}`;
    case "section":
      return `Section · ${name}`;
    case "export":
      return `Export · ${rawName?.toUpperCase() ?? name}`;
    case "jobs":
      return `Job Tracker · ${name}`;
    case "resume":
      return `Resume · ${name}`;
    case "settings":
      return `Settings · ${name}`;
    default:
      return name;
  }
}

function formatShortDate(isoDay: string): string {
  const parsed = new Date(`${isoDay}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDay;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function AdminAnalyticsPage() {
  const [authState, setAuthState] = useState<"checking" | "unauthorized" | "authorized">(
    "checking",
  );
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [days, setDays] = useState<number>(30);
  const [audience, setAudience] = useState<TelemetryAudience>("all");
  const [data, setData] = useState<TelemetryDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData.session?.user;
        if (!user) {
          if (active) {
            setUserEmail(null);
            setAuthState("unauthorized");
          }
          return;
        }
        if (active) setUserEmail(user.email ?? null);
        const isAdmin = await checkIsTelemetryAdmin(true);
        if (active) setAuthState(isAdmin ? "authorized" : "unauthorized");
      } catch {
        if (active) setAuthState("unauthorized");
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTelemetryDashboard(days, audience);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load analytics.");
    } finally {
      setLoading(false);
    }
  }, [days, audience]);

  useEffect(() => {
    if (authState === "authorized") {
      void loadDashboard();
    }
  }, [authState, loadDashboard]);

  const maxDailyVisitors = useMemo(() => {
    if (!data?.daily?.length) return 1;
    return Math.max(1, ...data.daily.map((d) => d.total_visitors));
  }, [data]);

  const maxFeatureEvents = useMemo(() => {
    if (!data?.top_features?.length) return 1;
    return Math.max(1, ...data.top_features.map((f) => f.events));
  }, [data]);

  if (authState === "checking") {
    return (
      <div className="min-h-dvh bg-[#FBF8F6] flex items-center justify-center px-4">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <RefreshCw className="w-4 h-4 animate-spin text-brand-primary" />
          Verifying admin access…
        </div>
      </div>
    );
  }

  if (authState === "unauthorized") {
    return (
      <div className="min-h-dvh bg-[#FBF8F6] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#ECE7E4] bg-white p-6 shadow-xs space-y-4 text-center">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#18152B] text-white flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#18152B] font-display">
              Private Founder Dashboard
            </h1>
            <p className="text-sm text-slate-600">
              {userEmail
                ? `Signed in as ${userEmail}, which does not have admin access to telemetry.`
                : "Sign in with your founder account in Resume Typeset to view analytics."}
            </p>
          </div>
          <div className="pt-1">
            <Button asChild size="sm" className="bg-[#18152B] hover:bg-[#272245] text-white">
              <Link to="/">
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Studio
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const funnel = data?.funnel;
  const aiHealth = data?.ai_health;
  const funnelSteps = funnel
    ? [
        { label: "Visited", value: funnel.visited },
        { label: "Started Resume", value: funnel.started_resume },
        { label: "Hit Download Gate", value: funnel.hit_download_gate },
        { label: "Signed Up / Logged In", value: funnel.signed_up },
        { label: "Exported PDF / DOCX", value: funnel.exported },
      ]
    : [];

  return (
    <div className="min-h-dvh bg-[#FBF8F6] text-[#18152B]">
      {/* HEADER */}
      <header className="sticky top-0 z-20 border-b border-[#ECE7E4] bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#18152B] text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight font-display truncate">
                  Founder Pulse
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="w-3 h-3" /> Zero-PII
                </span>
              </div>
              <p className="text-xs text-slate-600 truncate">
                100% in-house product telemetry · Resume Typeset
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date window */}
            <div
              role="group"
              aria-label="Date range"
              className="inline-flex rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] p-0.5"
            >
              {WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setDays(opt.days)}
                  className={`px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                    days === opt.days
                      ? "bg-[#18152B] text-white"
                      : "text-slate-600 hover:text-[#18152B]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Audience filter */}
            <div
              role="group"
              aria-label="Audience filter"
              className="inline-flex rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] p-0.5"
            >
              {AUDIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAudience(opt.value)}
                  className={`px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                    audience === opt.value
                      ? "bg-[#18152B] text-white"
                      : "text-slate-600 hover:text-[#18152B]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void loadDashboard()}
              className="rounded-xl gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>

            <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5">
              <Link to="/">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Studio
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadDashboard()}>
              Retry
            </Button>
          </div>
        )}

        {/* ROW 1: 5 KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <KpiCard
            icon={<Users className="w-4 h-4 text-brand-primary" />}
            label="Unique Visitors"
            value={summary ? summary.unique_visitors.toLocaleString() : "—"}
            sub={
              summary
                ? `${summary.guest_visitors} guests · ${summary.signed_in_visitors} signed-in`
                : "Loading…"
            }
          />
          <KpiCard
            icon={<Activity className="w-4 h-4 text-brand-primary" />}
            label="Total Sessions"
            value={summary ? summary.total_sessions.toLocaleString() : "—"}
            sub={
              data?.devices
                ? `${data.devices.desktop} desktop · ${data.devices.mobile} mobile`
                : "Loading…"
            }
          />
          <KpiCard
            icon={<Clock className="w-4 h-4 text-brand-primary" />}
            label="Avg Active Duration"
            value={summary ? formatDuration(summary.avg_active_seconds) : "—"}
            sub={
              summary
                ? `Median ${formatDuration(summary.median_active_seconds)}`
                : "Visible tab time"
            }
          />
          <KpiCard
            icon={<Download className="w-4 h-4 text-brand-primary" />}
            label="Total Exports"
            value={summary ? summary.total_exports.toLocaleString() : "—"}
            sub={
              summary
                ? `${summary.pdf_exports} PDF · ${summary.docx_exports} Word · ${summary.json_exports} JSON`
                : "Loading…"
            }
          />
          <KpiCard
            icon={<Sparkles className="w-4 h-4 text-brand-primary" />}
            label="AI Tool Runs"
            value={summary ? summary.ai_tool_runs.toLocaleString() : "—"}
            sub={
              summary
                ? `${formatPercent(summary.ai_tool_success, summary.ai_tool_runs)} success · ${summary.ai_fallback_recoveries} fallbacks`
                : "Loading…"
            }
          />
        </section>

        {/* ROW 2: DAILY VISITORS (GUEST vs SIGNED-IN) & EXPORTS */}
        <section className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#18152B]">
                Daily Unique Visitors &amp; Exports
              </h2>
              <p className="text-xs text-slate-600">
                Stacked guest vs. signed-in visitors per UTC day over the last {days} days.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#18152B]" /> Signed-in
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-brand-primary/60" /> Guest
              </span>
            </div>
          </div>

          {!data?.daily?.length ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500">
              No daily traffic recorded in this window yet.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="h-48 flex items-end gap-1 sm:gap-1.5 pt-4 border-b border-[#ECE7E4]">
                {data.daily.map((point) => {
                  const totalPct = Math.max(
                    point.total_visitors > 0 ? 4 : 0,
                    Math.round((point.total_visitors / maxDailyVisitors) * 100),
                  );
                  const signedPct =
                    point.total_visitors > 0
                      ? Math.round((point.signed_in_visitors / point.total_visitors) * 100)
                      : 0;
                  const guestPct = 100 - signedPct;

                  return (
                    <div
                      key={point.day}
                      className="flex-1 h-full flex flex-col justify-end group relative"
                      title={`${formatShortDate(point.day)}: ${point.total_visitors} visitors (${point.guest_visitors} guest, ${point.signed_in_visitors} signed-in) · ${point.exports} exports · ${point.rate_limit_hits} rate-limit hits`}
                    >
                      <div
                        className="w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-opacity group-hover:opacity-85"
                        style={{ height: `${totalPct}%` }}
                      >
                        {point.guest_visitors > 0 && (
                          <div
                            className="w-full bg-brand-primary/60"
                            style={{ height: `${guestPct}%` }}
                          />
                        )}
                        {point.signed_in_visitors > 0 && (
                          <div
                            className="w-full bg-[#18152B]"
                            style={{ height: `${signedPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{formatShortDate(data.daily[0]!.day)}</span>
                <span>{formatShortDate(data.daily[Math.floor(data.daily.length / 2)]!.day)}</span>
                <span>{formatShortDate(data.daily[data.daily.length - 1]!.day)}</span>
              </div>
            </div>
          )}
        </section>

        {/* ROW 3: TOP 10 FEATURES USED */}
        <section className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#18152B]">Top 10 Features Used</h2>
            <p className="text-xs text-slate-600">
              Most-used sections, customization panels, AI tools, exports, and Job Tracker actions.
            </p>
          </div>

          {!data?.top_features?.length ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No feature usage events recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.top_features.map((item) => {
                const widthPct = Math.max(4, Math.round((item.events / maxFeatureEvents) * 100));
                return (
                  <div key={item.feature_key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#18152B] truncate">
                        {formatFeatureLabel(item.feature_key)}
                      </span>
                      <span className="text-slate-600 shrink-0 tabular-nums">
                        <strong className="text-[#18152B]">{item.events}</strong> events ·{" "}
                        {item.unique_visitors} visitors
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#F4F1EE] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-primary"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ROW 4: ACTIVATION FUNNEL + AI HEALTH & RATE LIMITS */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Core Activation Funnel */}
          <div className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[#18152B]">Core Activation Funnel</h2>
              <p className="text-xs text-slate-600">
                Unique visitors progressing from arrival to exported PDF/DOCX.
              </p>
            </div>

            {funnelSteps.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No funnel data yet.</p>
            ) : (
              <div className="space-y-3">
                {funnelSteps.map((step, idx) => {
                  const base = funnelSteps[0]?.value || 1;
                  const pctOfTop = Math.round((step.value / Math.max(1, base)) * 100);
                  const prev = idx > 0 ? funnelSteps[idx - 1]!.value : step.value;
                  const stepConv = idx > 0 ? formatPercent(step.value, prev) : "100%";
                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#18152B]">
                          {idx + 1}. {step.label}
                        </span>
                        <span className="text-slate-600 tabular-nums">
                          <strong className="text-[#18152B]">{step.value.toLocaleString()}</strong>
                          {idx > 0 && (
                            <span className="ml-1.5 text-[11px] text-slate-500">
                              ({stepConv} from prev)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#F4F1EE] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#18152B]"
                          style={{ width: `${Math.max(step.value > 0 ? 3 : 0, pctOfTop)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Top Templates */}
            <div className="pt-4 border-t border-[#ECE7E4] space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Top Templates Started
              </h3>
              {!data?.top_templates?.length ? (
                <p className="text-xs text-slate-500">No template starts recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {data.top_templates.map((tpl) => (
                    <span
                      key={tpl.template_id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#ECE7E4] bg-[#FBF8F6] px-3 py-1 text-xs font-medium text-[#18152B]"
                    >
                      <span>{tpl.template_id}</span>
                      <span className="font-bold text-brand-primary tabular-nums">
                        {tpl.starts}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI Health & Rate-Limit Monitor */}
          <div className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#18152B]">
                  AI Health &amp; Rate-Limit Monitor
                </h2>
                <p className="text-xs text-slate-600">
                  Tracks 429 / 503 / quota errors for free-tier vs. paid BYOK users and fallback
                  recovery.
                </p>
              </div>
              {summary && summary.ai_rate_limit_hits > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 shrink-0 tabular-nums">
                  {summary.ai_rate_limit_hits} hits
                </span>
              )}
            </div>

            {/* Rate-limit headline split */}
            {summary && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] p-3">
                  <div className="text-[11px] font-semibold text-slate-500">Free-Tier Hits</div>
                  <div className="text-lg font-bold text-[#18152B] tabular-nums mt-0.5">
                    {summary.ai_rate_limit_free_tier_hits}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {formatPercent(
                      summary.ai_rate_limit_free_tier_hits,
                      summary.ai_rate_limit_hits,
                    )}{" "}
                    of all hits
                  </div>
                </div>
                <div className="rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] p-3">
                  <div className="text-[11px] font-semibold text-slate-500">Auto-Recovered</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                    {summary.ai_rate_limit_recovered}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {formatPercent(summary.ai_rate_limit_recovered, summary.ai_rate_limit_hits)}{" "}
                    saved
                  </div>
                </div>
                <div className="rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] p-3">
                  <div className="text-[11px] font-semibold text-slate-500">Shown to User</div>
                  <div className="text-lg font-bold text-rose-700 tabular-nums mt-0.5">
                    {summary.ai_rate_limit_shown_to_user}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {formatPercent(summary.ai_rate_limit_shown_to_user, summary.ai_rate_limit_hits)}{" "}
                    unrecovered
                  </div>
                </div>
              </div>
            )}

            {/* Error type pills */}
            {aiHealth && (
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg border border-[#ECE7E4] bg-white px-2.5 py-1 text-slate-700">
                  429 Rate Limit:{" "}
                  <strong className="tabular-nums">{aiHealth.error_types.rate_limit_429}</strong>
                </span>
                <span className="rounded-lg border border-[#ECE7E4] bg-white px-2.5 py-1 text-slate-700">
                  503 High Demand:{" "}
                  <strong className="tabular-nums">{aiHealth.error_types.high_demand_503}</strong>
                </span>
                <span className="rounded-lg border border-[#ECE7E4] bg-white px-2.5 py-1 text-slate-700">
                  402 Quota:{" "}
                  <strong className="tabular-nums">{aiHealth.error_types.quota_402}</strong>
                </span>
                <span className="rounded-lg border border-[#ECE7E4] bg-white px-2.5 py-1 text-slate-700">
                  Timeout: <strong className="tabular-nums">{aiHealth.error_types.timeout}</strong>
                </span>
              </div>
            )}

            {/* Top Rate-Limited Models */}
            <div className="space-y-2 pt-2 border-t border-[#ECE7E4]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Top Rate-Limited Models
              </h3>
              {!aiHealth?.rate_limited_models?.length ? (
                <p className="text-xs text-slate-500">
                  No rate-limit errors recorded in this window.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-[#ECE7E4]">
                        <th className="py-1.5 font-semibold">Model</th>
                        <th className="py-1.5 font-semibold text-right">Hits</th>
                        <th className="py-1.5 font-semibold text-right">Free</th>
                        <th className="py-1.5 font-semibold text-right">Saved</th>
                        <th className="py-1.5 font-semibold text-right">Shown</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE7E4]/60">
                      {aiHealth.rate_limited_models.map((row) => (
                        <tr key={`${row.provider}:${row.model}`}>
                          <td className="py-1.5 pr-2 font-medium text-[#18152B] truncate max-w-[200px]">
                            <span className="text-slate-500">{row.provider} / </span>
                            {row.model}
                          </td>
                          <td className="py-1.5 text-right font-bold tabular-nums">{row.hits}</td>
                          <td className="py-1.5 text-right text-slate-600 tabular-nums">
                            {row.free_tier_hits}
                          </td>
                          <td className="py-1.5 text-right text-emerald-700 font-semibold tabular-nums">
                            {row.recovered_hits}
                          </td>
                          <td className="py-1.5 text-right text-rose-700 font-semibold tabular-nums">
                            {row.shown_to_user_hits}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Top BYOK Providers */}
            <div className="space-y-2 pt-2 border-t border-[#ECE7E4]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                BYOK Providers Used
              </h3>
              {!aiHealth?.providers?.length ? (
                <p className="text-xs text-slate-500">No AI tool runs recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {aiHealth.providers.map((p) => (
                    <span
                      key={p.provider}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#ECE7E4] bg-[#FBF8F6] px-3 py-1 text-xs font-medium text-[#18152B]"
                    >
                      <span className="capitalize">{p.provider}</span>
                      <span className="font-bold text-brand-primary tabular-nums">{p.runs}</span>
                      {p.rate_limit_hits > 0 && (
                        <span className="text-[11px] text-amber-700">
                          ({p.rate_limit_hits} 429/503)
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {data?.generated_at && (
          <p className="text-[11px] text-slate-500 text-right">
            Last refreshed {new Date(data.generated_at).toLocaleString()}
          </p>
        )}
      </main>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border border-[#ECE7E4] bg-white p-4 shadow-xs space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-bold tracking-tight text-[#18152B] tabular-nums">{value}</div>
      <div className="text-[11px] text-slate-600 truncate">{sub}</div>
    </div>
  );
}
