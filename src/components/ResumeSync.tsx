import { AlertTriangle, Check, CloudOff, Clock, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AccountStatus } from "@/hooks/use-resume-account";
import type { ConflictChoice, ResumeConflict, StoredResume } from "@/lib/resume-cloud";

type StatusLook = {
  label: string;
  detail: string;
  tone: string;
  icon: typeof Check;
  spin?: boolean;
};

export const SYNC_STATUS: Record<Exclude<AccountStatus, "guest">, StatusLook> = {
  loading: {
    label: "Loading",
    detail: "Loading your resumes from your account…",
    tone: "border-slate-200 bg-white text-slate-600",
    icon: Loader2,
    spin: true,
  },
  saved: {
    label: "Saved",
    detail: "All changes are saved to your account.",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: Check,
  },
  pending: {
    label: "Waiting to sync",
    detail: "Your latest changes are waiting to be saved to your account.",
    tone: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
  },
  saving: {
    label: "Saving",
    detail: "Saving your latest changes to your account…",
    tone: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Loader2,
    spin: true,
  },
  offline: {
    label: "Offline",
    detail:
      "You're offline. Changes are kept in this browser and will sync when you're back online.",
    tone: "border-slate-300 bg-slate-100 text-slate-700",
    icon: CloudOff,
  },
  error: {
    label: "Not saved",
    detail:
      "The latest changes couldn't be saved. They're kept in this browser and will be retried.",
    tone: "border-rose-200 bg-rose-50 text-rose-700",
    icon: AlertTriangle,
  },
  conflict: {
    label: "Review changes",
    detail: "A resume was changed on another device. Choose which version to keep.",
    tone: "border-rose-200 bg-rose-50 text-rose-700",
    icon: AlertTriangle,
  },
};

/** Top-bar indicator: says whether the latest changes reached the account. */
export function SyncStatus({ status, onReview }: { status: AccountStatus; onReview: () => void }) {
  if (status === "guest") return null;
  const look = SYNC_STATUS[status];
  const Icon = look.icon;
  const body = (
    <>
      <Icon className={`w-4 h-4 shrink-0 ${look.spin ? "animate-spin" : ""}`} aria-hidden="true" />
      <span>{look.label}</span>
    </>
  );
  const shape = `h-9 shrink-0 rounded-xl border px-2.5 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${look.tone}`;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="sync-status"
      data-status={status}
      title={look.detail}
    >
      {status === "conflict" ? (
        <button
          type="button"
          onClick={onReview}
          className={`${shape} underline-offset-2 hover:underline`}
        >
          {body}
        </button>
      ) : (
        <div className={shape}>{body}</div>
      )}
    </div>
  );
}

/** Small label for one resume on Overview. */
export function ResumeSyncBadge({ state }: { state: "saved" | "waiting" | "conflict" }) {
  const look =
    state === "saved"
      ? { text: "Saved to account", tone: "text-emerald-700" }
      : state === "waiting"
        ? { text: "Waiting to sync", tone: "text-amber-700" }
        : { text: "Needs review", tone: "text-rose-700" };
  return (
    <span data-testid="resume-sync" className={`text-xs font-semibold ${look.tone}`}>
      {look.text}
    </span>
  );
}

export type ResumeFact = { id: string; label: string; value: string; key: string };

function editedAt(resume: StoredResume | null): string {
  const time = Date.parse(resume?.updatedAt ?? "");
  return Number.isNaN(time) ? "Unknown" : new Date(time).toLocaleString();
}

/** Lets the person compare both versions of a resume and choose which to keep. */
export function ConflictDialog({
  open,
  onOpenChange,
  conflicts,
  resumes,
  describe,
  onResolve,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conflicts: ResumeConflict[];
  resumes: StoredResume[];
  describe: (resume: StoredResume) => ResumeFact[];
  onResolve: (id: string, choice: ConflictChoice) => void;
}) {
  const conflict = conflicts[0];
  const mine = conflict ? resumes.find((r) => r.id === conflict.id) : undefined;
  // Unmounted while closed, so reopening straight after closing always starts from a clean window.
  if (!open || !conflict || !mine) return null;
  const theirs = conflict.theirs?.resume ?? null;

  const mineFacts = describe(mine);
  const theirFacts = theirs ? describe(theirs) : [];
  const ids = [...new Set([...mineFacts, ...theirFacts].map((fact) => fact.id))];
  const rows = ids
    .map((id) => ({
      id,
      mine: mineFacts.find((fact) => fact.id === id),
      theirs: theirFacts.find((fact) => fact.id === id),
    }))
    .filter((row) => row.mine?.key !== row.theirs?.key);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A decision window: only Escape or the close button dismiss it, never a stray click outside. */}
      <DialogContent
        className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {theirs
              ? `"${mine.name ?? "This resume"}" was changed on another device`
              : `"${mine.name ?? "This resume"}" was deleted on another device`}
          </DialogTitle>
          <DialogDescription>
            {theirs
              ? "This device has changes that were not saved yet, and your account has a different version. Choose the one you want to keep."
              : "This device has changes that were not saved yet. Choose whether to keep this resume."}
            {conflicts.length > 1 ? ` ${conflicts.length - 1} more to review after this one.` : ""}
          </DialogDescription>
        </DialogHeader>

        {theirs && (
          <div className="rounded-lg border text-sm" data-testid="conflict-compare">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] border-b bg-muted/50 font-semibold">
              <div className="p-3">
                This device
                <span className="block text-xs font-normal text-muted-foreground">
                  Edited {editedAt(mine)}
                </span>
              </div>
              <div className="border-l p-3">
                Your account
                <span className="block text-xs font-normal text-muted-foreground">
                  Edited {editedAt(theirs)}
                </span>
              </div>
            </div>
            {rows.length === 0 && (
              <p className="p-3 text-muted-foreground">
                Both versions show the same content; only small details differ.
              </p>
            )}
            {rows.map((row) => (
              <div key={row.id} className="border-b last:border-b-0">
                <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {row.mine?.label ?? row.theirs?.label}
                </p>
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <p className="p-3 pt-1 break-words">{row.mine?.value || "Not in this version"}</p>
                  <p className="border-l p-3 pt-1 break-words">
                    {row.theirs?.value || "Not in this version"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {theirs ? (
            <>
              <Button variant="outline" onClick={() => onResolve(conflict.id, "both")}>
                Keep both
              </Button>
              <Button variant="outline" onClick={() => onResolve(conflict.id, "theirs")}>
                Keep account version
              </Button>
              <Button onClick={() => onResolve(conflict.id, "mine")}>
                Keep this device's version
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => onResolve(conflict.id, "theirs")}>
                Delete it here too
              </Button>
              <Button onClick={() => onResolve(conflict.id, "mine")}>Keep this resume</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
