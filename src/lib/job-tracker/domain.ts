import {
  ATTACHMENT_ALLOWED_MIME_TYPES,
  ATTACHMENT_MAX_FILE_BYTES,
  ATTACHMENT_MAX_USER_BYTES,
  type BoardFilters,
  type JobCard,
  type JobPriority,
  type JobResumeSnapshot,
  type JobStage,
} from "./types";

export interface StarterStageDef {
  name: string;
  color: string;
  position: number;
  is_applied_stage: boolean;
}

export const STARTER_STAGES: readonly StarterStageDef[] = [
  { name: "Saved", color: "#64748B", position: 0, is_applied_stage: false },
  { name: "Applied", color: "#2563EB", position: 1, is_applied_stage: true },
  { name: "Interview", color: "#5B45FF", position: 2, is_applied_stage: false },
  { name: "Offer", color: "#059669", position: 3, is_applied_stage: false },
  { name: "Rejected", color: "#E11D48", position: 4, is_applied_stage: false },
] as const;

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "gh_src",
  "lever-source",
  "fbclid",
  "gclid",
]);

/** Normalizes a job URL for duplicate detection (strips tracking query params, www, trailing slash). */
export function normalizeJobUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "").toLowerCase();
    const keptParams: [string, string][] = [];
    url.searchParams.forEach((v, k) => {
      if (!TRACKING_PARAMS.has(k.toLowerCase())) keptParams.push([k.toLowerCase(), v]);
    });
    keptParams.sort(([a], [b]) => a.localeCompare(b));
    const query = keptParams.length > 0 ? `?${new URLSearchParams(keptParams).toString()}` : "";
    return `${host}${path}${query}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, "");
  }
}

export function normalizeTextKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface DuplicateMatch {
  job: JobCard;
  reason: "url" | "company_and_title";
}

/**
 * Checks whether a candidate job duplicates any existing job for the user
 * by normalized URL OR by normalized (company + title).
 */
export function detectDuplicateJobs(
  existingJobs: readonly JobCard[],
  candidate: { title: string; company: string; source_url?: string; excludeJobId?: string },
): DuplicateMatch[] {
  const candUrl = normalizeJobUrl(candidate.source_url ?? "");
  const candCompany = normalizeTextKey(candidate.company);
  const candTitle = normalizeTextKey(candidate.title);

  const matches: DuplicateMatch[] = [];
  for (const job of existingJobs) {
    if (candidate.excludeJobId && job.id === candidate.excludeJobId) continue;
    const jobUrl = normalizeJobUrl(job.source_url);
    if (candUrl && jobUrl && candUrl === jobUrl) {
      matches.push({ job, reason: "url" });
      continue;
    }
    if (
      candCompany &&
      candTitle &&
      normalizeTextKey(job.company) === candCompany &&
      normalizeTextKey(job.title) === candTitle
    ) {
      matches.push({ job, reason: "company_and_title" });
    }
  }
  return matches;
}

/**
 * Computes updated job positions after moving a card within the same stage or across stages.
 * Returns the full updated jobs array and the minimal list of changed { id, stage_id, position } rows.
 */
export function moveJobInBoard(
  jobs: readonly JobCard[],
  jobId: string,
  targetStageId: string,
  targetIndex: number,
): {
  nextJobs: JobCard[];
  updates: Array<{ id: string; stage_id: string; position: number }>;
  movedFromStageId: string | null;
} {
  const moving = jobs.find((j) => j.id === jobId);
  if (!moving) return { nextJobs: [...jobs], updates: [], movedFromStageId: null };

  const sourceStageId = moving.stage_id;
  const activeJobs = jobs.filter((j) => !j.archived_at);
  const archivedJobs = jobs.filter((j) => Boolean(j.archived_at));

  const sourceCards = activeJobs
    .filter((j) => j.stage_id === sourceStageId && j.id !== jobId)
    .sort((a, b) => a.position - b.position);

  const destCards =
    sourceStageId === targetStageId
      ? sourceCards
      : activeJobs
          .filter((j) => j.stage_id === targetStageId && j.id !== jobId)
          .sort((a, b) => a.position - b.position);

  const clampedIndex = Math.max(0, Math.min(targetIndex, destCards.length));
  const updatedMoving: JobCard = { ...moving, stage_id: targetStageId };
  const nextDest = [
    ...destCards.slice(0, clampedIndex),
    updatedMoving,
    ...destCards.slice(clampedIndex),
  ].map((card, idx) => ({ ...card, position: idx }));

  const nextSource =
    sourceStageId === targetStageId
      ? []
      : sourceCards.map((card, idx) => ({ ...card, position: idx }));

  const changedById = new Map<string, JobCard>();
  for (const card of [...nextSource, ...nextDest]) {
    changedById.set(card.id, card);
  }

  const updates: Array<{ id: string; stage_id: string; position: number }> = [];
  for (const [id, nextCard] of changedById.entries()) {
    const prev = jobs.find((j) => j.id === id);
    if (!prev || prev.stage_id !== nextCard.stage_id || prev.position !== nextCard.position) {
      updates.push({ id, stage_id: nextCard.stage_id, position: nextCard.position });
    }
  }

  const nextJobs = [...activeJobs.map((j) => changedById.get(j.id) ?? j), ...archivedJobs];
  return { nextJobs, updates, movedFromStageId: sourceStageId };
}

export interface StageDeletionPlan {
  ok: boolean;
  error?: string;
  migratedUpdates: Array<{ id: string; stage_id: string; position: number }>;
  remainingStages: Array<{ id: string; position: number }>;
}

/**
 * Plans deleting a stage. If the stage contains any jobs (active or archived),
 * a valid `targetStageId` different from `stageId` MUST be supplied.
 */
export function planStageDeletion(
  stages: readonly JobStage[],
  jobs: readonly JobCard[],
  stageId: string,
  targetStageId?: string,
): StageDeletionPlan {
  const stageExists = stages.some((s) => s.id === stageId);
  if (!stageExists) {
    return { ok: false, error: "Stage not found.", migratedUpdates: [], remainingStages: [] };
  }
  if (stages.length <= 1) {
    return {
      ok: false,
      error: "You must keep at least one stage.",
      migratedUpdates: [],
      remainingStages: [],
    };
  }

  const cardsInStage = jobs
    .filter((j) => j.stage_id === stageId)
    .sort((a, b) => a.position - b.position);

  const migratedUpdates: Array<{ id: string; stage_id: string; position: number }> = [];

  if (cardsInStage.length > 0) {
    if (!targetStageId || targetStageId === stageId) {
      return {
        ok: false,
        error: "Choose another stage to move existing jobs into before deleting this stage.",
        migratedUpdates: [],
        remainingStages: [],
      };
    }
    const targetExists = stages.some((s) => s.id === targetStageId);
    if (!targetExists) {
      return {
        ok: false,
        error: "Destination stage not found.",
        migratedUpdates: [],
        remainingStages: [],
      };
    }

    const existingTargetMax = jobs
      .filter((j) => j.stage_id === targetStageId)
      .reduce((max, j) => Math.max(max, j.position), -1);

    cardsInStage.forEach((card, idx) => {
      migratedUpdates.push({
        id: card.id,
        stage_id: targetStageId,
        position: existingTargetMax + 1 + idx,
      });
    });
  }

  const remainingStages = stages
    .filter((s) => s.id !== stageId)
    .sort((a, b) => a.position - b.position)
    .map((s, idx) => ({ id: s.id, position: idx }));

  return { ok: true, migratedUpdates, remainingStages };
}

/**
 * Produces a deeply frozen, immutable snapshot payload from a live resume object
 * so later edits to the source resume can never mutate what was sent.
 */
export function createImmutableResumeSnapshotPayload(resume: {
  id: string;
  name?: string;
  revision?: number;
  [key: string]: unknown;
}): {
  resume_id: string;
  resume_name: string;
  resume_revision: number;
  snapshot_data: Record<string, unknown>;
} {
  const cloned = JSON.parse(JSON.stringify(resume)) as Record<string, unknown>;
  return {
    resume_id: String(resume.id),
    resume_name:
      typeof resume.name === "string" && resume.name.trim()
        ? resume.name.trim()
        : "Untitled Resume",
    resume_revision:
      typeof resume.revision === "number" && resume.revision >= 1 ? resume.revision : 1,
    snapshot_data: cloned,
  };
}

export interface ResumeVersionOutcome {
  resumeId: string;
  resumeName: string;
  totalApplications: number;
  byStage: Array<{ stageId: string; stageName: string; stageColor: string; count: number }>;
}

/** Computes per-resume-version application counts and outcomes grouped by current job stage. */
export function computeResumeVersionOutcomes(
  jobs: readonly JobCard[],
  stages: readonly JobStage[],
  snapshotsByJobId?: ReadonlyMap<string, JobResumeSnapshot>,
): ResumeVersionOutcome[] {
  const orderedStages = [...stages].sort((a, b) => a.position - b.position);
  const byResume = new Map<
    string,
    { resumeId: string; resumeName: string; total: number; stageCounts: Map<string, number> }
  >();

  for (const job of jobs) {
    const snap = job.latest_snapshot ?? snapshotsByJobId?.get(job.id) ?? null;
    if (!snap) continue;
    let bucket = byResume.get(snap.resume_id);
    if (!bucket) {
      bucket = {
        resumeId: snap.resume_id,
        resumeName: snap.resume_name,
        total: 0,
        stageCounts: new Map(),
      };
      byResume.set(snap.resume_id, bucket);
    }
    bucket.total += 1;
    bucket.stageCounts.set(job.stage_id, (bucket.stageCounts.get(job.stage_id) ?? 0) + 1);
  }

  return [...byResume.values()]
    .sort((a, b) => b.total - a.total || a.resumeName.localeCompare(b.resumeName))
    .map((entry) => ({
      resumeId: entry.resumeId,
      resumeName: entry.resumeName,
      totalApplications: entry.total,
      byStage: orderedStages.map((s) => ({
        stageId: s.id,
        stageName: s.name,
        stageColor: s.color,
        count: entry.stageCounts.get(s.id) ?? 0,
      })),
    }));
}

const PRIORITY_RANK: Record<JobPriority, number> = { high: 3, medium: 2, low: 1 };

export function filterAndSortJobs(jobs: readonly JobCard[], filters: BoardFilters): JobCard[] {
  const q = filters.search.trim().toLowerCase();

  const filtered = jobs.filter((job) => {
    const isArchived = Boolean(job.archived_at);
    if (filters.showArchived ? !isArchived : isArchived) return false;
    if (filters.stageId !== "all" && job.stage_id !== filters.stageId) return false;
    if (
      filters.company !== "all" &&
      normalizeTextKey(job.company) !== normalizeTextKey(filters.company)
    ) {
      return false;
    }
    if (filters.resumeId !== "all" && job.latest_snapshot?.resume_id !== filters.resumeId) {
      return false;
    }
    if (filters.priority !== "all" && job.priority !== filters.priority) return false;

    const relevantDate = job.date_applied ?? job.created_at.slice(0, 10);
    if (filters.dateFrom && relevantDate < filters.dateFrom) return false;
    if (filters.dateTo && relevantDate > filters.dateTo) return false;

    if (q) {
      const haystack =
        `${job.title} ${job.company} ${job.location} ${job.source_name} ${job.notes}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    switch (filters.sortBy) {
      case "updated_desc":
        return b.updated_at.localeCompare(a.updated_at);
      case "applied_desc":
        return (
          (b.date_applied ?? "").localeCompare(a.date_applied ?? "") ||
          b.created_at.localeCompare(a.created_at)
        );
      case "priority_desc":
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || a.position - b.position;
      case "company_asc":
        return a.company.localeCompare(b.company) || a.title.localeCompare(b.title);
      case "position":
      default:
        return a.position - b.position || b.created_at.localeCompare(a.created_at);
    }
  });
}

export const ATTACHMENT_MAX_BASE64_CHARS = Math.ceil(ATTACHMENT_MAX_FILE_BYTES / 3) * 4;

function startsWithBytes(bytes: Uint8Array, sig: readonly number[], offset = 0): boolean {
  if (bytes.byteLength < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i += 1) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

/**
 * Verifies that uploaded file bytes match the claimed allowed MIME type
 * so disguised HTML/script files cannot be uploaded under a safe MIME label.
 */
export function verifyAttachmentMagicBytes(
  mimeType: string,
  bytes: Uint8Array,
): { ok: true } | { ok: false; error: string } {
  if (bytes.byteLength === 0) {
    return { ok: false, error: "File cannot be empty." };
  }

  switch (mimeType) {
    case "application/pdf":
      return startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])
        ? { ok: true }
        : { ok: false, error: "File content does not match a valid PDF document." };
    case "image/png":
      return startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        ? { ok: true }
        : { ok: false, error: "File content does not match a valid PNG image." };
    case "image/jpeg":
      return startsWithBytes(bytes, [0xff, 0xd8, 0xff])
        ? { ok: true }
        : { ok: false, error: "File content does not match a valid JPEG image." };
    case "image/webp":
      return startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        startsWithBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)
        ? { ok: true }
        : { ok: false, error: "File content does not match a valid WebP image." };
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
        startsWithBytes(bytes, [0x50, 0x4b, 0x05, 0x06])
        ? { ok: true }
        : { ok: false, error: "File content does not match a valid DOCX document." };
    case "application/msword":
      return startsWithBytes(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
        ? { ok: true }
        : { ok: false, error: "File content does not match a valid DOC document." };
    case "text/plain": {
      const sampleLen = Math.min(bytes.byteLength, 4096);
      for (let i = 0; i < sampleLen; i += 1) {
        if (bytes[i] === 0x00) {
          return { ok: false, error: "Plain text files cannot contain binary data." };
        }
      }
      const head = new TextDecoder("utf-8", { fatal: false })
        .decode(bytes.subarray(0, 512))
        .trimStart()
        .toLowerCase();
      if (/^<(?:!doctype\s+html|html|script|svg|iframe|object|embed)\b/.test(head)) {
        return {
          ok: false,
          error: "HTML or script markup cannot be uploaded as a plain text file.",
        };
      }
      return { ok: true };
    }
    default:
      return {
        ok: false,
        error:
          "Unsupported file type. Allowed: PDF, Word (.doc/.docx), plain text, PNG, JPG, and WebP.",
      };
  }
}

export function validateAttachmentUpload(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  currentUserBytes: number;
}): { ok: true } | { ok: false; error: string } {
  const { fileName, mimeType, sizeBytes, currentUserBytes } = params;
  if (!fileName.trim()) return { ok: false, error: "File name is required." };
  if (sizeBytes <= 0) return { ok: false, error: "File cannot be empty." };
  if (sizeBytes > ATTACHMENT_MAX_FILE_BYTES) {
    return { ok: false, error: "File exceeds the 10 MB per-file limit." };
  }
  if (!(ATTACHMENT_ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return {
      ok: false,
      error:
        "Unsupported file type. Allowed: PDF, Word (.doc/.docx), plain text, PNG, JPG, and WebP.",
    };
  }
  if (currentUserBytes + sizeBytes > ATTACHMENT_MAX_USER_BYTES) {
    return {
      ok: false,
      error: "Uploading this file would exceed your 25 MB attachment storage cap.",
    };
  }
  return { ok: true };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractDomainName(url: string): string {
  try {
    const withProto = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    return new URL(withProto).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

/**
 * Formats a UTC ISO timestamp (e.g. "2026-12-23T09:30:00.000Z") into a local
 * "YYYY-MM-DDTHH:mm" string suitable for DateTimePicker without dropping the timezone offset.
 */
export function utcIsoToLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso || !iso.trim()) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Parses a local "YYYY-MM-DDTHH:mm" picker value into a canonical UTC ISO string.
 */
export function localDateTimeInputToUtcIso(localValue: string | null | undefined): string | null {
  const trimmed = localValue?.trim() ?? "";
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (match) {
    const date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      0,
      0,
    );
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
}

/**
 * Checks every result in a batch of Supabase queries and throws if any failed,
 * preventing silent partial failures during multi-row mutations.
 */
export function assertAllSupabaseResultsOk(
  results: ReadonlyArray<{ error?: { message?: string } | null }>,
  fallbackMessage: string,
): void {
  const firstError = results.find((r) => Boolean(r?.error))?.error;
  if (firstError) {
    throw new Error(firstError.message || fallbackMessage);
  }
}
