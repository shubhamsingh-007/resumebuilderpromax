import { DEV_TEST_USER } from "@/lib/dev-test-auth";
import { extractDomainName, moveJobInBoard, planStageDeletion } from "./domain";
import { GUEST_PREVIEW_JOBS, GUEST_PREVIEW_STAGES } from "./guest-preview";
import type { BoardResumeSummary } from "./jobs.functions";
import type {
  JobActivityEvent,
  JobCard,
  JobContact,
  JobDetailBundle,
  JobInterviewRound,
  JobOffer,
  JobResumeSnapshot,
  JobStage,
  JsonObject,
} from "./types";
import type { NewJobPayload } from "@/components/job-tracker/AddJobDialog";

const DEV_BOARD_STORAGE_KEY = "resumeflow_dev_job_board_v1";
const RESUME_STUDIO_STORAGE_KEY = "resumeflow_studio_v1";

export interface DevJobBoardState {
  stages: JobStage[];
  jobs: JobCard[];
  snapshotsByJob: Record<string, JobResumeSnapshot[]>;
  contactsByJob: Record<string, JobContact[]>;
  interviewsByJob: Record<string, JobInterviewRound[]>;
  offersByJob: Record<string, JobOffer | null>;
  activitiesByJob: Record<string, JobActivityEvent[]>;
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialDevBoardState(): DevJobBoardState {
  const userId = DEV_TEST_USER.id;
  const stages = GUEST_PREVIEW_STAGES.map((s) => ({ ...s, user_id: userId }));
  const jobs = GUEST_PREVIEW_JOBS.map((j) => ({
    ...j,
    user_id: userId,
    latest_snapshot: j.latest_snapshot ? { ...j.latest_snapshot, user_id: userId } : null,
  }));

  const snapshotsByJob: Record<string, JobResumeSnapshot[]> = {};
  const activitiesByJob: Record<string, JobActivityEvent[]> = {};
  for (const job of jobs) {
    snapshotsByJob[job.id] = job.latest_snapshot ? [job.latest_snapshot] : [];
    activitiesByJob[job.id] = [
      {
        id: makeId("act"),
        user_id: userId,
        job_id: job.id,
        event_type: "created",
        summary: "Seeded in Dev Test Mode",
        metadata: {},
        created_at: job.created_at,
      },
    ];
  }

  return {
    stages,
    jobs,
    snapshotsByJob,
    contactsByJob: {},
    interviewsByJob: {},
    offersByJob: {},
    activitiesByJob,
  };
}

export function loadDevBoardState(): DevJobBoardState {
  try {
    if (typeof window !== "undefined") {
      const raw = window.sessionStorage?.getItem(DEV_BOARD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DevJobBoardState>;
        if (Array.isArray(parsed.stages) && Array.isArray(parsed.jobs)) {
          return {
            stages: parsed.stages,
            jobs: parsed.jobs,
            snapshotsByJob: parsed.snapshotsByJob ?? {},
            contactsByJob: parsed.contactsByJob ?? {},
            interviewsByJob: parsed.interviewsByJob ?? {},
            offersByJob: parsed.offersByJob ?? {},
            activitiesByJob: parsed.activitiesByJob ?? {},
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  const initial = createInitialDevBoardState();
  saveDevBoardState(initial);
  return initial;
}

export function saveDevBoardState(state: DevJobBoardState): void {
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage?.setItem(DEV_BOARD_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadLocalResumesForDevBoard(): BoardResumeSummary[] {
  try {
    if (typeof window === "undefined") return [];
    const raw = window.localStorage?.getItem(RESUME_STUDIO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" &&
          parsed !== null &&
          Array.isArray((parsed as { resumes?: unknown }).resumes)
        ? (parsed as { resumes: unknown[] }).resumes
        : [];
    const now = new Date().toISOString();
    return list
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item, idx) => ({
        id: typeof item["id"] === "string" ? item["id"] : `local-resume-${idx}`,
        name:
          typeof item["name"] === "string" && item["name"].trim()
            ? item["name"]
            : `Local Resume ${idx + 1}`,
        revision: typeof item["revision"] === "number" ? item["revision"] : 1,
        updated_at: typeof item["updatedAt"] === "string" ? item["updatedAt"] : now,
        data: item as JsonObject,
      }));
  } catch {
    return [];
  }
}

function appendActivity(
  state: DevJobBoardState,
  jobId: string,
  eventType: string,
  summary: string,
): DevJobBoardState {
  const event: JobActivityEvent = {
    id: makeId("act"),
    user_id: DEV_TEST_USER.id,
    job_id: jobId,
    event_type: eventType,
    summary,
    metadata: {},
    created_at: new Date().toISOString(),
  };
  return {
    ...state,
    activitiesByJob: {
      ...state.activitiesByJob,
      [jobId]: [event, ...(state.activitiesByJob[jobId] ?? [])],
    },
  };
}

export function devCreateJob(
  state: DevJobBoardState,
  payload: NewJobPayload,
): { nextState: DevJobBoardState; created: JobCard } {
  const now = new Date().toISOString();
  const stage = state.stages.find((s) => s.id === payload.stage_id);
  const existingInStage = state.jobs.filter(
    (j) => !j.archived_at && j.stage_id === payload.stage_id,
  );
  const nextPos = existingInStage.reduce((max, j) => Math.max(max, j.position), -1) + 1;

  const created: JobCard = {
    id: makeId("job"),
    user_id: DEV_TEST_USER.id,
    stage_id: payload.stage_id,
    position: nextPos,
    title: payload.title,
    company: payload.company,
    location: payload.location ?? "",
    work_mode: payload.work_mode ?? "unspecified",
    job_type: payload.job_type ?? "full_time",
    source_url: payload.source_url ?? "",
    source_name:
      payload.source_name || (payload.source_url ? extractDomainName(payload.source_url) : ""),
    date_posted: payload.date_posted ?? null,
    date_applied: stage?.is_applied_stage ? now.slice(0, 10) : null,
    priority: payload.priority ?? "medium",
    description: payload.description ?? "",
    notes: payload.notes ?? "",
    archived_at: null,
    next_follow_up_at: null,
    created_at: now,
    updated_at: now,
    latest_snapshot: null,
  };

  let nextState: DevJobBoardState = {
    ...state,
    jobs: [...state.jobs, created],
  };
  nextState = appendActivity(
    nextState,
    created.id,
    "created",
    `Added to ${stage?.name ?? "board"}`,
  );
  saveDevBoardState(nextState);
  return { nextState, created };
}

export function devMoveJob(
  state: DevJobBoardState,
  jobId: string,
  targetStageId: string,
  targetIndex: number,
): DevJobBoardState {
  const targetStage = state.stages.find((s) => s.id === targetStageId);
  const { nextJobs, movedFromStageId } = moveJobInBoard(
    state.jobs,
    jobId,
    targetStageId,
    targetIndex,
  );
  const now = new Date().toISOString();
  const stampedJobs = nextJobs.map((j) => {
    if (j.id !== jobId) return j;
    const dateApplied =
      targetStage?.is_applied_stage && !j.date_applied ? now.slice(0, 10) : j.date_applied;
    return { ...j, date_applied: dateApplied, updated_at: now };
  });

  let nextState: DevJobBoardState = { ...state, jobs: stampedJobs };
  if (movedFromStageId && movedFromStageId !== targetStageId && targetStage) {
    nextState = appendActivity(nextState, jobId, "stage_changed", `Moved to ${targetStage.name}`);
  }
  saveDevBoardState(nextState);
  return nextState;
}

export function devBulkMutateJobs(
  state: DevJobBoardState,
  jobIds: string[],
  action: "move" | "archive" | "restore" | "delete",
  targetStageId?: string,
): DevJobBoardState {
  const idSet = new Set(jobIds);
  const now = new Date().toISOString();
  let nextJobs = state.jobs;

  if (action === "archive") {
    nextJobs = state.jobs.map((j) =>
      idSet.has(j.id) ? { ...j, archived_at: now, updated_at: now } : j,
    );
  } else if (action === "restore") {
    nextJobs = state.jobs.map((j) =>
      idSet.has(j.id) ? { ...j, archived_at: null, updated_at: now } : j,
    );
  } else if (action === "delete") {
    nextJobs = state.jobs.filter((j) => !idSet.has(j.id));
  } else if (action === "move" && targetStageId) {
    const basePos =
      state.jobs
        .filter((j) => j.stage_id === targetStageId && !idSet.has(j.id))
        .reduce((max, j) => Math.max(max, j.position), -1) + 1;
    let offset = 0;
    nextJobs = state.jobs.map((j) => {
      if (!idSet.has(j.id)) return j;
      const updated = {
        ...j,
        stage_id: targetStageId,
        position: basePos + offset,
        updated_at: now,
      };
      offset += 1;
      return updated;
    });
  }

  const nextState: DevJobBoardState = { ...state, jobs: nextJobs };
  saveDevBoardState(nextState);
  return nextState;
}

export function devCreateStage(
  state: DevJobBoardState,
  input: { name: string; color: string; is_applied_stage?: boolean },
): { nextState: DevJobBoardState; created: JobStage } {
  const now = new Date().toISOString();
  const nextPos = state.stages.reduce((max, s) => Math.max(max, s.position), -1) + 1;
  const created: JobStage = {
    id: makeId("stage"),
    user_id: DEV_TEST_USER.id,
    name: input.name,
    color: input.color,
    position: nextPos,
    is_applied_stage: input.is_applied_stage ?? false,
    created_at: now,
    updated_at: now,
  };
  const nextState: DevJobBoardState = { ...state, stages: [...state.stages, created] };
  saveDevBoardState(nextState);
  return { nextState, created };
}

export function devUpdateStage(
  state: DevJobBoardState,
  input: { id: string; name?: string; color?: string; is_applied_stage?: boolean },
): { nextState: DevJobBoardState; updated: JobStage } {
  const now = new Date().toISOString();
  let updated: JobStage | null = null;
  const nextStages = state.stages.map((s) => {
    if (s.id !== input.id) return s;
    updated = {
      ...s,
      name: input.name ?? s.name,
      color: input.color ?? s.color,
      is_applied_stage: input.is_applied_stage ?? s.is_applied_stage,
      updated_at: now,
    };
    return updated;
  });
  if (!updated) throw new Error("Stage not found.");
  const nextState: DevJobBoardState = { ...state, stages: nextStages };
  saveDevBoardState(nextState);
  return { nextState, updated };
}

export function devReorderStages(state: DevJobBoardState, orderedIds: string[]): DevJobBoardState {
  const now = new Date().toISOString();
  const nextStages = state.stages.map((s) => ({
    ...s,
    position: orderedIds.indexOf(s.id),
    updated_at: now,
  }));
  const nextState: DevJobBoardState = { ...state, stages: nextStages };
  saveDevBoardState(nextState);
  return nextState;
}

export function devDeleteStage(
  state: DevJobBoardState,
  stageId: string,
  targetStageId?: string,
): DevJobBoardState {
  const plan = planStageDeletion(state.stages, state.jobs, stageId, targetStageId);
  if (!plan.ok) throw new Error(plan.error ?? "Cannot delete stage.");
  const migratedMap = new Map(plan.migratedUpdates.map((u) => [u.id, u]));
  const now = new Date().toISOString();
  const nextJobs = state.jobs.map((j) => {
    const u = migratedMap.get(j.id);
    return u ? { ...j, stage_id: u.stage_id, position: u.position, updated_at: now } : j;
  });
  const posByStageId = new Map(plan.remainingStages.map((s) => [s.id, s.position]));
  const nextStages = state.stages
    .filter((s) => s.id !== stageId)
    .map((s) => ({
      ...s,
      position: posByStageId.get(s.id) ?? s.position,
      updated_at: now,
    }));
  const nextState: DevJobBoardState = {
    ...state,
    stages: nextStages,
    jobs: nextJobs,
  };
  saveDevBoardState(nextState);
  return nextState;
}

export function devGetJobDetail(state: DevJobBoardState, jobId: string): JobDetailBundle {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) throw new Error("Job not found.");
  const snapshots =
    state.snapshotsByJob[jobId] ?? (job.latest_snapshot ? [job.latest_snapshot] : []);
  return {
    job: { ...job, latest_snapshot: snapshots[0] ?? null },
    snapshots,
    contacts: state.contactsByJob[jobId] ?? [],
    interviews: state.interviewsByJob[jobId] ?? [],
    offer: state.offersByJob[jobId] ?? null,
    attachments: [],
    activities: state.activitiesByJob[jobId] ?? [],
    userStorageUsedBytes: 0,
  };
}

export function devUpdateJob(
  state: DevJobBoardState,
  patch: Partial<JobCard> & { id: string },
): { nextState: DevJobBoardState; updated: JobCard } {
  const now = new Date().toISOString();
  let updated: JobCard | null = null;
  const nextJobs = state.jobs.map((j) => {
    if (j.id !== patch.id) return j;
    updated = { ...j, ...patch, updated_at: now };
    return updated;
  });
  if (!updated) throw new Error("Job not found.");
  let nextState: DevJobBoardState = { ...state, jobs: nextJobs };
  nextState = appendActivity(nextState, patch.id, "updated", "Updated job details");
  saveDevBoardState(nextState);
  return { nextState, updated };
}

export function devAttachSnapshot(
  state: DevJobBoardState,
  input: {
    job_id: string;
    resume_id: string;
    resume_name: string;
    resume_revision: number;
    snapshot_data: Record<string, unknown>;
  },
): { nextState: DevJobBoardState; snapshot: JobResumeSnapshot } {
  const now = new Date().toISOString();
  const snapshot: JobResumeSnapshot = {
    id: makeId("snap"),
    user_id: DEV_TEST_USER.id,
    job_id: input.job_id,
    resume_id: input.resume_id,
    resume_name: input.resume_name,
    resume_revision: input.resume_revision,
    snapshot_data: JSON.parse(JSON.stringify(input.snapshot_data)) as JsonObject,
    captured_at: now,
  };
  const existing = state.snapshotsByJob[input.job_id] ?? [];
  let nextState: DevJobBoardState = {
    ...state,
    jobs: state.jobs.map((j) =>
      j.id === input.job_id ? { ...j, latest_snapshot: snapshot, updated_at: now } : j,
    ),
    snapshotsByJob: {
      ...state.snapshotsByJob,
      [input.job_id]: [snapshot, ...existing],
    },
  };
  nextState = appendActivity(
    nextState,
    input.job_id,
    "resume_sent",
    `Attached resume snapshot: ${snapshot.resume_name} (rev ${snapshot.resume_revision})`,
  );
  saveDevBoardState(nextState);
  return { nextState, snapshot };
}

export function devUpsertContact(
  state: DevJobBoardState,
  payload: Partial<JobContact> & { job_id: string; name: string },
): DevJobBoardState {
  const now = new Date().toISOString();
  const list = state.contactsByJob[payload.job_id] ?? [];
  const nextList = payload.id
    ? list.map((c) => (c.id === payload.id ? { ...c, ...payload, updated_at: now } : c))
    : [
        ...list,
        {
          id: makeId("contact"),
          user_id: DEV_TEST_USER.id,
          job_id: payload.job_id,
          name: payload.name,
          role: payload.role ?? "",
          email: payload.email ?? "",
          phone: payload.phone ?? "",
          linkedin_url: payload.linkedin_url ?? "",
          notes: payload.notes ?? "",
          last_contacted_at: payload.last_contacted_at ?? null,
          created_at: now,
          updated_at: now,
        },
      ];
  const nextState = appendActivity(
    { ...state, contactsByJob: { ...state.contactsByJob, [payload.job_id]: nextList } },
    payload.job_id,
    payload.id ? "contact_updated" : "contact_added",
    payload.id ? "Updated a contact" : "Added a contact",
  );
  saveDevBoardState(nextState);
  return nextState;
}

export function devDeleteContact(
  state: DevJobBoardState,
  id: string,
  jobId: string,
): DevJobBoardState {
  const nextList = (state.contactsByJob[jobId] ?? []).filter((c) => c.id !== id);
  const nextState = appendActivity(
    { ...state, contactsByJob: { ...state.contactsByJob, [jobId]: nextList } },
    jobId,
    "contact_removed",
    "Removed a contact",
  );
  saveDevBoardState(nextState);
  return nextState;
}

export function devUpsertInterview(
  state: DevJobBoardState,
  payload: Partial<JobInterviewRound> & { job_id: string; round_type: string },
): DevJobBoardState {
  const now = new Date().toISOString();
  const list = state.interviewsByJob[payload.job_id] ?? [];
  const nextList = payload.id
    ? list.map((r) => (r.id === payload.id ? { ...r, ...payload, updated_at: now } : r))
    : [
        ...list,
        {
          id: makeId("interview"),
          user_id: DEV_TEST_USER.id,
          job_id: payload.job_id,
          round_type: payload.round_type,
          scheduled_at: payload.scheduled_at ?? null,
          interviewer: payload.interviewer ?? "",
          format_or_link: payload.format_or_link ?? "",
          prep_notes: payload.prep_notes ?? "",
          questions_asked: payload.questions_asked ?? "",
          outcome: payload.outcome ?? "pending",
          follow_up_notes: payload.follow_up_notes ?? "",
          position: list.length,
          created_at: now,
          updated_at: now,
        },
      ];
  const nextState = appendActivity(
    { ...state, interviewsByJob: { ...state.interviewsByJob, [payload.job_id]: nextList } },
    payload.job_id,
    payload.id ? "interview_updated" : "interview_added",
    `${payload.id ? "Updated" : "Added"} interview round: ${payload.round_type}`,
  );
  saveDevBoardState(nextState);
  return nextState;
}

export function devDeleteInterview(
  state: DevJobBoardState,
  id: string,
  jobId: string,
): DevJobBoardState {
  const nextList = (state.interviewsByJob[jobId] ?? []).filter((r) => r.id !== id);
  const nextState = appendActivity(
    { ...state, interviewsByJob: { ...state.interviewsByJob, [jobId]: nextList } },
    jobId,
    "interview_removed",
    "Removed an interview round",
  );
  saveDevBoardState(nextState);
  return nextState;
}

export function devUpsertOffer(
  state: DevJobBoardState,
  payload: Partial<JobOffer> & { job_id: string },
): DevJobBoardState {
  const now = new Date().toISOString();
  const existing = state.offersByJob[payload.job_id];
  const offer: JobOffer = {
    id: existing?.id ?? makeId("offer"),
    user_id: DEV_TEST_USER.id,
    job_id: payload.job_id,
    posted_salary_min: payload.posted_salary_min ?? null,
    posted_salary_max: payload.posted_salary_max ?? null,
    expected_salary: payload.expected_salary ?? null,
    offered_base: payload.offered_base ?? null,
    offered_bonus: payload.offered_bonus ?? null,
    offered_equity: payload.offered_equity ?? "",
    offered_benefits: payload.offered_benefits ?? "",
    currency: payload.currency ?? "USD",
    response_deadline: payload.response_deadline ?? null,
    negotiation_notes: payload.negotiation_notes ?? "",
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  const nextState = appendActivity(
    { ...state, offersByJob: { ...state.offersByJob, [payload.job_id]: offer } },
    payload.job_id,
    "offer_updated",
    "Updated salary & offer details",
  );
  saveDevBoardState(nextState);
  return nextState;
}
