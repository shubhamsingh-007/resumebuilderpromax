import React from "react";
import {
  ArrowLeft,
  ClipboardCheck,
  FileText,
  Lock,
  MailPlus,
  Sparkles,
  Target,
} from "lucide-react";

export type AiToolId = "audit" | "jd-match" | "bullets" | "summary" | "cover-letter";

export interface AiToolCardDef {
  id: AiToolId;
  step: number;
  label: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const AI_TOOL_CARDS: AiToolCardDef[] = [
  {
    id: "audit",
    step: 1,
    label: "Resume Audit",
    tagline: "Get a hiring-manager grade & prioritized fixes",
    icon: ClipboardCheck,
  },
  {
    id: "jd-match",
    step: 2,
    label: "JD Matcher",
    tagline: "Score ATS fit & add missing keywords in 1 click",
    icon: Target,
  },
  {
    id: "bullets",
    step: 3,
    label: "Bullet Polisher",
    tagline: "Strengthen verbs & metrics with Before/After diff",
    icon: Sparkles,
  },
  {
    id: "summary",
    step: 4,
    label: "Summary Writer",
    tagline: "Generate 3 tailored executive summary variations",
    icon: FileText,
  },
  {
    id: "cover-letter",
    step: 5,
    label: "Cover Letter",
    tagline: "Draft a tailored cover letter or recruiter note",
    icon: MailPlus,
  },
];

export interface AiToolBadgeInfo {
  label: string;
  tone: "emerald" | "indigo" | "slate";
}

interface AiToolsHubProps {
  badges: Partial<Record<AiToolId, AiToolBadgeInfo>>;
  onSelectTool: (toolId: AiToolId) => void;
  /** When true, displays all tool cards as locked previews until an AI key is connected. */
  locked?: boolean;
}

function badgeClasses(tone: AiToolBadgeInfo["tone"]): string {
  if (tone === "emerald") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (tone === "indigo") return "bg-brand-selected-bg text-brand-primary border-[#DDD6FE]";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export function AiToolsHub({ badges, onSelectTool, locked = false }: AiToolsHubProps) {
  return (
    <div data-testid="ai-tools-hub" className="space-y-3">
      <div>
        <h2 className="text-base font-extrabold text-[#18152B]">What would you like to improve?</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          {locked
            ? "Connect your AI key above to unlock these tools."
            : "Follow the recommended order or jump straight into any tool."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {AI_TOOL_CARDS.map((tool) => {
          const Icon = tool.icon;
          const badge = !locked ? badges[tool.id] : undefined;
          return (
            <button
              key={tool.id}
              type="button"
              disabled={locked}
              aria-disabled={locked}
              data-testid={`ai-hub-card-${tool.id}`}
              onClick={() => {
                if (!locked) onSelectTool(tool.id);
              }}
              className={`text-left p-3.5 rounded-2xl border flex flex-col gap-2 transition ${
                locked
                  ? "bg-white/75 border-[#ECE7E4] opacity-75 cursor-not-allowed"
                  : "bg-white border-[#ECE7E4] hover:border-brand-primary hover:shadow-xs cursor-pointer"
              }`}
            >
              <div className="flex items-center justify-between w-full gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                      locked
                        ? "bg-slate-100 text-slate-600"
                        : "bg-brand-selected-bg text-brand-primary"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                    Step {tool.step}
                  </span>
                </div>
                {locked ? (
                  <Lock
                    data-testid={`ai-hub-lock-${tool.id}`}
                    className="w-3.5 h-3.5 text-slate-600 shrink-0"
                  />
                ) : (
                  badge && (
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${badgeClasses(badge.tone)}`}
                    >
                      {badge.label}
                    </span>
                  )
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#18152B]">{tool.label}</div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{tool.tagline}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface AiToolHeaderBarProps {
  toolId: AiToolId;
  onBack: () => void;
}

export function AiToolHeaderBar({ toolId, onBack }: AiToolHeaderBarProps) {
  const tool = AI_TOOL_CARDS.find((t) => t.id === toolId) ?? AI_TOOL_CARDS[0]!;
  return (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        data-testid="ai-back-to-hub"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-primary hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>All AI Tools</span>
      </button>
      <span className="text-[11px] font-semibold text-slate-600">
        Step {tool.step} of {AI_TOOL_CARDS.length} · {tool.label}
      </span>
    </div>
  );
}
