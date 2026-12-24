import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Globe, Link2, Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-pickers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useModalHistory } from "@/hooks/use-modal-history";
import { detectDuplicateJobs } from "@/lib/job-tracker/domain";
import {
  JOB_TYPE_LABELS,
  JOB_TYPES,
  PRIORITIES,
  PRIORITY_LABELS,
  WORK_MODE_LABELS,
  WORK_MODES,
  type JobCard,
  type JobPriority,
  type JobStage,
  type JobType,
  type ScrapedJobDraft,
  type WorkMode,
} from "@/lib/job-tracker/types";

export interface NewJobPayload {
  stage_id: string;
  title: string;
  company: string;
  location: string;
  work_mode: WorkMode;
  job_type: JobType;
  source_url: string;
  source_name: string;
  date_posted: string | null;
  priority: JobPriority;
  description: string;
  notes: string;
}

const FIELD_LABELS: Record<string, string> = {
  stage_id: "Stage",
  title: "Job title",
  company: "Company",
  location: "Location",
  source_url: "Job link",
  url: "Job URL",
  date_posted: "Date posted",
  date_applied: "Date applied",
  description: "Description",
  notes: "Notes",
};

export function formatJobDialogError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const first = parsed[0] as { message?: unknown; path?: unknown };
        if (typeof first?.message === "string" && first.message.trim()) {
          const fieldKey =
            Array.isArray(first.path) && typeof first.path[0] === "string"
              ? first.path[0]
              : undefined;
          if (fieldKey === "stage_id") {
            return "Please select a valid stage and try again.";
          }
          const label = fieldKey ? (FIELD_LABELS[fieldKey] ?? fieldKey.replace(/_/g, " ")) : null;
          return label ? `${label}: ${first.message.trim()}` : first.message.trim();
        }
      }
    } catch {
      // Fall through to plain message.
    }
  }

  return trimmed;
}

export function AddJobDialog({
  open,
  onOpenChange,
  stages,
  defaultStageId,
  existingJobs,
  onCreate,
  onScrapeUrl,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stages: JobStage[];
  defaultStageId: string;
  existingJobs: JobCard[];
  onCreate: (payload: NewJobPayload) => Promise<void>;
  onScrapeUrl: (url: string) => Promise<ScrapedJobDraft>;
}) {
  const [tab, setTab] = useState<"manual" | "url">("manual");
  const [urlInput, setUrlInput] = useState("");
  const [scraping, setScraping] = useState(false);
  const [scrapeNotice, setScrapeNotice] = useState<string | null>(null);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  const [stageId, setStageId] = useState(defaultStageId);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState<WorkMode>("unspecified");
  const [jobType, setJobType] = useState<JobType>("full_time");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [datePosted, setDatePosted] = useState("");
  const [priority, setPriority] = useState<JobPriority>("medium");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStageId(defaultStageId);
    }
  }, [open, defaultStageId]);

  const effectiveStageId = stages.some((s) => s.id === stageId)
    ? stageId
    : (stages[0]?.id ?? defaultStageId);

  const duplicates = useMemo(
    () => detectDuplicateJobs(existingJobs, { title, company, source_url: sourceUrl }),
    [existingJobs, title, company, sourceUrl],
  );

  const resetForm = () => {
    setTab("manual");
    setUrlInput("");
    setScrapeNotice(null);
    setScrapeError(null);
    setStageId(defaultStageId);
    setTitle("");
    setCompany("");
    setLocation("");
    setWorkMode("unspecified");
    setJobType("full_time");
    setSourceUrl("");
    setSourceName("");
    setDatePosted("");
    setPriority("medium");
    setDescription("");
    setNotes("");
    setSubmitError(null);
  };

  useModalHistory(
    open,
    () => {
      resetForm();
      onOpenChange(false);
    },
    "add-job-dialog",
  );

  const handleFetchUrl = async () => {
    if (!urlInput.trim()) return;
    setScraping(true);
    setScrapeError(null);
    setScrapeNotice(null);
    try {
      const draft = await onScrapeUrl(urlInput.trim());
      setSourceUrl(draft.source_url);
      setSourceName(draft.source_name);
      if (draft.title) setTitle(draft.title);
      if (draft.company) setCompany(draft.company);
      if (draft.location) setLocation(draft.location);
      setWorkMode(draft.work_mode);
      setJobType(draft.job_type);
      if (draft.description) setDescription(draft.description);
      if (draft.date_posted) setDatePosted(draft.date_posted);
      setScrapeNotice(
        draft.notice ??
          "Extracted details from the link. Review and edit any field below before saving.",
      );
      setTab("manual");
    } catch (err) {
      setScrapeError(formatJobDialogError(err, "Could not fetch this URL."));
    } finally {
      setScraping(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !company.trim()) {
      setSubmitError("Job title and company are required.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onCreate({
        stage_id: effectiveStageId,
        title: title.trim(),
        company: company.trim(),
        location: location.trim(),
        work_mode: workMode,
        job_type: jobType,
        source_url: sourceUrl.trim(),
        source_name: sourceName.trim(),
        date_posted: datePosted || null,
        priority,
        description,
        notes,
      });
      resetForm();
      onOpenChange(false);
    } catch (err) {
      setSubmitError(formatJobDialogError(err, "Failed to save job."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-[#18152B]">Add Job</DialogTitle>
          <DialogDescription>
            Enter the essentials manually or paste a job posting URL to auto-fill and review.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "manual" | "url")}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="manual" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Manual Entry
            </TabsTrigger>
            <TabsTrigger value="url" className="gap-1.5">
              <Link2 className="w-3.5 h-3.5" /> Paste Job URL
            </TabsTrigger>
          </TabsList>

          <TabsContent value="url" className="space-y-4 pt-3">
            <div className="space-y-2">
              <Label htmlFor="scrape-job-url">Job posting URL</Label>
              <div className="flex gap-2">
                <Input
                  id="scrape-job-url"
                  type="url"
                  placeholder="https://boards.greenhouse.io/company/jobs/..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleFetchUrl();
                    }
                  }}
                />
                <Button
                  type="button"
                  onClick={handleFetchUrl}
                  disabled={scraping || !urlInput.trim()}
                >
                  {scraping ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Globe className="w-4 h-4" />
                  )}
                  <span className="ml-1.5">{scraping ? "Fetching…" : "Auto-fill"}</span>
                </Button>
              </div>
              <p className="text-xs text-slate-600">
                Extracts structured job metadata (JSON-LD / OpenGraph) server-side. If a site blocks
                automated fetching, your link is kept so you can fill in the details manually.
              </p>
            </div>

            {scrapeError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
              >
                {scrapeError}
              </div>
            )}
          </TabsContent>

          <TabsContent value="manual" className="pt-3">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {scrapeNotice && (
                <div className="p-3 rounded-xl bg-[#FDF2F8] border border-[#BE185D]/20 text-xs text-[#31238A]">
                  {scrapeNotice}
                </div>
              )}

              {duplicates[0] && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <span className="font-semibold">Possible duplicate detected: </span>
                    {duplicates[0].reason === "url"
                      ? `You already have a job with this URL (${duplicates[0].job.title} at ${duplicates[0].job.company}).`
                      : `You already track "${duplicates[0].job.title}" at ${duplicates[0].job.company}.`}
                    {duplicates[0].job.archived_at ? " (Currently archived)" : ""}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="job-title">Job Title *</Label>
                  <Input
                    id="job-title"
                    required
                    placeholder="e.g. Senior Product Manager"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-company">Company *</Label>
                  <Input
                    id="job-company"
                    required
                    placeholder="e.g. Stripe"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="job-stage">Stage</Label>
                  <select
                    id="job-stage"
                    value={effectiveStageId}
                    onChange={(e) => setStageId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-priority">Priority</Label>
                  <select
                    id="job-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as JobPriority)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="job-location">Location</Label>
                  <Input
                    id="job-location"
                    placeholder="Remote / NYC"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-work-mode">Work Mode</Label>
                  <select
                    id="job-work-mode"
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {WORK_MODES.map((m) => (
                      <option key={m} value={m}>
                        {WORK_MODE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-type">Job Type</Label>
                  <select
                    id="job-type"
                    value={jobType}
                    onChange={(e) => setJobType(e.target.value as JobType)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {JOB_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {JOB_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="job-url">Job Link</Label>
                  <Input
                    id="job-url"
                    type="url"
                    placeholder="https://..."
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-date-posted">Date Posted</Label>
                  <DatePicker
                    id="job-date-posted"
                    ariaLabel="Date Posted"
                    placeholder="Select date posted"
                    value={datePosted}
                    onChange={setDatePosted}
                  />
                </div>
              </div>

              {description && (
                <div className="space-y-1">
                  <Label htmlFor="job-desc">Extracted Description</Label>
                  <Textarea
                    id="job-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="job-notes">Quick Notes (optional)</Label>
                <Textarea
                  id="job-notes"
                  rows={2}
                  placeholder="Referral name, initial impressions, etc."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {submitError && (
                <p role="alert" className="text-xs text-rose-600 font-medium">
                  {submitError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#292524] hover:bg-[#1C1917] text-white"
                >
                  {submitting ? "Saving…" : duplicates.length > 0 ? "Save Anyway" : "Save Job"}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
