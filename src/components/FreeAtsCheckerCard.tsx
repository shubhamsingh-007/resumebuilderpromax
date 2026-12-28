import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  FileText,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";

import { runFreeAtsAudit } from "@/lib/free-ats-checker";
import type { ResumeData } from "@/lib/resume-templates";

interface FreeAtsCheckerCardProps {
  resume: ResumeData;
  pageCount?: number;
  onAddKeyword?: (keyword: string) => void;
  onJumpToSection?: (secId: string) => void;
  onSwapWeakPhrase?: (
    secId: string,
    itemId: string,
    bulletIndex: number,
    weakPhrase: string,
    replacementVerb: string,
  ) => void;
}

export function FreeAtsCheckerCard({
  resume,
  pageCount = 1,
  onAddKeyword,
  onJumpToSection,
  onSwapWeakPhrase,
}: FreeAtsCheckerCardProps) {
  const [jdInput, setJdInput] = useState("");
  const [checksOpen, setChecksOpen] = useState(true);
  const [atsViewOpen, setAtsViewOpen] = useState(false);

  const audit = useMemo(
    () => runFreeAtsAudit(resume, jdInput, pageCount),
    [resume, jdInput, pageCount],
  );

  const scoreTone =
    audit.score >= 85
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : audit.score >= 70
        ? "bg-brand-selected-bg text-brand-primary border-brand-primary/20"
        : "bg-amber-50 text-amber-800 border-amber-200";

  return (
    <div
      data-testid="free-ats-checker-card"
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs overflow-hidden"
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setChecksOpen((o) => !o)}
        aria-expanded={checksOpen}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FBF8F6] transition cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-[#18152B]">
                Free ATS &amp; Resume Check
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                No API key needed
              </span>
            </div>
            <p className="text-[11px] text-slate-600 truncate">
              Instant local audit · {audit.wordCount} words · {audit.quantifiedBullets}/
              {audit.bulletCount} quantified bullets
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="free-ats-score"
            className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold tabular-nums ${scoreTone}`}
          >
            {audit.score}/100
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${checksOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {checksOpen && (
        <div className="px-4 pb-4 pt-2 border-t border-[#ECE7E4] space-y-4">
          {/* Health Checks */}
          <ul className="space-y-2">
            {audit.checks.map((chk) => (
              <li
                key={chk.id}
                className="flex items-start gap-2 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4]/80 px-3 py-2"
              >
                {chk.severity === "pass" && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                {chk.severity === "warn" && (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                {chk.severity === "fail" && (
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#18152B]">{chk.label}</div>
                  <p className="text-[11px] text-slate-600 leading-snug">{chk.detail}</p>
                </div>
              </li>
            ))}
          </ul>

          {/* Actionable Bullet Fixes */}
          {audit.bulletDiagnostics.length > 0 && (
            <div
              data-testid="free-ats-bullet-diagnostics"
              className="space-y-2 pt-2 border-t border-[#ECE7E4]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#18152B] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Bullet Fixes ({audit.bulletDiagnostics.length})</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500">
                  1-click local edits
                </span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto thin-scroll pr-0.5">
                {audit.bulletDiagnostics.map((diag) => (
                  <div
                    key={diag.id}
                    className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-amber-900 truncate">
                        {diag.roleLabel} · {diag.reason}
                      </span>
                      {onJumpToSection && (
                        <button
                          type="button"
                          onClick={() => onJumpToSection(diag.secId)}
                          className="inline-flex items-center gap-0.5 text-[10px] font-bold text-brand-primary hover:underline shrink-0 cursor-pointer"
                        >
                          <span>Edit</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-700 leading-snug line-clamp-2">
                      “{diag.text}”
                    </p>
                    {diag.kind === "weak_phrase" &&
                      diag.matchedPhrase &&
                      diag.suggestedSwaps &&
                      onSwapWeakPhrase && (
                        <div className="flex items-center flex-wrap gap-1 pt-0.5">
                          <span className="text-[10px] font-semibold text-slate-500 mr-0.5">
                            Swap with:
                          </span>
                          {diag.suggestedSwaps.map((verb) => (
                            <button
                              key={verb}
                              type="button"
                              onClick={() =>
                                onSwapWeakPhrase(
                                  diag.secId,
                                  diag.itemId,
                                  diag.bulletIndex,
                                  diag.matchedPhrase!,
                                  verb,
                                )
                              }
                              className="px-2 py-0.5 rounded-md bg-white hover:bg-brand-selected-bg border border-amber-300 hover:border-brand-primary text-[10px] font-bold text-[#18152B] hover:text-brand-primary transition cursor-pointer"
                            >
                              {verb}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Instant Free JD Keyword Overlap */}
          <div className="space-y-2 pt-2 border-t border-[#ECE7E4]">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="free-jd-input"
                className="text-xs font-bold text-[#18152B] inline-flex items-center gap-1.5"
              >
                <Target className="w-3.5 h-3.5 text-brand-primary" />
                <span>Quick JD Keyword Match (Free, Local)</span>
              </label>
              {audit.jdMatch && (
                <span
                  data-testid="free-jd-match-score"
                  className="text-[11px] font-extrabold text-brand-primary tabular-nums"
                >
                  {audit.jdMatch.score}% keyword match
                </span>
              )}
            </div>

            <textarea
              id="free-jd-input"
              data-testid="free-jd-textarea"
              rows={3}
              value={jdInput}
              onChange={(e) => setJdInput(e.target.value)}
              placeholder="Paste a job description here to instantly see matched & missing skills/phrases (runs locally in your browser)…"
              className="w-full px-3 py-2 rounded-xl bg-[#F3F2F7] text-xs leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
            />

            {audit.jdMatch && (
              <div className="space-y-2.5 pt-1">
                {audit.jdMatch.matchedKeywords.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                      Matched ({audit.jdMatch.matchedKeywords.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {audit.jdMatch.matchedKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {audit.jdMatch.missingKeywords.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                      Missing from resume ({audit.jdMatch.missingKeywords.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {audit.jdMatch.missingKeywords.map((kw) =>
                        onAddKeyword ? (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => onAddKeyword(kw)}
                            title={`Confirm and add "${kw}" to Skills`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold text-amber-900 transition cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{kw}</span>
                          </button>
                        ) : (
                          <span
                            key={kw}
                            className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900"
                          >
                            {kw}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Plain-Text ATS Simulator */}
          <div className="pt-2 border-t border-[#ECE7E4]">
            <button
              type="button"
              data-testid="ats-plain-text-toggle"
              onClick={() => setAtsViewOpen((o) => !o)}
              aria-expanded={atsViewOpen}
              className="w-full flex items-center justify-between gap-2 text-xs font-bold text-slate-700 hover:text-[#18152B] transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                <span>Plain-Text ATS Simulator</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 transition-transform ${atsViewOpen ? "rotate-180" : ""}`}
              />
            </button>
            {atsViewOpen && (
              <pre
                data-testid="ats-plain-text-preview"
                className="mt-2 max-h-48 overflow-y-auto thin-scroll rounded-xl bg-slate-900 text-slate-100 p-3 text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-words"
              >
                {audit.atsPlainText || "Start adding content to preview plain-text ATS output."}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
