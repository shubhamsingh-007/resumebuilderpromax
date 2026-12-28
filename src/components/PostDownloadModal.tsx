import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Cloud,
  Copy,
  HelpCircle,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { ResponsiveModal } from "@/components/ui/responsive-modal";

export interface PostDownloadInfo {
  format: "pdf" | "docx";
  mode: "server" | "print" | "docx";
}

export const POST_DOWNLOAD_MUTE_KEY = "resumeflow_post_download_muted_v1";

export function isPostDownloadMutedForSignedIn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(POST_DOWNLOAD_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPostDownloadMutedForSignedIn(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (muted) {
      window.localStorage.setItem(POST_DOWNLOAD_MUTE_KEY, "1");
    } else {
      window.localStorage.removeItem(POST_DOWNLOAD_MUTE_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

interface PostDownloadModalProps {
  info: PostDownloadInfo | null;
  isSignedIn: boolean;
  resumeName: string;
  onClose: () => void;
  onOpenAuth: (mode: "signup" | "login", prompt: string) => void;
  onOpenAtsChecker: () => void;
  onDuplicateResume: () => void;
  onShareApp: () => void;
}

export function PostDownloadModal({
  info,
  isSignedIn,
  resumeName,
  onClose,
  onOpenAuth,
  onOpenAtsChecker,
  onDuplicateResume,
  onShareApp,
}: PostDownloadModalProps) {
  const [showPrintTip, setShowPrintTip] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    if (info) {
      setShowPrintTip(false);
      setDontShowAgain(isPostDownloadMutedForSignedIn());
    }
  }, [info]);

  const title = info?.format === "docx" ? "Word file downloaded" : "Export complete";
  const subtitle =
    info?.format === "docx"
      ? "Your ATS-friendly single-column Word (.docx) file is saved to your device."
      : "Good luck with your application!";

  const handleMuteToggle = (checked: boolean) => {
    setDontShowAgain(checked);
    setPostDownloadMutedForSignedIn(checked);
  };

  return (
    <ResponsiveModal
      open={Boolean(info)}
      onOpenChange={(next) => !next && onClose()}
      title={title}
      variant="dialog"
      contentClassName="p-5 space-y-4"
    >
      {/* Top confirmation strip */}
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-slate-700 leading-relaxed">{subtitle}</p>
            {isSignedIn && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <Cloud className="w-3 h-3" />
                Saved to account
              </span>
            )}
          </div>
          {isSignedIn && resumeName.trim() && (
            <p className="text-xs text-slate-500">
              Ready to put <span className="font-semibold text-slate-700">{resumeName}</span> to work?
            </p>
          )}
        </div>
      </div>

      {/* GUEST VIEW: clean, non-pushy account creation prompt + friend share */}
      {!isSignedIn ? (
        <>
          <div className="rounded-2xl border border-[#ECE7E4] bg-[#FBF8F6] p-4 space-y-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#18152B]">
                Don&apos;t lose this resume
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Right now your edits only live in this browser. Create a free account to back them up
                across devices and keep snapshots in the Job Tracker.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                data-testid="post-download-save-cta"
                onClick={() => {
                  onClose();
                  onOpenAuth(
                    "signup",
                    "Create a free account to back up your resumes across devices.",
                  );
                }}
                className="w-full h-10 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold transition cursor-pointer"
              >
                Create Free Account
              </button>
              <div className="text-center text-[11px] text-slate-500">
                Already have an account?{" "}
                <button
                  type="button"
                  data-testid="post-download-login-cta"
                  onClick={() => {
                    onClose();
                    onOpenAuth("login", "Log in to sync this resume with your account.");
                  }}
                  className="font-semibold text-[#18152B] hover:underline cursor-pointer"
                >
                  Log in
                </button>
              </div>
            </div>
          </div>

          {/* Clear referral share strip — unmistakably shares the tool, not the user's resume */}
          <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 leading-snug">
              <span className="font-semibold text-[#18152B]">Like Resume Typeset?</span>{" "}
              Share this free tool with a friend.
            </div>
            <button
              type="button"
              data-testid="post-download-share-cta"
              onClick={onShareApp}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#18152B] transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share tool
            </button>
          </div>
        </>
      ) : (
        /* SIGNED-IN VIEW: Put this resume to work */
        <div className="space-y-3">
          <div className="rounded-2xl border border-[#ECE7E4] bg-[#FBF8F6] p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-brand-primary">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-[#18152B]">Track this application</div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Log the role in your Job Tracker and attach this resume snapshot so you always know
                  which version you sent.
                </p>
              </div>
            </div>
            <Link
              to="/jobs"
              data-testid="post-download-tracker-cta"
              onClick={onClose}
              className="w-full h-9 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            >
              <span>Open Job Tracker</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="post-download-ats-cta"
              onClick={() => {
                onClose();
                onOpenAtsChecker();
              }}
              className="text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-3 space-y-1 transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#18152B]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Check ATS &amp; JD Match</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Spot missing keywords locally before you hit submit.
              </p>
            </button>

            <button
              type="button"
              data-testid="post-download-duplicate-cta"
              onClick={() => {
                onClose();
                onDuplicateResume();
              }}
              className="text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-3 space-y-1 transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#18152B]">
                <Copy className="w-3.5 h-3.5 text-slate-600" />
                <span>Duplicate for another role</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Keep this version intact and tailor a separate copy.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Optional collapsible print tip — ONLY when browser print fallback was used */}
      {info?.mode === "print" && (
        <div className="text-[11px] text-slate-500">
          <button
            type="button"
            data-testid="post-download-print-tip-toggle"
            onClick={() => setShowPrintTip((v) => !v)}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Print dialog didn&apos;t save cleanly?</span>
          </button>
          {showPrintTip && (
            <p className="mt-1.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600 leading-relaxed">
              Next time, select <strong>Save as PDF</strong> as the destination and turn off{" "}
              <strong>Headers and footers</strong> in More settings for clean margins.
            </p>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        {isSignedIn ? (
          <>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="post-download-mute-checkbox"
                checked={dontShowAgain}
                onChange={(e) => handleMuteToggle(e.target.checked)}
                className="rounded border-slate-300 text-[#292524] focus:ring-0 cursor-pointer"
              />
              <span>Don&apos;t show after downloads</span>
            </label>
            <button
              type="button"
              data-testid="post-download-share-cta"
              onClick={onShareApp}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#18152B] transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Share this tool</span>
            </button>
          </>
        ) : (
          <div className="w-full flex justify-end">
            <button
              type="button"
              data-testid="post-download-dismiss-cta"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Maybe later
            </button>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}
