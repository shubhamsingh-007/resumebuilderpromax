import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useWebMCP } from "use-webmcp-tool";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  BarChart3,
  Briefcase,
  ExternalLink,
  FileText,
  GripVertical,
  Kanban,
  Loader2,
  MapPin,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

import { AppSidebar } from "@/components/AppSidebar";
import { AccountDialog, AccountSettingsDialog } from "@/components/ResumeAccount";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppSelect } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-pickers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { accountUserFromSupabase, type AccountUser } from "@/hooks/use-resume-account";
import { supabase } from "@/integrations/supabase/client";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import {
  clearDevTestAccountData,
  DEV_AUTH_EVENT,
  getDevTestUser,
  isDevTestUserId,
  signOutDevTestUser,
  updateDevTestUserName,
} from "@/lib/dev-test-auth";
import {
  devAttachSnapshot,
  devBulkMutateJobs,
  devCreateJob,
  devCreateStage,
  devDeleteContact,
  devDeleteInterview,
  devDeleteStage,
  devGetJobDetail,
  devMoveJob,
  devReorderStages,
  devUpdateJob,
  devUpdateStage,
  devUpsertContact,
  devUpsertInterview,
  devUpsertOffer,
  loadDevBoardState,
  loadLocalResumesForDevBoard,
  type DevJobBoardState,
} from "@/lib/job-tracker/dev-local-board";
import {
  createImmutableResumeSnapshotPayload,
  filterAndSortJobs,
  moveJobInBoard,
} from "@/lib/job-tracker/domain";
import {
  attachResumeSnapshot,
  bulkMutateJobs,
  createJob,
  createStage,
  deleteContact,
  deleteInterviewRound,
  deleteJobAttachment,
  deleteStage,
  fetchJobBoard,
  fetchJobDetail,
  getAttachmentSignedUrl,
  moveJob,
  reorderStages,
  scrapeJobUrl,
  updateJob,
  updateStage,
  uploadJobAttachment,
  upsertContact,
  upsertInterviewRound,
  upsertJobOffer,
  type BoardResumeSummary,
} from "@/lib/job-tracker/jobs.functions";
import { GUEST_PREVIEW_JOBS, GUEST_PREVIEW_STAGES } from "@/lib/job-tracker/guest-preview";
import {
  readJobTrackerNavStateFromUrl,
  writeJobTrackerNavState,
} from "@/lib/job-tracker/nav-state";
import {
  DEFAULT_BOARD_FILTERS,
  PRIORITIES,
  PRIORITY_LABELS,
  WORK_MODE_LABELS,
  toSafeHttpUrl,
  type BoardFilters,
  type JobCard,
  type JobPriority,
  type JobResumeSnapshot,
  type JobStage,
} from "@/lib/job-tracker/types";

import { trackEvent } from "@/lib/telemetry";

import { AddJobDialog, type NewJobPayload } from "./AddJobDialog";
import { JobDetailSheet } from "./JobDetailSheet";
import { ResumeOutcomesView } from "./ResumeOutcomesView";
import { ResumePickerDialog } from "./ResumePickerDialog";
import { ResumeSnapshotModal } from "./ResumeSnapshotModal";
import { StageManagerDialog } from "./StageManagerDialog";

const PRIORITY_STYLES: Record<JobPriority, string> = {
  high: "bg-rose-50 text-rose-700 border-rose-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

function JobCardTile({
  job,
  stages,
  selected,
  onToggleSelect,
  onOpenDetail,
  onOpenSnapshot,
  onQuickStageChange,
}: {
  job: JobCard;
  stages: JobStage[];
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onOpenSnapshot: (snap: JobResumeSnapshot) => void;
  onQuickStageChange: (jobId: string, nextStageId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: job.id,
    data: { type: "job", job },
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group rounded-2xl border bg-white p-3.5 shadow-xs transition ${
        isDragging
          ? "opacity-40 border-brand-primary shadow-lg"
          : selected
            ? "border-brand-primary ring-2 ring-brand-primary/15"
            : "border-[#ECE7E4] hover:border-slate-300 hover:shadow-sm"
      }`}
    >
      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          aria-label={`Select ${job.title} at ${job.company}`}
          checked={selected}
          onChange={() => onToggleSelect(job.id)}
          className="mt-0.5 w-5 h-5 sm:w-4 sm:h-4 accent-brand-primary cursor-pointer shrink-0"
        />

        <button
          type="button"
          onClick={() => onOpenDetail(job.id)}
          className="flex-1 min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
        >
          <div className="text-sm font-bold text-[#18152B] leading-snug line-clamp-2">
            {job.title}
          </div>
          <div className="text-xs font-medium text-slate-600 mt-0.5 truncate">{job.company}</div>
        </button>

        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag ${job.title} to reorder or move stage`}
          title="Drag to move (or press Space then Arrow keys)"
          className="p-2 sm:p-1 -mr-1 text-slate-300 hover:text-brand-primary cursor-grab active:cursor-grabbing touch-none shrink-0 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${PRIORITY_STYLES[job.priority]}`}
        >
          {PRIORITY_LABELS[job.priority]}
        </span>
        {job.location && (
          <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-600 max-w-[140px] truncate">
            <MapPin className="w-3 h-3 shrink-0" /> {job.location}
          </span>
        )}
        {job.work_mode !== "unspecified" && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
            {WORK_MODE_LABELS[job.work_mode]}
          </span>
        )}
      </div>

      {job.latest_snapshot && (
        <button
          type="button"
          onClick={() => onOpenSnapshot(job.latest_snapshot!)}
          className="mt-2.5 w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-brand-selected-bg hover:bg-[#EAE4FF] text-[#4330D4] text-[11px] font-semibold transition text-left"
          title="Open exact read-only resume snapshot sent for this job"
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {job.latest_snapshot.resume_name} (rev {job.latest_snapshot.resume_revision})
          </span>
        </button>
      )}

      <div className="mt-2.5 pt-2 border-t border-[#ECE7E4] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] text-slate-600 min-w-0">
          {job.date_applied ? (
            <span className="truncate">Applied {job.date_applied}</span>
          ) : job.date_posted ? (
            <span className="truncate">Posted {job.date_posted}</span>
          ) : (
            <span>Saved</span>
          )}
          {(() => {
            const safeUrl = toSafeHttpUrl(job.source_url);
            return safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open job posting for ${job.title}`}
                className="text-slate-600 hover:text-brand-primary"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : null;
          })()}
        </div>

        {/* Non-drag stage selector (essential for mobile & quick keyboard switching) */}
        <AppSelect
          ariaLabel={`Change stage for ${job.title}`}
          value={job.stage_id}
          onValueChange={(next) => onQuickStageChange(job.id, next)}
          className="h-10 sm:h-7 w-auto max-w-[146px] sm:max-w-[126px] rounded-lg border-[#ECE7E4] bg-[#FBF8F6] py-0 pl-2.5 pr-2.5 gap-1.5 text-xs sm:text-[11px] font-medium"
          itemClassName="text-xs"
          iconClassName="h-3.5 w-3.5"
          options={stages.map((s) => ({ value: s.id, label: s.name }))}
        />
      </div>
    </div>
  );
}

function StageColumn({
  stage,
  jobs,
  allStages,
  selectedIds,
  onToggleSelect,
  onAddInStage,
  onOpenDetail,
  onOpenSnapshot,
  onQuickStageChange,
}: {
  stage: JobStage;
  jobs: JobCard[];
  allStages: JobStage[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onAddInStage: (stageId: string) => void;
  onOpenDetail: (id: string) => void;
  onOpenSnapshot: (snap: JobResumeSnapshot) => void;
  onQuickStageChange: (jobId: string, nextStageId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `stage:${stage.id}`,
    data: { type: "stage", stageId: stage.id },
  });

  return (
    <section
      id={`stage-col-${stage.id}`}
      ref={setNodeRef}
      aria-label={`${stage.name} stage`}
      className={`snap-start w-[85vw] max-w-[320px] sm:w-[316px] shrink-0 flex flex-col rounded-2xl border transition ${
        isOver
          ? "bg-brand-selected-bg/70 border-brand-primary/50"
          : "bg-[#F4F1EE]/80 border-[#ECE7E4]"
      }`}
    >
      <div className="px-3.5 py-3 flex items-center justify-between gap-2 border-b border-[#ECE7E4]/80">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: stage.color }}
          />
          <h2 className="text-sm font-extrabold text-[#18152B] truncate">{stage.name}</h2>
          <span className="px-2 py-0.5 rounded-full bg-white border border-[#ECE7E4] text-[11px] font-bold text-slate-600 tabular-nums">
            {jobs.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddInStage(stage.id)}
          aria-label={`Add job to ${stage.name}`}
          title={`Add job to ${stage.name}`}
          className="touch-target p-2 sm:p-1 rounded-lg text-slate-600 hover:bg-white hover:text-brand-primary transition"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 space-y-2.5 flex-1 min-h-[140px]">
        <SortableContext items={jobs.map((j) => j.id)} strategy={verticalListSortingStrategy}>
          {jobs.length === 0 ? (
            <div className="h-24 rounded-xl border border-dashed border-slate-300/80 flex items-center justify-center text-xs text-slate-600">
              Drop a job here
            </div>
          ) : (
            jobs.map((job) => (
              <JobCardTile
                key={job.id}
                job={job}
                stages={allStages}
                selected={selectedIds.has(job.id)}
                onToggleSelect={onToggleSelect}
                onOpenDetail={onOpenDetail}
                onOpenSnapshot={onOpenSnapshot}
                onQuickStageChange={onQuickStageChange}
              />
            ))
          )}
        </SortableContext>
      </div>
    </section>
  );
}

export function JobTrackerBoard() {
  // Server functions
  const runFetchBoard = useServerFn(fetchJobBoard);
  const runCreateStage = useServerFn(createStage);
  const runUpdateStage = useServerFn(updateStage);
  const runReorderStages = useServerFn(reorderStages);
  const runDeleteStage = useServerFn(deleteStage);
  const runCreateJob = useServerFn(createJob);
  const runUpdateJob = useServerFn(updateJob);
  const runMoveJob = useServerFn(moveJob);
  const runBulkMutate = useServerFn(bulkMutateJobs);
  const runFetchDetail = useServerFn(fetchJobDetail);
  const runUpsertContact = useServerFn(upsertContact);
  const runDeleteContact = useServerFn(deleteContact);
  const runUpsertInterview = useServerFn(upsertInterviewRound);
  const runDeleteInterview = useServerFn(deleteInterviewRound);
  const runUpsertOffer = useServerFn(upsertJobOffer);
  const runAttachSnapshot = useServerFn(attachResumeSnapshot);
  const runUploadAttachment = useServerFn(uploadJobAttachment);
  const runGetSignedUrl = useServerFn(getAttachmentSignedUrl);
  const runDeleteAttachment = useServerFn(deleteJobAttachment);
  const runScrapeJobUrl = useServerFn(scrapeJobUrl);

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(() => getDevTestUser());
  const devBoardRef = useRef<DevJobBoardState | null>(null);
  const isDevUser = isDevTestUserId(user?.id);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [accountMode, setAccountMode] = useState<"login" | "signup">("login");

  // Board data
  const [stages, setStages] = useState<JobStage[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [resumes, setResumes] = useState<BoardResumeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // View & UI state (synced with URL so refresh and Browser Back work cleanly)
  const initialTrackerNav = useMemo(() => readJobTrackerNavStateFromUrl(), []);
  const [activeTab, setActiveTab] = useState<"board" | "resumes">(initialTrackerNav.tab);
  const [filters, setFilters] = useState<BoardFilters>(initialTrackerNav.filters);
  const prevTabRef = useRef<"board" | "resumes">(activeTab);
  const prevArchivedRef = useRef<boolean>(filters.showArchived);
  const fromPopStateRef = useRef(false);

  useEffect(() => {
    const viewChanged =
      prevTabRef.current !== activeTab || prevArchivedRef.current !== filters.showArchived;
    const shouldPush = viewChanged && !fromPopStateRef.current;
    fromPopStateRef.current = false;
    prevTabRef.current = activeTab;
    prevArchivedRef.current = filters.showArchived;
    writeJobTrackerNavState({ tab: activeTab, filters }, { push: shouldPush });
  }, [activeTab, filters]);

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === "undefined" || window.location.pathname !== "/jobs") return;
      const next = readJobTrackerNavStateFromUrl();
      fromPopStateRef.current = true;
      setActiveTab(next.tab);
      setFilters(next.filters);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addDefaultStageId, setAddDefaultStageId] = useState("");
  const [stageMgrOpen, setStageMgrOpen] = useState(false);
  const [detailJobId, setDetailJobId] = useState<string | null>(null);
  const [detailRefreshToken, setDetailRefreshToken] = useState(0);
  const [resumePickerJob, setResumePickerJob] = useState<JobCard | null>(null);
  const [viewingSnapshot, setViewingSnapshot] = useState<JobResumeSnapshot | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkMoveStageId, setBulkMoveStageId] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  // Subscribe to Supabase auth session + dev-only quick test login
  useEffect(() => {
    const applyUser = (raw: Parameters<typeof accountUserFromSupabase>[0] | null) => {
      if (raw) {
        signOutDevTestUser();
        setUser((prev) =>
          accountUserFromSupabase(raw, prev?.id === raw.id ? prev.name : undefined),
        );
      } else {
        setUser((prev) => {
          if (prev && isDevTestUserId(prev.id)) return prev;
          return getDevTestUser();
        });
      }
      setAuthReady(true);
    };

    const onDevAuthChange = () => {
      setUser((prev) => {
        if (prev && !isDevTestUserId(prev.id)) return prev;
        return getDevTestUser();
      });
      setAuthReady(true);
    };

    void supabase.auth.getUser().then(({ data }) => applyUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      applyUser(session?.user ?? null);
    });
    window.addEventListener(DEV_AUTH_EVENT, onDevAuthChange);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener(DEV_AUTH_EVENT, onDevAuthChange);
    };
  }, []);

  const applyDevBoardState = useCallback((next: DevJobBoardState) => {
    devBoardRef.current = next;
    setStages(next.stages);
    setJobs(next.jobs);
    const firstStage = next.stages[0];
    if (firstStage) {
      setAddDefaultStageId((prev) =>
        next.stages.some((s) => s.id === prev) ? prev : firstStage.id,
      );
      setBulkMoveStageId((prev) => (next.stages.some((s) => s.id === prev) ? prev : firstStage.id));
    }
  }, []);

  const loadBoard = useCallback(async () => {
    if (isDevUser) {
      setError(null);
      const devState = loadDevBoardState();
      applyDevBoardState(devState);
      setResumes(loadLocalResumesForDevBoard());
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = await runFetchBoard();
      setStages(payload.stages);
      setJobs(payload.jobs);
      setResumes(payload.resumes);
      const firstStage = payload.stages[0];
      if (firstStage) {
        setAddDefaultStageId((prev) =>
          payload.stages.some((s) => s.id === prev) ? prev : firstStage.id,
        );
        setBulkMoveStageId((prev) =>
          payload.stages.some((s) => s.id === prev) ? prev : firstStage.id,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your job board.");
    } finally {
      setLoading(false);
    }
  }, [applyDevBoardState, isDevUser, runFetchBoard]);

  const promptSignIn = useCallback(
    (message: string, mode: "login" | "signup" = "login") => {
      setAccountMode(mode);
      setAccountOpen(true);
      showToast(message);
    },
    [showToast],
  );

  const userId = user?.id ?? null;

  useEffect(() => {
    if (authReady && userId) {
      if (!isDevTestUserId(userId)) {
        setStages([]);
        setJobs([]);
        setAddDefaultStageId("");
        setBulkMoveStageId("");
      }
      void loadBoard();
    } else if (authReady && !userId) {
      setStages(GUEST_PREVIEW_STAGES);
      setJobs(GUEST_PREVIEW_JOBS);
      setResumes([]);
      setAddDefaultStageId(GUEST_PREVIEW_STAGES[0]?.id ?? "");
      setBulkMoveStageId(GUEST_PREVIEW_STAGES[0]?.id ?? "");
      setLoading(false);
    }
  }, [authReady, userId, loadBoard]);

  // Keep display name in sync with profiles table for signed-in Supabase users
  useEffect(() => {
    if (!user?.id || isDevTestUserId(user.id)) return;
    let active = true;
    void supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const profileName = data?.display_name?.trim();
        if (active && profileName) {
          setUser((prev) => (prev && prev.id === user.id ? { ...prev, name: profileName } : prev));
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleUpdateName = useCallback(
    async (nextName: string) => {
      const trimmed = nextName.trim();
      if (!trimmed) throw new Error("Please enter a name.");
      if (!user) throw new Error("You are not signed in.");
      if (isDevTestUserId(user.id)) {
        const updated = updateDevTestUserName(trimmed);
        setUser((prev) => (prev ? { ...prev, name: updated } : prev));
        showToast("Account name updated");
        return;
      }
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({ id: user.id, display_name: trimmed }, { onConflict: "id" });
      if (profileError) throw new Error(profileError.message);
      const { error: authError } = await supabase.auth.updateUser({
        data: { display_name: trimmed },
      });
      if (authError) throw new Error(authError.message);
      setUser((prev) => (prev ? { ...prev, name: trimmed } : prev));
      showToast("Account name updated");
    },
    [showToast, user],
  );

  const handleSignOut = async () => {
    if (isDevTestUserId(user?.id)) {
      signOutDevTestUser();
      setUser(null);
      setStages(GUEST_PREVIEW_STAGES);
      setJobs(GUEST_PREVIEW_JOBS);
      setResumes([]);
      showToast("Logged out");
      return;
    }
    await supabase.auth.signOut();
    setStages(GUEST_PREVIEW_STAGES);
    setJobs(GUEST_PREVIEW_JOBS);
    setResumes([]);
  };

  const handleAccountDeleted = useCallback(async () => {
    if (isDevTestUserId(user?.id)) {
      clearDevTestAccountData();
      devBoardRef.current = null;
      setUser(null);
      setStages(GUEST_PREVIEW_STAGES);
      setJobs(GUEST_PREVIEW_JOBS);
      setResumes([]);
      showToast("Dev test account and local board cleared.");
      return;
    }
    await supabase.auth.signOut().catch(() => {});
    setUser(null);
    setStages(GUEST_PREVIEW_STAGES);
    setJobs(GUEST_PREVIEW_JOBS);
    setResumes([]);
    showToast("Your account has been deleted.");
  }, [showToast, user?.id]);

  // Drag-and-drop sensors (pointer + keyboard accessibility)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => a.position - b.position),
    [stages],
  );

  const filteredJobs = useMemo(() => filterAndSortJobs(jobs, filters), [jobs, filters]);

  const uniqueCompanies = useMemo(() => {
    const set = new Set<string>();
    for (const j of jobs) {
      if (j.company.trim()) set.add(j.company.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const resumeFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of resumes) map.set(r.id, r.name);
    for (const j of jobs) {
      if (j.latest_snapshot && !map.has(j.latest_snapshot.resume_id)) {
        map.set(j.latest_snapshot.resume_id, j.latest_snapshot.resume_name);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [resumes, jobs]);

  const visibleStages = useMemo(
    () =>
      filters.stageId === "all"
        ? orderedStages
        : orderedStages.filter((s) => s.id === filters.stageId),
    [orderedStages, filters.stageId],
  );

  // Browser-agent tools for the board that is on screen.
  useWebMCP({
    name: "list_board_jobs",
    description:
      "List the jobs currently shown on the Job Tracker board, respecting the active filters, with their id, stage, company and priority.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () =>
      runWebMCPTool("list_board_jobs", () => {
        if (loading) return "The board is still loading; try again in a moment.";
        if (activeTab !== "board") return "The board is not shown; the Resumes tab is open.";
        if (filteredJobs.length === 0) return "No jobs shown.";
        const stageNames = new Map(stages.map((s) => [s.id, s.name]));
        return filteredJobs
          .map(
            (j) =>
              `${j.id}: ${j.title} at ${j.company} — ${stageNames.get(j.stage_id) ?? "No stage"} (${j.priority} priority)`,
          )
          .join("\n");
      }),
  });

  useWebMCP({
    name: "open_job_details",
    description:
      "Open the details panel for one job currently shown on the Job Tracker board, using an id from list_board_jobs.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "Job id from list_board_jobs." } },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { untrustedContentHint: true },
    execute: ({ id }: { id: string }) =>
      runWebMCPTool("open_job_details", () => {
        if (typeof id !== "string") throw new Error("id must be a string.");
        if (loading) throw new Error("The board is still loading; try again in a moment.");
        if (activeTab !== "board") throw new Error("The board is not shown.");
        const job = filteredJobs.find((j) => j.id === id);
        if (!job) throw new Error("That job is not in the current view.");
        setDetailJobId(job.id);
        return `Opened details for "${job.title}" at ${job.company}.`;
      }),
  });

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.stageId !== "all" ||
    filters.company !== "all" ||
    filters.resumeId !== "all" ||
    filters.priority !== "all" ||
    filters.dateFrom !== "" ||
    filters.dateTo !== "" ||
    filters.sortBy !== "position";

  const performMove = async (jobId: string, targetStageId: string, targetIndex: number) => {
    const previousJobs = jobs;
    const movingJob = jobs.find((j) => j.id === jobId);
    if (!movingJob) return;

    const targetStage = stages.find((s) => s.id === targetStageId);
    const { nextJobs } = moveJobInBoard(jobs, jobId, targetStageId, targetIndex);

    // Optimistic update (also lets guests try drag-and-drop in preview mode)
    setJobs(nextJobs);

    if (!user) {
      showToast("Preview mode — sign in to save your board");
      return;
    }

    if (isDevUser) {
      const current = devBoardRef.current ?? loadDevBoardState();
      const nextState = devMoveJob(current, jobId, targetStageId, targetIndex);
      applyDevBoardState(nextState);
      if (
        targetStage?.is_applied_stage &&
        movingJob.stage_id !== targetStageId &&
        !movingJob.latest_snapshot
      ) {
        const updated = nextState.jobs.find((j) => j.id === jobId) ?? movingJob;
        setResumePickerJob(updated);
      }
      return;
    }

    try {
      await runMoveJob({ data: { jobId, targetStageId, targetIndex } });
      if (movingJob.stage_id !== targetStageId) {
        trackEvent("job_stage_moved", { has_snapshot: Boolean(movingJob.latest_snapshot) });
      }
      // Prompt to attach a resume snapshot when entering an Applied stage without one
      if (
        targetStage?.is_applied_stage &&
        movingJob.stage_id !== targetStageId &&
        !movingJob.latest_snapshot
      ) {
        const updated = nextJobs.find((j) => j.id === jobId) ?? movingJob;
        setResumePickerJob(updated);
      }
    } catch (err) {
      // Rollback on failure
      setJobs(previousJobs);
      showToast(err instanceof Error ? err.message : "Could not move job — reverted.");
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    let targetStageId: string | null = null;
    let targetIndex = 0;

    if (overId.startsWith("stage:")) {
      targetStageId = overId.slice("stage:".length);
      targetIndex = jobs.filter((j) => !j.archived_at && j.stage_id === targetStageId).length;
    } else {
      const overJob = jobs.find((j) => j.id === overId);
      if (!overJob) return;
      targetStageId = overJob.stage_id;
      const colJobs = jobs
        .filter((j) => !j.archived_at && j.stage_id === targetStageId && j.id !== activeId)
        .sort((a, b) => a.position - b.position);
      const idx = colJobs.findIndex((j) => j.id === overId);
      targetIndex = idx >= 0 ? idx : colJobs.length;
    }

    if (targetStageId) {
      void performMove(activeId, targetStageId, targetIndex);
    }
  };

  const handleQuickStageChange = (jobId: string, nextStageId: string) => {
    const targetCount = jobs.filter((j) => !j.archived_at && j.stage_id === nextStageId).length;
    void performMove(jobId, nextStageId, targetCount);
  };

  const handleCreateJob = async (payload: NewJobPayload) => {
    if (isDevUser) {
      const current = devBoardRef.current ?? loadDevBoardState();
      const { nextState, created } = devCreateJob(current, payload);
      applyDevBoardState(nextState);
      showToast(`Added "${created.title}" at ${created.company}`);
      const stage = nextState.stages.find((s) => s.id === created.stage_id);
      if (stage?.is_applied_stage) {
        setResumePickerJob(created);
      }
      return;
    }
    const created = await runCreateJob({ data: payload });
    trackEvent("job_added", { method: payload.source_url?.trim() ? "url_scrape" : "manual" });
    setJobs((prev) => [...prev, created]);
    showToast(`Added "${created.title}" at ${created.company}`);
    const stage = stages.find((s) => s.id === created.stage_id);
    if (stage?.is_applied_stage) {
      setResumePickerJob(created);
    }
  };

  const handleAttachSnapshotConfirm = async (resume: BoardResumeSummary) => {
    if (!resumePickerJob) return;
    const snapPayload = createImmutableResumeSnapshotPayload({
      id: resume.id,
      name: resume.name,
      revision: resume.revision,
      ...resume.data,
    });
    if (isDevUser) {
      const current = devBoardRef.current ?? loadDevBoardState();
      const { nextState, snapshot } = devAttachSnapshot(current, {
        job_id: resumePickerJob.id,
        ...snapPayload,
      });
      applyDevBoardState(nextState);
      setDetailRefreshToken((n) => n + 1);
      showToast(`Froze snapshot of "${snapshot.resume_name}"`);
      return;
    }
    const savedSnap = await runAttachSnapshot({
      data: { job_id: resumePickerJob.id, ...snapPayload },
    });
    setJobs((prev) =>
      prev.map((j) => (j.id === resumePickerJob.id ? { ...j, latest_snapshot: savedSnap } : j)),
    );
    setDetailRefreshToken((n) => n + 1);
    showToast(`Froze snapshot of "${savedSnap.resume_name}"`);
  };

  const handleBulkAction = async (action: "move" | "archive" | "restore" | "delete") => {
    if (!user) {
      promptSignIn("Sign in to save changes to your job board.");
      return;
    }
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    try {
      if (isDevUser) {
        const current = devBoardRef.current ?? loadDevBoardState();
        const nextState = devBulkMutateJobs(
          current,
          ids,
          action,
          action === "move" ? bulkMoveStageId : undefined,
        );
        applyDevBoardState(nextState);
        setSelectedIds(new Set());
        setBulkDeleteConfirm(false);
      } else {
        await runBulkMutate({
          data: {
            jobIds: ids,
            action,
            targetStageId: action === "move" ? bulkMoveStageId : undefined,
          },
        });
        setSelectedIds(new Set());
        setBulkDeleteConfirm(false);
        await loadBoard();
      }
      showToast(
        action === "move"
          ? `Moved ${ids.length} job${ids.length === 1 ? "" : "s"}`
          : action === "archive"
            ? `Archived ${ids.length} job${ids.length === 1 ? "" : "s"}`
            : action === "restore"
              ? `Restored ${ids.length} job${ids.length === 1 ? "" : "s"}`
              : `Deleted ${ids.length} job${ids.length === 1 ? "" : "s"}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Bulk action failed.");
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeDragJob = activeDragId ? (jobs.find((j) => j.id === activeDragId) ?? null) : null;
  const archivedCount = jobs.filter((j) => Boolean(j.archived_at)).length;

  return (
    <div className="min-h-dvh bg-[#FBF8F6] text-[#18152B] flex flex-col lg:flex-row font-sans">
      <AppSidebar
        active="jobs"
        user={user ? { id: user.id, email: user.email, name: user.name } : null}
        onLogin={() => {
          setAccountMode("login");
          setAccountOpen(true);
        }}
        onOpenSettings={() => setAccountSettingsOpen(true)}
        onLogout={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* WORKSPACE TOOLBAR */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/95 backdrop-blur border-b border-[#ECE7E4] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab("board")}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === "board"
                  ? "bg-brand-selected-bg text-brand-primary"
                  : "text-slate-600 hover:text-[#18152B] hover:bg-slate-50/70"
              }`}
            >
              <Kanban className="w-4 h-4" />
              <span>Job Board</span>
            </button>
            <button
              type="button"
              aria-label="Resume Versions"
              onClick={() => setActiveTab("resumes")}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === "resumes"
                  ? "bg-brand-selected-bg text-brand-primary"
                  : "text-slate-600 hover:text-[#18152B] hover:bg-slate-50/70"
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Resume Versions</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Customize Stages"
              className="rounded-xl gap-1.5"
              onClick={() => {
                if (!user) {
                  promptSignIn("Sign in to customize stages and save your board.");
                  return;
                }
                setStageMgrOpen(true);
              }}
            >
              <Settings2 className="w-4 h-4" />
              <span className="hidden md:inline">Stages</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={Boolean(user && (loading || orderedStages.length === 0))}
              className="rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white gap-1.5"
              onClick={() => {
                if (!user) {
                  promptSignIn("Sign in to add jobs and save your board.");
                  return;
                }
                setAddDefaultStageId(orderedStages[0]?.id ?? "");
                setAddOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Job</span>
            </Button>
          </div>
        </header>

        <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} initialMode={accountMode} />
        <AccountSettingsDialog
          open={accountSettingsOpen}
          onOpenChange={setAccountSettingsOpen}
          user={user}
          onUpdateName={handleUpdateName}
          onLogout={handleSignOut}
          onAccountDeleted={handleAccountDeleted}
        />

        {/* MAIN CONTENT */}
        {!authReady ? (
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking account…
            </div>
          </main>
        ) : (
          <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
            {!user && (
              <div
                data-testid="job-tracker-signin-banner"
                className="bg-white rounded-2xl border border-brand-primary/25 bg-linear-to-r from-brand-selected-bg/80 to-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-brand-selected-bg text-brand-primary flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-[#18152B]">
                      Sign in to save your Job Board &amp; Resume Versions
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-600">
                      You&apos;re viewing a sample preview. Sign in free to track your own
                      applications, interview rounds, and frozen resume snapshots.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white px-4 text-xs"
                    onClick={() => {
                      setAccountMode("login");
                      setAccountOpen(true);
                    }}
                  >
                    Sign In
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-xl px-3.5 text-xs"
                    onClick={() => {
                      setAccountMode("signup");
                      setAccountOpen(true);
                    }}
                  >
                    Create Free Account
                  </Button>
                </div>
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => void loadBoard()}>
                  Retry
                </Button>
              </div>
            )}

            {activeTab === "resumes" ? (
              <ResumeOutcomesView
                jobs={jobs}
                stages={orderedStages}
                onFilterByResume={(resumeId) => {
                  setFilters((f) => ({ ...f, resumeId, showArchived: false }));
                  setActiveTab("board");
                }}
              />
            ) : (
              <>
                {/* FILTER & SORT TOOLBAR */}
                <div className="bg-white rounded-2xl border border-[#ECE7E4] p-3 sm:p-3.5 space-y-2.5 shadow-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                      <Input
                        aria-label="Search jobs"
                        placeholder="Search title, company, location, notes…"
                        value={filters.search}
                        onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                        className="pl-9 h-10 sm:h-9 rounded-xl bg-[#FBF8F6]"
                      />
                    </div>

                    <button
                      type="button"
                      aria-expanded={mobileFiltersOpen}
                      onClick={() => setMobileFiltersOpen((v) => !v)}
                      className={`md:hidden touch-target inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold transition ${
                        mobileFiltersOpen || hasActiveFilters
                          ? "bg-brand-selected-bg text-brand-primary border-brand-primary/40"
                          : "bg-white text-[#18152B] border-input"
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Filters</span>
                    </button>

                    <div
                      className={`${mobileFiltersOpen ? "flex" : "hidden"} md:flex flex-wrap items-center gap-2 w-full md:w-auto`}
                    >
                      <AppSelect
                        ariaLabel="Filter by stage"
                        value={filters.stageId}
                        onValueChange={(next) => setFilters((f) => ({ ...f, stageId: next }))}
                        className="h-9 w-auto py-0 pl-3 pr-3.5 text-xs font-medium"
                        itemClassName="text-xs"
                        iconClassName="h-3.5 w-3.5"
                        options={[
                          { value: "all", label: "All stages" },
                          ...orderedStages.map((s) => ({ value: s.id, label: s.name })),
                        ]}
                      />

                      <AppSelect
                        ariaLabel="Filter by company"
                        value={filters.company}
                        onValueChange={(next) => setFilters((f) => ({ ...f, company: next }))}
                        className="h-9 w-auto max-w-[170px] py-0 pl-3 pr-3.5 text-xs font-medium"
                        itemClassName="text-xs"
                        iconClassName="h-3.5 w-3.5"
                        options={[
                          { value: "all", label: "All companies" },
                          ...uniqueCompanies.map((co) => ({ value: co, label: co })),
                        ]}
                      />

                      <AppSelect
                        ariaLabel="Filter by resume version"
                        value={filters.resumeId}
                        onValueChange={(next) => setFilters((f) => ({ ...f, resumeId: next }))}
                        className="h-9 w-auto max-w-[190px] py-0 pl-3 pr-3.5 text-xs font-medium"
                        itemClassName="text-xs"
                        iconClassName="h-3.5 w-3.5"
                        options={[
                          { value: "all", label: "All resumes" },
                          ...resumeFilterOptions.map((r) => ({ value: r.id, label: r.name })),
                        ]}
                      />

                      <AppSelect
                        ariaLabel="Filter by priority"
                        value={filters.priority}
                        onValueChange={(next) =>
                          setFilters((f) => ({
                            ...f,
                            priority: next as BoardFilters["priority"],
                          }))
                        }
                        className="h-9 w-auto py-0 pl-3 pr-3.5 text-xs font-medium"
                        itemClassName="text-xs"
                        iconClassName="h-3.5 w-3.5"
                        options={[
                          { value: "all", label: "All priorities" },
                          ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] })),
                        ]}
                      />

                      <AppSelect
                        ariaLabel="Sort jobs"
                        value={filters.sortBy}
                        onValueChange={(next) =>
                          setFilters((f) => ({
                            ...f,
                            sortBy: next as BoardFilters["sortBy"],
                          }))
                        }
                        className="h-9 w-auto py-0 pl-3 pr-3.5 text-xs font-medium"
                        itemClassName="text-xs"
                        iconClassName="h-3.5 w-3.5"
                        options={[
                          { value: "position", label: "Sort: Manual order" },
                          { value: "updated_desc", label: "Sort: Recently updated" },
                          { value: "applied_desc", label: "Sort: Date applied" },
                          { value: "priority_desc", label: "Sort: Priority" },
                          { value: "company_asc", label: "Sort: Company A–Z" },
                        ]}
                      />
                    </div>
                  </div>

                  <div
                    className={`${mobileFiltersOpen ? "flex" : "hidden"} md:flex flex-wrap items-center justify-between gap-2 text-xs`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <span>From</span>
                        <DatePicker
                          compact
                          ariaLabel="Filter from date"
                          placeholder="Start date"
                          value={filters.dateFrom}
                          onChange={(next) => setFilters((f) => ({ ...f, dateFrom: next }))}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <span>To</span>
                        <DatePicker
                          compact
                          ariaLabel="Filter to date"
                          placeholder="End date"
                          value={filters.dateTo}
                          onChange={(next) => setFilters((f) => ({ ...f, dateTo: next }))}
                        />
                      </div>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={() =>
                            setFilters((f) => ({
                              ...DEFAULT_BOARD_FILTERS,
                              showArchived: f.showArchived,
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#18152B] font-semibold"
                        >
                          <X className="w-3 h-3" /> Clear filters
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds(new Set());
                        setFilters((f) => ({ ...f, showArchived: !f.showArchived }));
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                        filters.showArchived
                          ? "bg-[#18152B] text-white border-[#18152B]"
                          : "bg-white text-slate-600 border-[#ECE7E4] hover:bg-slate-50"
                      }`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      {filters.showArchived
                        ? `Viewing Archived (${archivedCount})`
                        : `Archived (${archivedCount})`}
                    </button>
                  </div>
                </div>

                {/* BULK ACTION BAR */}
                {selectedIds.size > 0 && (
                  <div className="bg-[#18152B] text-white rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <span>{selectedIds.size} selected</span>
                      <button
                        type="button"
                        onClick={() => setSelectedIds(new Set(filteredJobs.map((j) => j.id)))}
                        className="underline text-white/80 hover:text-white"
                      >
                        Select all ({filteredJobs.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIds(new Set())}
                        className="underline text-white/80 hover:text-white"
                      >
                        Clear
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!filters.showArchived && (
                        <div className="flex items-center gap-1.5">
                          <AppSelect
                            ariaLabel="Bulk move destination stage"
                            value={bulkMoveStageId}
                            onValueChange={setBulkMoveStageId}
                            className="h-8 w-auto min-w-[120px] rounded-lg bg-white/10 border-white/20 hover:border-white/40 py-0 pl-2.5 pr-3 text-xs text-white"
                            itemClassName="text-xs"
                            iconClassName="h-3.5 w-3.5 text-white/80"
                            options={orderedStages.map((s) => ({ value: s.id, label: s.name }))}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-8 text-xs"
                            onClick={() => void handleBulkAction("move")}
                          >
                            Move
                          </Button>
                        </div>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-8 text-xs gap-1"
                        onClick={() =>
                          void handleBulkAction(filters.showArchived ? "restore" : "archive")
                        }
                      >
                        {filters.showArchived ? (
                          <>
                            <ArchiveRestore className="w-3.5 h-3.5" /> Restore
                          </>
                        ) : (
                          <>
                            <Archive className="w-3.5 h-3.5" /> Archive
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="h-8 text-xs gap-1"
                        onClick={() => setBulkDeleteConfirm(true)}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </Button>
                    </div>
                  </div>
                )}

                {/* BOARD OR ARCHIVE LIST */}
                {loading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-64 rounded-2xl bg-white/70 border border-[#ECE7E4] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filters.showArchived ? (
                  filteredJobs.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#ECE7E4] p-12 text-center space-y-2">
                      <Archive className="w-8 h-8 text-slate-300 mx-auto" />
                      <h2 className="text-base font-bold text-[#18152B]">No archived jobs</h2>
                      <p className="text-xs text-slate-600">
                        Archive jobs instead of deleting them to keep your history intact.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {filteredJobs.map((job) => (
                        <div
                          key={job.id}
                          className="bg-white rounded-2xl border border-[#ECE7E4] p-4 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(job.id)}
                              onChange={() => toggleSelect(job.id)}
                              className="mt-1 accent-brand-primary"
                            />
                            <button
                              type="button"
                              onClick={() => setDetailJobId(job.id)}
                              className="text-left min-w-0"
                            >
                              <div className="text-sm font-bold text-[#18152B] truncate">
                                {job.title}
                              </div>
                              <div className="text-xs text-slate-600 truncate">{job.company}</div>
                              <div className="text-[11px] text-slate-600 mt-1">
                                Archived{" "}
                                {job.archived_at
                                  ? new Date(job.archived_at).toLocaleDateString()
                                  : ""}
                              </div>
                            </button>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1 shrink-0"
                            onClick={async () => {
                              if (isDevUser) {
                                const current = devBoardRef.current ?? loadDevBoardState();
                                applyDevBoardState(devBulkMutateJobs(current, [job.id], "restore"));
                                showToast(`Restored "${job.title}"`);
                                return;
                              }
                              await runBulkMutate({
                                data: { jobIds: [job.id], action: "restore" },
                              });
                              await loadBoard();
                              showToast(`Restored "${job.title}"`);
                            }}
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" /> Restore
                          </Button>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <>
                    {visibleStages.length > 1 && (
                      <div className="md:hidden -mx-1 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {visibleStages.map((stage) => {
                          const count = filteredJobs.filter((j) => j.stage_id === stage.id).length;
                          return (
                            <button
                              key={stage.id}
                              type="button"
                              onClick={() => {
                                document.getElementById(`stage-col-${stage.id}`)?.scrollIntoView({
                                  behavior: "smooth",
                                  inline: "start",
                                  block: "nearest",
                                });
                              }}
                              className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white border border-[#ECE7E4] text-xs font-semibold text-[#18152B] active:bg-brand-selected-bg"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: stage.color }}
                              />
                              <span>{stage.name}</span>
                              <span className="text-[11px] text-slate-600 tabular-nums">
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCorners}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                    >
                      <div className="flex items-start gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory sm:snap-none pb-6">
                        {visibleStages.map((stage) => {
                          const stageJobs = filteredJobs.filter((j) => j.stage_id === stage.id);
                          return (
                            <StageColumn
                              key={stage.id}
                              stage={stage}
                              jobs={stageJobs}
                              allStages={orderedStages}
                              selectedIds={selectedIds}
                              onToggleSelect={toggleSelect}
                              onAddInStage={(sid) => {
                                if (!user) {
                                  promptSignIn("Sign in to add jobs and save your board.");
                                  return;
                                }
                                setAddDefaultStageId(sid);
                                setAddOpen(true);
                              }}
                              onOpenDetail={(id) => {
                                if (!user) {
                                  promptSignIn(
                                    "Sign in to open full job details, interviews, and notes.",
                                  );
                                  return;
                                }
                                setDetailJobId(id);
                              }}
                              onOpenSnapshot={(snap) => {
                                if (!user) {
                                  promptSignIn(
                                    "Sign in to view and manage frozen resume snapshots.",
                                  );
                                  return;
                                }
                                setViewingSnapshot(snap);
                              }}
                              onQuickStageChange={handleQuickStageChange}
                            />
                          );
                        })}
                      </div>

                      <DragOverlay>
                        {activeDragJob ? (
                          <div className="w-[300px] rounded-2xl border-2 border-brand-primary bg-white p-3.5 shadow-xl rotate-1">
                            <div className="text-sm font-bold text-[#18152B]">
                              {activeDragJob.title}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              {activeDragJob.company}
                            </div>
                          </div>
                        ) : null}
                      </DragOverlay>
                    </DndContext>
                  </>
                )}
              </>
            )}
          </main>
        )}

        {/* DIALOGS & DRAWERS */}
        <AddJobDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          stages={orderedStages}
          defaultStageId={addDefaultStageId || orderedStages[0]?.id || ""}
          existingJobs={jobs}
          onCreate={handleCreateJob}
          onScrapeUrl={async (url) => {
            if (isDevUser) {
              return {
                source_url: url,
                source_name: "",
                title: "",
                company: "",
                location: "",
                work_mode: "unspecified",
                job_type: "full_time",
                description: "",
                date_posted: null,
                fallbackToManual: true,
                notice:
                  "URL auto-fill requires a real Supabase login. Enter details manually in Dev Test Mode.",
              };
            }
            return runScrapeJobUrl({ data: { url } });
          }}
        />

        <StageManagerDialog
          open={stageMgrOpen}
          onOpenChange={setStageMgrOpen}
          stages={orderedStages}
          jobs={jobs}
          onCreateStage={async (input) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              const { nextState, created } = devCreateStage(current, input);
              applyDevBoardState(nextState);
              showToast(`Added stage "${created.name}"`);
              return;
            }
            const created = await runCreateStage({ data: input });
            setStages((prev) => [...prev, created]);
            showToast(`Added stage "${created.name}"`);
          }}
          onUpdateStage={async (input) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              const { nextState } = devUpdateStage(current, input);
              applyDevBoardState(nextState);
              return;
            }
            const updated = await runUpdateStage({ data: input });
            setStages((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          }}
          onReorderStages={async (orderedIds) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devReorderStages(current, orderedIds));
              return;
            }
            setStages((prev) => prev.map((s) => ({ ...s, position: orderedIds.indexOf(s.id) })));
            await runReorderStages({ data: { orderedIds } });
          }}
          onDeleteStage={async (stageId, targetStageId) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devDeleteStage(current, stageId, targetStageId));
              showToast("Stage deleted");
              return;
            }
            await runDeleteStage({ data: { stageId, targetStageId } });
            await loadBoard();
            showToast("Stage deleted");
          }}
        />

        <JobDetailSheet
          open={Boolean(detailJobId)}
          onOpenChange={(next) => !next && setDetailJobId(null)}
          jobId={detailJobId}
          stages={orderedStages}
          resumes={resumes}
          refreshToken={detailRefreshToken}
          loadDetail={async (jobId) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              return devGetJobDetail(current, jobId);
            }
            return runFetchDetail({ data: { jobId } });
          }}
          onUpdateJob={async (patch) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              const { nextState, updated } = devUpdateJob(current, patch as never);
              applyDevBoardState(nextState);
              showToast("Job saved");
              return updated;
            }
            const updated = await runUpdateJob({ data: patch as never });
            setJobs((prev) =>
              prev.map((j) =>
                j.id === updated.id
                  ? { ...updated, latest_snapshot: j.latest_snapshot ?? null }
                  : j,
              ),
            );
            showToast("Job saved");
            return updated;
          }}
          onArchiveToggle={async (job) => {
            const action = job.archived_at ? "restore" : "archive";
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devBulkMutateJobs(current, [job.id], action));
              showToast(action === "archive" ? "Job archived" : "Job restored");
              return;
            }
            await runBulkMutate({ data: { jobIds: [job.id], action } });
            await loadBoard();
            showToast(action === "archive" ? "Job archived" : "Job restored");
          }}
          onPermanentDelete={async (job) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devBulkMutateJobs(current, [job.id], "delete"));
              showToast("Job permanently deleted");
              return;
            }
            await runBulkMutate({ data: { jobIds: [job.id], action: "delete" } });
            await loadBoard();
            showToast("Job permanently deleted");
          }}
          onUpsertContact={async (payload) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devUpsertContact(current, payload as never));
              showToast("Contact saved");
              return;
            }
            await runUpsertContact({ data: payload as never });
            showToast("Contact saved");
          }}
          onDeleteContact={async (id, jobId) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devDeleteContact(current, id, jobId));
              showToast("Contact removed");
              return;
            }
            await runDeleteContact({ data: { id, jobId } });
            showToast("Contact removed");
          }}
          onUpsertInterview={async (payload) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devUpsertInterview(current, payload as never));
              showToast("Interview round saved");
              return;
            }
            await runUpsertInterview({ data: payload as never });
            showToast("Interview round saved");
          }}
          onDeleteInterview={async (id, jobId) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devDeleteInterview(current, id, jobId));
              showToast("Interview round removed");
              return;
            }
            await runDeleteInterview({ data: { id, jobId } });
            showToast("Interview round removed");
          }}
          onUpsertOffer={async (payload) => {
            if (isDevUser) {
              const current = devBoardRef.current ?? loadDevBoardState();
              applyDevBoardState(devUpsertOffer(current, payload as never));
              showToast("Salary & offer saved");
              return;
            }
            await runUpsertOffer({ data: payload as never });
            showToast("Salary & offer saved");
          }}
          onAttachSnapshot={(job) => setResumePickerJob(job)}
          onOpenSnapshot={(snap) => setViewingSnapshot(snap)}
          onUploadAttachment={async (payload) => {
            if (isDevUser) {
              showToast("File uploads require a real Supabase account.");
              return;
            }
            await runUploadAttachment({ data: payload });
            showToast("File uploaded");
          }}
          onGetSignedUrl={(attachmentId, download = true) =>
            runGetSignedUrl({ data: { attachmentId, download } })
          }
          onDeleteAttachment={async (attachmentId, jobId) => {
            if (isDevUser) return;
            await runDeleteAttachment({ data: { attachmentId, jobId } });
            showToast("Attachment deleted");
          }}
        />

        <ResumePickerDialog
          open={Boolean(resumePickerJob)}
          onOpenChange={(next) => !next && setResumePickerJob(null)}
          job={resumePickerJob}
          resumes={resumes}
          onConfirm={handleAttachSnapshotConfirm}
        />

        <ResumeSnapshotModal
          snapshot={viewingSnapshot}
          open={Boolean(viewingSnapshot)}
          onOpenChange={(next) => !next && setViewingSnapshot(null)}
        />

        <Dialog open={bulkDeleteConfirm} onOpenChange={setBulkDeleteConfirm}>
          <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm">
            <DialogHeader>
              <DialogTitle>Permanently delete {selectedIds.size} jobs?</DialogTitle>
              <DialogDescription>
                This permanently deletes the selected jobs and all associated contacts, interview
                rounds, offer notes, resume snapshots, and attachments.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBulkDeleteConfirm(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void handleBulkAction("delete")}
              >
                Delete Permanently
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-4 left-4 sm:left-auto sm:right-5 pb-safe z-[60] sm:max-w-sm bg-[#18152B] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg"
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
