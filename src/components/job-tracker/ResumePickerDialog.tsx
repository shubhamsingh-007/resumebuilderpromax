import { useState } from "react";
import { FileText, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useModalHistory } from "@/hooks/use-modal-history";
import type { BoardResumeSummary } from "@/lib/job-tracker/jobs.functions";
import type { JobCard } from "@/lib/job-tracker/types";

export function ResumePickerDialog({
  open,
  onOpenChange,
  job,
  resumes,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job: JobCard | null;
  resumes: BoardResumeSummary[];
  onConfirm: (resume: BoardResumeSummary) => Promise<void>;
}) {
  useModalHistory(open && Boolean(job), () => onOpenChange(false), "resume-picker-dialog");
  const [selectedId, setSelectedId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  if (!job) return null;

  const activeId = resumes.some((r) => r.id === selectedId) ? selectedId : (resumes[0]?.id ?? "");

  const handleSave = async () => {
    const chosen = resumes.find((r) => r.id === activeId);
    if (!chosen) return;
    setBusy(true);
    try {
      await onConfirm(chosen);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-[#18152B]">
            Which resume did you send?
          </DialogTitle>
          <DialogDescription>
            We’ll freeze a read-only snapshot of this resume for <strong>{job.title}</strong> at{" "}
            <strong>{job.company}</strong>, so future edits never overwrite what you submitted.
          </DialogDescription>
        </DialogHeader>

        {resumes.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4] text-xs text-slate-600 space-y-2">
            <p>No synced resumes found in your account yet.</p>
            <p>
              Create or sync a resume in the Resume Builder first, then attach it from the job card.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {resumes.map((r) => {
              const selected = r.id === activeId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-3 ${
                    selected
                      ? "border-brand-primary bg-brand-selected-bg text-[#18152B]"
                      : "border-[#ECE7E4] bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-brand-primary shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{r.name}</div>
                      <div className="text-[11px] text-slate-600">
                        Revision {r.revision} · Updated{" "}
                        {new Date(r.updated_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Skip for now
          </Button>
          {resumes.length > 0 && (
            <Button
              type="button"
              onClick={handleSave}
              disabled={busy || !activeId}
              className="bg-[#18152B] hover:bg-[#272245] text-white"
            >
              {busy ? "Snapshotting…" : "Freeze & Attach Snapshot"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
