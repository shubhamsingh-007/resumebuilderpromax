import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useModalHistory } from "@/hooks/use-modal-history";
import { STAGE_COLORS, type JobCard, type JobStage } from "@/lib/job-tracker/types";

export function StageManagerDialog({
  open,
  onOpenChange,
  stages,
  jobs,
  onCreateStage,
  onUpdateStage,
  onReorderStages,
  onDeleteStage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stages: JobStage[];
  jobs: JobCard[];
  onCreateStage: (input: {
    name: string;
    color: string;
    is_applied_stage: boolean;
  }) => Promise<void>;
  onUpdateStage: (input: {
    id: string;
    name?: string;
    color?: string;
    is_applied_stage?: boolean;
  }) => Promise<void>;
  onReorderStages: (orderedIds: string[]) => Promise<void>;
  onDeleteStage: (stageId: string, targetStageId?: string) => Promise<void>;
}) {
  useModalHistory(open, () => onOpenChange(false), "stage-manager-dialog");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(STAGE_COLORS[1].hex);
  const [newIsApplied, setNewIsApplied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deletingStage, setDeletingStage] = useState<JobStage | null>(null);
  const [migrationTargetId, setMigrationTargetId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const ordered = [...stages].sort((a, b) => a.position - b.position);

  const countForStage = (stageId: string) => jobs.filter((j) => j.stage_id === stageId).length;

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onCreateStage({
        name: newName.trim(),
        color: newColor,
        is_applied_stage: newIsApplied,
      });
      setNewName("");
      setNewIsApplied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create stage.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStage = async (input: {
    id: string;
    name?: string;
    color?: string;
    is_applied_stage?: boolean;
  }) => {
    setError(null);
    try {
      await onUpdateStage(input);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update stage.");
    }
  };

  const moveStage = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= ordered.length) return;
    const copy = [...ordered];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(nextIdx, 0, moved);
    setBusy(true);
    setError(null);
    try {
      await onReorderStages(copy.map((s) => s.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reorder stages.");
    } finally {
      setBusy(false);
    }
  };

  const initiateDelete = (stage: JobStage) => {
    const fallbackTarget = ordered.find((s) => s.id !== stage.id)?.id ?? "";
    setMigrationTargetId(fallbackTarget);
    setDeletingStage(stage);
    setError(null);
  };

  const confirmDelete = async () => {
    if (!deletingStage) return;
    const cardCount = countForStage(deletingStage.id);
    if (cardCount > 0 && !migrationTargetId) {
      setError("Select a destination stage for existing jobs.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDeleteStage(deletingStage.id, cardCount > 0 ? migrationTargetId : undefined);
      setDeletingStage(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete stage.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-[#18152B]">
            Customize Stages
          </DialogTitle>
          <DialogDescription>
            Add, rename, recolor, reorder, or delete columns on your Kanban board.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
          >
            {error}
          </div>
        )}

        {deletingStage ? (
          <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/60 space-y-3">
            <h3 className="text-sm font-bold text-[#18152B]">Delete “{deletingStage.name}”?</h3>
            {countForStage(deletingStage.id) > 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-[#18152B]">
                  This stage currently holds <strong>{countForStage(deletingStage.id)}</strong> job
                  {countForStage(deletingStage.id) === 1 ? "" : "s"} (including any archived).
                  Choose where to move them before deleting:
                </p>
                <select
                  aria-label="Move existing jobs to stage"
                  value={migrationTargetId}
                  onChange={(e) => setMigrationTargetId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm"
                >
                  {ordered
                    .filter((s) => s.id !== deletingStage.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                This stage is empty and can be removed right away.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingStage(null)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={confirmDelete}
                disabled={busy}
              >
                {busy ? "Deleting…" : "Confirm Delete"}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {ordered.map((stage, idx) => (
                <div
                  key={stage.id}
                  className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-[#ECE7E4] bg-white"
                >
                  <input
                    type="color"
                    aria-label={`Color for ${stage.name}`}
                    value={stage.color}
                    onChange={(e) =>
                      void handleUpdateStage({ id: stage.id, color: e.target.value })
                    }
                    className="w-7 h-7 rounded-lg border border-[#ECE7E4] cursor-pointer shrink-0 p-0"
                  />
                  <Input
                    aria-label={`Rename ${stage.name}`}
                    defaultValue={stage.name}
                    onBlur={(e) => {
                      const next = e.target.value.trim();
                      if (next && next !== stage.name) {
                        void handleUpdateStage({ id: stage.id, name: next });
                      }
                    }}
                    className="h-8 flex-1 min-w-[120px] text-sm"
                  />
                  <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stage.is_applied_stage}
                      onChange={(e) =>
                        void handleUpdateStage({ id: stage.id, is_applied_stage: e.target.checked })
                      }
                      className="accent-[#BE185D]"
                    />
                    Applied
                  </label>
                  <span className="text-[11px] text-slate-600 tabular-nums w-8 text-right">
                    {countForStage(stage.id)}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Move ${stage.name} up`}
                      disabled={busy || idx === 0}
                      onClick={() => void moveStage(idx, -1)}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Move ${stage.name} down`}
                      disabled={busy || idx === ordered.length - 1}
                      onClick={() => void moveStage(idx, 1)}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-slate-600 hover:text-rose-600"
                      aria-label={`Delete ${stage.name}`}
                      disabled={busy || ordered.length <= 1}
                      onClick={() => initiateDelete(stage)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#ECE7E4] space-y-2.5">
              <Label className="text-xs font-bold text-[#18152B]">Add New Stage</Label>
              <div className="flex items-center gap-2">
                <Input
                  placeholder="e.g. Phone Screen, Onsite, Ghosted"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAdd();
                    }
                  }}
                />
                <Button type="button" onClick={handleAdd} disabled={busy || !newName.trim()}>
                  <Plus className="w-4 h-4 mr-1" /> Add
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {STAGE_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      aria-label={c.name}
                      onClick={() => setNewColor(c.hex)}
                      className={`w-6 h-6 rounded-full transition ${
                        newColor === c.hex ? "ring-2 ring-offset-2 ring-[#BE185D]" : ""
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsApplied}
                    onChange={(e) => setNewIsApplied(e.target.checked)}
                    className="accent-[#BE185D]"
                  />
                  Prompt for resume when moved here
                </label>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
