import { z } from "zod";

// Disable Zod v4's `new Function()` JIT probe so strict CSPs (without 'unsafe-eval')
// never log a `securitypolicyviolation` event when schemas initialize in the browser.
z.config({ jitless: true });

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export const WORK_MODES = ["unspecified", "remote", "hybrid", "onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  unspecified: "Not specified",
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

export const JOB_TYPES = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "freelance",
  "other",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  freelance: "Freelance",
  other: "Other",
};

export const PRIORITIES = ["low", "medium", "high"] as const;
export type JobPriority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<JobPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const INTERVIEW_OUTCOMES = [
  "pending",
  "passed",
  "rejected",
  "cancelled",
  "rescheduled",
] as const;
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

export const INTERVIEW_OUTCOME_LABELS: Record<InterviewOutcome, string> = {
  pending: "Pending",
  passed: "Passed",
  rejected: "Rejected",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
};

export const ATTACHMENT_CATEGORIES = [
  "cover_letter",
  "offer_letter",
  "portfolio",
  "assignment",
  "other",
] as const;
export type AttachmentCategory = (typeof ATTACHMENT_CATEGORIES)[number];

export const ATTACHMENT_CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  cover_letter: "Cover letter",
  offer_letter: "Offer letter",
  portfolio: "Portfolio",
  assignment: "Assignment",
  other: "Other",
};

export const STAGE_COLORS = [
  { name: "Slate", hex: "#64748B" },
  { name: "Indigo", hex: "#5B45FF" },
  { name: "Blue", hex: "#2563EB" },
  { name: "Amber", hex: "#D97706" },
  { name: "Emerald", hex: "#059669" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Purple", hex: "#7C3AED" },
  { name: "Teal", hex: "#0D9488" },
] as const;

export const ATTACHMENT_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const ATTACHMENT_MAX_USER_BYTES = 25 * 1024 * 1024; // 25 MB per user
export const ATTACHMENT_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "text/plain",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const ATTACHMENT_ACCEPT = ".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp";

export interface JobStage {
  id: string;
  user_id: string;
  name: string;
  color: string;
  position: number;
  is_applied_stage: boolean;
  created_at: string;
  updated_at: string;
}

export interface JobResumeSnapshot {
  id: string;
  user_id: string;
  job_id: string;
  resume_id: string;
  resume_name: string;
  resume_revision: number;
  snapshot_data: JsonObject;
  captured_at: string;
}

export interface JobCard {
  id: string;
  user_id: string;
  stage_id: string;
  position: number;
  title: string;
  company: string;
  location: string;
  work_mode: WorkMode;
  job_type: JobType;
  source_url: string;
  source_name: string;
  date_posted: string | null;
  date_applied: string | null;
  priority: JobPriority;
  description: string;
  notes: string;
  archived_at: string | null;
  next_follow_up_at: string | null;
  created_at: string;
  updated_at: string;
  /** Latest resume snapshot attached to this job (hydrated in board queries). */
  latest_snapshot?: JobResumeSnapshot | null;
}

export interface JobContact {
  id: string;
  user_id: string;
  job_id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  linkedin_url: string;
  notes: string;
  last_contacted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobInterviewRound {
  id: string;
  user_id: string;
  job_id: string;
  round_type: string;
  scheduled_at: string | null;
  interviewer: string;
  format_or_link: string;
  prep_notes: string;
  questions_asked: string;
  outcome: InterviewOutcome;
  follow_up_notes: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface JobOffer {
  id: string;
  user_id: string;
  job_id: string;
  posted_salary_min: number | null;
  posted_salary_max: number | null;
  expected_salary: number | null;
  offered_base: number | null;
  offered_bonus: number | null;
  offered_equity: string;
  offered_benefits: string;
  currency: string;
  response_deadline: string | null;
  negotiation_notes: string;
  created_at: string;
  updated_at: string;
}

export interface JobAttachment {
  id: string;
  user_id: string;
  job_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  category: AttachmentCategory;
  created_at: string;
}

export interface JobActivityEvent {
  id: string;
  user_id: string;
  job_id: string;
  event_type: string;
  summary: string;
  metadata: JsonObject;
  created_at: string;
}

export interface JobDetailBundle {
  job: JobCard;
  snapshots: JobResumeSnapshot[];
  contacts: JobContact[];
  interviews: JobInterviewRound[];
  offer: JobOffer | null;
  attachments: JobAttachment[];
  activities: JobActivityEvent[];
  userStorageUsedBytes: number;
}

export interface ScrapedJobDraft {
  source_url: string;
  source_name: string;
  title: string;
  company: string;
  location: string;
  work_mode: WorkMode;
  job_type: JobType;
  description: string;
  date_posted: string | null;
  /** True when the site blocked fetching or returned no structured fields. */
  fallbackToManual: boolean;
  notice?: string;
}

export interface BoardFilters {
  search: string;
  stageId: string;
  company: string;
  resumeId: string;
  priority: JobPriority | "all";
  dateFrom: string;
  dateTo: string;
  showArchived: boolean;
  sortBy: "position" | "updated_desc" | "applied_desc" | "priority_desc" | "company_asc";
}

export const DEFAULT_BOARD_FILTERS: BoardFilters = {
  search: "",
  stageId: "all",
  company: "all",
  resumeId: "all",
  priority: "all",
  dateFrom: "",
  dateTo: "",
  showArchived: false,
  sortBy: "position",
};

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Validates that a URL string is a well-formed http/https URL with a non-empty hostname
 * and no ASCII control characters. Returns the normalized URL string or null.
 */
export function toSafeHttpUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || hasControlChar(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.length > 0
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function safeHttpUrlString(maxLen: number) {
  return z
    .string()
    .trim()
    .max(maxLen)
    .refine(
      (value) => value === "" || toSafeHttpUrl(value) !== null,
      "URL must be a valid http or https address",
    );
}

// Zod schemas for server function input validation
export const createStageSchema = z.object({
  name: z.string().trim().min(1, "Stage name is required").max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color"),
  is_applied_stage: z.boolean().optional(),
});

export const updateStageSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  is_applied_stage: z.boolean().optional(),
});

export const reorderStagesSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
});

export const deleteStageSchema = z.object({
  stageId: z.string().uuid(),
  targetStageId: z.string().uuid().optional(),
});

export const createJobSchema = z.object({
  stage_id: z.string().uuid(),
  title: z.string().trim().min(1, "Job title is required").max(160),
  company: z.string().trim().min(1, "Company name is required").max(160),
  location: z.string().trim().max(160).optional().default(""),
  work_mode: z.enum(WORK_MODES).optional().default("unspecified"),
  job_type: z.enum(JOB_TYPES).optional().default("full_time"),
  source_url: safeHttpUrlString(2000).optional().default(""),
  source_name: z.string().trim().max(120).optional().default(""),
  date_posted: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .default(null),
  date_applied: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .default(null),
  priority: z.enum(PRIORITIES).optional().default("medium"),
  description: z.string().max(40000).optional().default(""),
  notes: z.string().max(40000).optional().default(""),
});

export const updateJobSchema = z.object({
  id: z.string().uuid(),
  stage_id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  company: z.string().trim().min(1).max(160).optional(),
  location: z.string().trim().max(160).optional(),
  work_mode: z.enum(WORK_MODES).optional(),
  job_type: z.enum(JOB_TYPES).optional(),
  source_url: safeHttpUrlString(2000).optional(),
  source_name: z.string().trim().max(120).optional(),
  date_posted: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  date_applied: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  priority: z.enum(PRIORITIES).optional(),
  description: z.string().max(40000).optional(),
  notes: z.string().max(40000).optional(),
  next_follow_up_at: z.string().nullable().optional(),
});

export const moveJobSchema = z.object({
  jobId: z.string().uuid(),
  targetStageId: z.string().uuid(),
  targetIndex: z.number().int().min(0),
});

export const bulkJobsSchema = z.object({
  jobIds: z.array(z.string().uuid()).min(1).max(200),
  action: z.enum(["move", "archive", "restore", "delete"]),
  targetStageId: z.string().uuid().optional(),
});

export const upsertContactSchema = z.object({
  id: z.string().uuid().optional(),
  job_id: z.string().uuid(),
  name: z.string().trim().min(1, "Contact name is required").max(120),
  role: z.string().trim().max(120).optional().default(""),
  email: z.string().trim().max(200).optional().default(""),
  phone: z.string().trim().max(60).optional().default(""),
  linkedin_url: safeHttpUrlString(500).optional().default(""),
  notes: z.string().max(10000).optional().default(""),
  last_contacted_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .default(null),
});

export const upsertInterviewSchema = z.object({
  id: z.string().uuid().optional(),
  job_id: z.string().uuid(),
  round_type: z.string().trim().min(1, "Round type is required").max(120),
  scheduled_at: z.string().nullable().optional().default(null),
  interviewer: z.string().trim().max(200).optional().default(""),
  format_or_link: z.string().trim().max(500).optional().default(""),
  prep_notes: z.string().max(20000).optional().default(""),
  questions_asked: z.string().max(20000).optional().default(""),
  outcome: z.enum(INTERVIEW_OUTCOMES).optional().default("pending"),
  follow_up_notes: z.string().max(20000).optional().default(""),
});

export const upsertOfferSchema = z.object({
  job_id: z.string().uuid(),
  posted_salary_min: z.number().nonnegative().nullable().optional().default(null),
  posted_salary_max: z.number().nonnegative().nullable().optional().default(null),
  expected_salary: z.number().nonnegative().nullable().optional().default(null),
  offered_base: z.number().nonnegative().nullable().optional().default(null),
  offered_bonus: z.number().nonnegative().nullable().optional().default(null),
  offered_equity: z.string().max(500).optional().default(""),
  offered_benefits: z.string().max(5000).optional().default(""),
  currency: z.string().trim().min(1).max(10).optional().default("USD"),
  response_deadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .default(null),
  negotiation_notes: z.string().max(20000).optional().default(""),
});

export const attachResumeSnapshotSchema = z.object({
  job_id: z.string().uuid(),
  resume_id: z.string().min(1),
  resume_name: z.string().min(1).max(200),
  resume_revision: z.number().int().min(1).default(1),
  snapshot_data: z.record(z.string(), z.any()),
});
