import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

z.config({ jitless: true });

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertAllSupabaseResultsOk,
  ATTACHMENT_MAX_BASE64_CHARS,
  extractDomainName,
  moveJobInBoard,
  planStageDeletion,
  STARTER_STAGES,
  validateAttachmentUpload,
  verifyAttachmentMagicBytes,
} from "./domain";
import {
  ATTACHMENT_CATEGORIES,
  attachResumeSnapshotSchema,
  bulkJobsSchema,
  createJobSchema,
  createStageSchema,
  deleteStageSchema,
  moveJobSchema,
  reorderStagesSchema,
  updateJobSchema,
  updateStageSchema,
  upsertContactSchema,
  upsertInterviewSchema,
  upsertOfferSchema,
  type JobActivityEvent,
  type JobAttachment,
  type JobCard,
  type JobContact,
  type JobDetailBundle,
  type JobInterviewRound,
  type JobOffer,
  type JobResumeSnapshot,
  type JobStage,
  type JsonObject,
  type ScrapedJobDraft,
} from "./types";

const URL_FETCH_RATE_LIMIT_PER_HOUR = 15;
const ATTACHMENT_BUCKET = "job-attachments";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedDb = any;

export interface BoardResumeSummary {
  id: string;
  name: string;
  revision: number;
  updated_at: string;
  data: JsonObject;
}

export interface JobBoardPayload {
  stages: JobStage[];
  jobs: JobCard[];
  resumes: BoardResumeSummary[];
  userStorageUsedBytes: number;
}

async function logJobActivity(
  db: UntypedDb,
  userId: string,
  jobId: string,
  eventType: string,
  summary: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  // Never store salary, offer, or contact PII in activity logs.
  await db.from("job_activity_events").insert({
    user_id: userId,
    job_id: jobId,
    event_type: eventType,
    summary,
    metadata,
  });
}

async function assertJobOwnedByUser(db: UntypedDb, userId: string, jobId: string): Promise<void> {
  const { data: job } = await db
    .from("jobs")
    .select("id")
    .eq("id", jobId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!job) throw new Error("Job not found.");
}

async function getUserStorageUsedBytes(db: UntypedDb, _userId: string): Promise<number> {
  // Count the actual stored objects, including files uploaded outside the app UI.
  const { data, error } = await db.rpc("job_attachment_storage_used");
  if (error) throw new Error(error.message);
  const total = Number(data);
  if (!Number.isFinite(total) || total < 0)
    throw new Error("Could not read attachment storage usage.");
  return total;
}

export const fetchJobBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<JobBoardPayload> => {
    const db = context.supabase as UntypedDb;
    const userId = context.userId;

    // 1. Load stages; seed starter stages on first visit
    const stageQuery = await db
      .from("job_stages")
      .select("*")
      .eq("user_id", userId)
      .order("position", { ascending: true });
    if (stageQuery.error) throw new Error(stageQuery.error.message);
    let stages = stageQuery.data;

    if (!stages || stages.length === 0) {
      const seedRows = STARTER_STAGES.map((s) => ({
        user_id: userId,
        name: s.name,
        color: s.color,
        position: s.position,
        is_applied_stage: s.is_applied_stage,
      }));
      const { data: inserted, error: seedErr } = await db
        .from("job_stages")
        .insert(seedRows)
        .select("*")
        .order("position", { ascending: true });
      if (seedErr) throw new Error(seedErr.message);
      stages = inserted ?? [];
    }

    // 2. Load jobs, latest snapshots, resumes, and storage usage in parallel
    const [jobsRes, snapsRes, resumesRes, usedBytes] = await Promise.all([
      db
        .from("jobs")
        .select("*")
        .eq("user_id", userId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: false }),
      db
        .from("job_resume_snapshots")
        .select("*")
        .eq("user_id", userId)
        .order("captured_at", { ascending: false }),
      context.supabase
        .from("resumes")
        .select("id, name, revision, updated_at, data")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }),
      getUserStorageUsedBytes(db, userId),
    ]);

    if (jobsRes.error) throw new Error(jobsRes.error.message);
    if (snapsRes.error) throw new Error(snapsRes.error.message);
    if (resumesRes.error) throw new Error(resumesRes.error.message);

    const latestSnapByJob = new Map<string, JobResumeSnapshot>();
    for (const snap of (snapsRes.data ?? []) as JobResumeSnapshot[]) {
      if (!latestSnapByJob.has(snap.job_id)) latestSnapByJob.set(snap.job_id, snap);
    }

    const jobs: JobCard[] = ((jobsRes.data ?? []) as JobCard[]).map((j) => ({
      ...j,
      latest_snapshot: latestSnapByJob.get(j.id) ?? null,
    }));

    const resumes: BoardResumeSummary[] = (resumesRes.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      revision: r.revision,
      updated_at: r.updated_at,
      data: (r.data ?? {}) as JsonObject,
    }));

    return {
      stages: stages as JobStage[],
      jobs,
      resumes,
      userStorageUsedBytes: usedBytes,
    };
  });

export const createStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createStageSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobStage> => {
    const db = context.supabase as UntypedDb;
    const { data: existing } = await db
      .from("job_stages")
      .select("position")
      .eq("user_id", context.userId)
      .order("position", { ascending: false })
      .limit(1);

    const nextPos = existing && existing.length > 0 ? Number(existing[0].position) + 1 : 0;
    const { data: created, error } = await db
      .from("job_stages")
      .insert({
        user_id: context.userId,
        name: data.name,
        color: data.color,
        position: nextPos,
        is_applied_stage: data.is_applied_stage ?? false,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return created as JobStage;
  });

export const updateStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => updateStageSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobStage> => {
    const db = context.supabase as UntypedDb;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (data.name !== undefined) patch["name"] = data.name;
    if (data.color !== undefined) patch["color"] = data.color;
    if (data.is_applied_stage !== undefined) patch["is_applied_stage"] = data.is_applied_stage;

    const { data: updated, error } = await db
      .from("job_stages")
      .update(patch)
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return updated as JobStage;
  });

export const reorderStages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reorderStagesSchema.parse(d))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = context.supabase as UntypedDb;
    const now = new Date().toISOString();
    const results = await Promise.all(
      data.orderedIds.map((id, idx) =>
        db
          .from("job_stages")
          .update({ position: idx, updated_at: now })
          .eq("id", id)
          .eq("user_id", context.userId),
      ),
    );
    assertAllSupabaseResultsOk(results, "Could not reorder stages.");
    return { ok: true };
  });

export const deleteStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => deleteStageSchema.parse(d))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = context.supabase as UntypedDb;
    const [stagesRes, jobsRes] = await Promise.all([
      db.from("job_stages").select("*").eq("user_id", context.userId),
      db.from("jobs").select("*").eq("user_id", context.userId),
    ]);
    assertAllSupabaseResultsOk([stagesRes, jobsRes], "Could not load board before deleting stage.");

    const plan = planStageDeletion(
      (stagesRes.data ?? []) as JobStage[],
      (jobsRes.data ?? []) as JobCard[],
      data.stageId,
      data.targetStageId,
    );
    if (!plan.ok) throw new Error(plan.error ?? "Cannot delete stage.");

    const now = new Date().toISOString();
    if (plan.migratedUpdates.length > 0) {
      const migrateResults = await Promise.all(
        plan.migratedUpdates.map((u) =>
          db
            .from("jobs")
            .update({ stage_id: u.stage_id, position: u.position, updated_at: now })
            .eq("id", u.id)
            .eq("user_id", context.userId),
        ),
      );
      assertAllSupabaseResultsOk(migrateResults, "Could not migrate jobs before deleting stage.");
    }

    const { error: delErr } = await db
      .from("job_stages")
      .delete()
      .eq("id", data.stageId)
      .eq("user_id", context.userId);
    if (delErr) throw new Error(delErr.message);

    const reindexResults = await Promise.all(
      plan.remainingStages.map((s) =>
        db
          .from("job_stages")
          .update({ position: s.position, updated_at: now })
          .eq("id", s.id)
          .eq("user_id", context.userId),
      ),
    );
    assertAllSupabaseResultsOk(reindexResults, "Could not reindex remaining stages.");

    return { ok: true };
  });

export const createJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createJobSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobCard> => {
    const db = context.supabase as UntypedDb;
    // Verify stage belongs to user
    const { data: stage } = await db
      .from("job_stages")
      .select("id, name, is_applied_stage")
      .eq("id", data.stage_id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!stage) throw new Error("Selected stage not found.");

    const { data: existing } = await db
      .from("jobs")
      .select("position")
      .eq("user_id", context.userId)
      .eq("stage_id", data.stage_id)
      .is("archived_at", null)
      .order("position", { ascending: false })
      .limit(1);

    const nextPos = existing && existing.length > 0 ? Number(existing[0].position) + 1 : 0;
    const sourceName =
      data.source_name || (data.source_url ? extractDomainName(data.source_url) : "");
    const dateApplied =
      data.date_applied ?? (stage.is_applied_stage ? new Date().toISOString().slice(0, 10) : null);

    const { data: created, error } = await db
      .from("jobs")
      .insert({
        user_id: context.userId,
        stage_id: data.stage_id,
        position: nextPos,
        title: data.title,
        company: data.company,
        location: data.location,
        work_mode: data.work_mode,
        job_type: data.job_type,
        source_url: data.source_url,
        source_name: sourceName,
        date_posted: data.date_posted,
        date_applied: dateApplied,
        priority: data.priority,
        description: data.description,
        notes: data.notes,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await logJobActivity(db, context.userId, created.id, "created", `Added to ${stage.name}`, {
      stage_name: stage.name,
    });

    return { ...(created as JobCard), latest_snapshot: null };
  });

export const updateJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => updateJobSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobCard> => {
    const db = context.supabase as UntypedDb;
    const { data: existing, error: fetchErr } = await db
      .from("jobs")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (fetchErr || !existing) throw new Error("Job not found.");

    const { id, ...rest } = data;
    const patch: Record<string, unknown> = { ...rest, updated_at: new Date().toISOString() };
    if (rest.source_url !== undefined && rest.source_name === undefined && rest.source_url) {
      patch["source_name"] = extractDomainName(rest.source_url);
    }

    let stageChangedName: string | null = null;
    if (rest.stage_id && rest.stage_id !== existing.stage_id) {
      const { data: targetStage } = await db
        .from("job_stages")
        .select("id, name, is_applied_stage")
        .eq("id", rest.stage_id)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (!targetStage) throw new Error("Destination stage not found.");
      stageChangedName = targetStage.name;
      if (
        targetStage.is_applied_stage &&
        !existing.date_applied &&
        rest.date_applied === undefined
      ) {
        patch["date_applied"] = new Date().toISOString().slice(0, 10);
      }
    }

    const { data: updated, error } = await db
      .from("jobs")
      .update(patch)
      .eq("id", id)
      .eq("user_id", context.userId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (stageChangedName) {
      await logJobActivity(
        db,
        context.userId,
        id,
        "stage_changed",
        `Moved to ${stageChangedName}`,
        {
          to_stage: stageChangedName,
        },
      );
    } else {
      await logJobActivity(db, context.userId, id, "updated", "Updated job details");
    }

    return updated as JobCard;
  });

export const moveJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => moveJobSchema.parse(d))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = context.supabase as UntypedDb;
    const [jobsRes, stageRes] = await Promise.all([
      db.from("jobs").select("*").eq("user_id", context.userId),
      db
        .from("job_stages")
        .select("id, name, is_applied_stage")
        .eq("id", data.targetStageId)
        .eq("user_id", context.userId)
        .maybeSingle(),
    ]);
    assertAllSupabaseResultsOk([jobsRes, stageRes], "Could not load board to move job.");
    const jobs = jobsRes.data;
    const targetStage = stageRes.data;
    if (!targetStage) throw new Error("Destination stage not found.");

    const { updates, movedFromStageId } = moveJobInBoard(
      (jobs ?? []) as JobCard[],
      data.jobId,
      data.targetStageId,
      data.targetIndex,
    );
    const now = new Date().toISOString();

    const updateResults = await Promise.all(
      updates.map((u) => {
        const extra: Record<string, unknown> = {};
        if (u.id === data.jobId && targetStage.is_applied_stage) {
          const prev = (jobs ?? []).find((j: JobCard) => j.id === u.id);
          if (prev && !prev.date_applied) extra["date_applied"] = now.slice(0, 10);
        }
        return db
          .from("jobs")
          .update({ stage_id: u.stage_id, position: u.position, updated_at: now, ...extra })
          .eq("id", u.id)
          .eq("user_id", context.userId);
      }),
    );
    assertAllSupabaseResultsOk(updateResults, "Could not move job.");

    if (movedFromStageId && movedFromStageId !== data.targetStageId) {
      await logJobActivity(
        db,
        context.userId,
        data.jobId,
        "stage_changed",
        `Moved to ${targetStage.name}`,
        {
          to_stage: targetStage.name,
        },
      );
    }

    return { ok: true };
  });

export const bulkMutateJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => bulkJobsSchema.parse(d))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = context.supabase as UntypedDb;
    const now = new Date().toISOString();

    if (data.action === "archive") {
      const { error } = await db
        .from("jobs")
        .update({ archived_at: now, updated_at: now })
        .in("id", data.jobIds)
        .eq("user_id", context.userId);
      if (error) throw new Error(error.message);
      await Promise.all(
        data.jobIds.map((id) => logJobActivity(db, context.userId, id, "archived", "Archived job")),
      );
      return { ok: true };
    }

    if (data.action === "restore") {
      const { error } = await db
        .from("jobs")
        .update({ archived_at: null, updated_at: now })
        .in("id", data.jobIds)
        .eq("user_id", context.userId);
      if (error) throw new Error(error.message);
      await Promise.all(
        data.jobIds.map((id) =>
          logJobActivity(db, context.userId, id, "restored", "Restored job from archive"),
        ),
      );
      return { ok: true };
    }

    if (data.action === "delete") {
      // Remove stored attachment files before cascading DB rows
      const { data: atts } = await db
        .from("job_attachments")
        .select("storage_path")
        .in("job_id", data.jobIds)
        .eq("user_id", context.userId);
      if (atts && atts.length > 0) {
        const paths = atts.map((a: { storage_path: string }) => a.storage_path);
        await context.supabase.storage
          .from(ATTACHMENT_BUCKET)
          .remove(paths)
          .catch(() => {});
      }
      const { error } = await db
        .from("jobs")
        .delete()
        .in("id", data.jobIds)
        .eq("user_id", context.userId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    if (data.action === "move") {
      if (!data.targetStageId) throw new Error("Destination stage is required.");
      const { data: targetStage } = await db
        .from("job_stages")
        .select("id, name")
        .eq("id", data.targetStageId)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (!targetStage) throw new Error("Destination stage not found.");

      const { data: existingInTarget } = await db
        .from("jobs")
        .select("position")
        .eq("user_id", context.userId)
        .eq("stage_id", data.targetStageId)
        .order("position", { ascending: false })
        .limit(1);
      const basePos = existingInTarget?.[0] ? Number(existingInTarget[0].position) + 1 : 0;

      const moveResults = await Promise.all(
        data.jobIds.map((id, idx) =>
          db
            .from("jobs")
            .update({ stage_id: data.targetStageId, position: basePos + idx, updated_at: now })
            .eq("id", id)
            .eq("user_id", context.userId),
        ),
      );
      assertAllSupabaseResultsOk(moveResults, "Could not move selected jobs.");
      await Promise.all(
        data.jobIds.map((id) =>
          logJobActivity(db, context.userId, id, "stage_changed", `Moved to ${targetStage.name}`, {
            to_stage: targetStage.name,
          }),
        ),
      );
    }

    return { ok: true };
  });

export const fetchJobDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ jobId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<JobDetailBundle> => {
    const db = context.supabase as UntypedDb;
    const { data: job, error: jobErr } = await db
      .from("jobs")
      .select("*")
      .eq("id", data.jobId)
      .eq("user_id", context.userId)
      .single();
    if (jobErr || !job) throw new Error("Job not found.");

    const [snaps, contacts, interviews, offer, attachments, activities, usedBytes] =
      await Promise.all([
        db
          .from("job_resume_snapshots")
          .select("*")
          .eq("job_id", data.jobId)
          .eq("user_id", context.userId)
          .order("captured_at", { ascending: false }),
        db
          .from("job_contacts")
          .select("*")
          .eq("job_id", data.jobId)
          .eq("user_id", context.userId)
          .order("created_at", { ascending: true }),
        db
          .from("job_interview_rounds")
          .select("*")
          .eq("job_id", data.jobId)
          .eq("user_id", context.userId)
          .order("position", { ascending: true })
          .order("scheduled_at", { ascending: true }),
        db
          .from("job_offers")
          .select("*")
          .eq("job_id", data.jobId)
          .eq("user_id", context.userId)
          .maybeSingle(),
        db
          .from("job_attachments")
          .select("*")
          .eq("job_id", data.jobId)
          .eq("user_id", context.userId)
          .order("created_at", { ascending: false }),
        db
          .from("job_activity_events")
          .select("*")
          .eq("job_id", data.jobId)
          .eq("user_id", context.userId)
          .order("created_at", { ascending: false })
          .limit(100),
        getUserStorageUsedBytes(db, context.userId),
      ]);

    const snapList = (snaps.data ?? []) as JobResumeSnapshot[];
    return {
      job: { ...(job as JobCard), latest_snapshot: snapList[0] ?? null },
      snapshots: snapList,
      contacts: (contacts.data ?? []) as JobContact[],
      interviews: (interviews.data ?? []) as JobInterviewRound[],
      offer: (offer.data ?? null) as JobOffer | null,
      attachments: (attachments.data ?? []) as JobAttachment[],
      activities: (activities.data ?? []) as JobActivityEvent[],
      userStorageUsedBytes: usedBytes,
    };
  });

export const upsertContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => upsertContactSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobContact> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.job_id);
    const now = new Date().toISOString();
    const { id, ...fields } = data;
    if (id) {
      const { data: updated, error } = await db
        .from("job_contacts")
        .update({ ...fields, updated_at: now })
        .eq("id", id)
        .eq("job_id", data.job_id)
        .eq("user_id", context.userId)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await logJobActivity(db, context.userId, data.job_id, "contact_updated", "Updated a contact");
      return updated as JobContact;
    }
    const { data: created, error } = await db
      .from("job_contacts")
      .insert({ ...fields, user_id: context.userId })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await logJobActivity(db, context.userId, data.job_id, "contact_added", "Added a contact");
    return created as JobContact;
  });

export const deleteContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), jobId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.jobId);
    const { error } = await db
      .from("job_contacts")
      .delete()
      .eq("id", data.id)
      .eq("job_id", data.jobId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    await logJobActivity(db, context.userId, data.jobId, "contact_removed", "Removed a contact");
    return { ok: true };
  });

export const upsertInterviewRound = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => upsertInterviewSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobInterviewRound> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.job_id);
    const now = new Date().toISOString();
    const { id, ...fields } = data;
    if (id) {
      const { data: updated, error } = await db
        .from("job_interview_rounds")
        .update({ ...fields, updated_at: now })
        .eq("id", id)
        .eq("job_id", data.job_id)
        .eq("user_id", context.userId)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await logJobActivity(
        db,
        context.userId,
        data.job_id,
        "interview_updated",
        `Updated interview round: ${data.round_type}`,
      );
      return updated as JobInterviewRound;
    }
    const { data: created, error } = await db
      .from("job_interview_rounds")
      .insert({ ...fields, user_id: context.userId })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await logJobActivity(
      db,
      context.userId,
      data.job_id,
      "interview_added",
      `Added interview round: ${data.round_type}`,
    );
    return created as JobInterviewRound;
  });

export const deleteInterviewRound = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), jobId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.jobId);
    const { error } = await db
      .from("job_interview_rounds")
      .delete()
      .eq("id", data.id)
      .eq("job_id", data.jobId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    await logJobActivity(
      db,
      context.userId,
      data.jobId,
      "interview_removed",
      "Removed an interview round",
    );
    return { ok: true };
  });

export const upsertJobOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => upsertOfferSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobOffer> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.job_id);
    const now = new Date().toISOString();
    const { data: saved, error } = await db
      .from("job_offers")
      .upsert({ ...data, user_id: context.userId, updated_at: now }, { onConflict: "job_id" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    // Intentionally omit salary/offer numbers from activity log.
    await logJobActivity(
      db,
      context.userId,
      data.job_id,
      "offer_updated",
      "Updated salary & offer details",
    );
    return saved as JobOffer;
  });

export const attachResumeSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => attachResumeSnapshotSchema.parse(d))
  .handler(async ({ context, data }): Promise<JobResumeSnapshot> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.job_id);

    const frozenCopy = JSON.parse(JSON.stringify(data.snapshot_data));
    const { data: created, error } = await db
      .from("job_resume_snapshots")
      .insert({
        user_id: context.userId,
        job_id: data.job_id,
        resume_id: data.resume_id,
        resume_name: data.resume_name,
        resume_revision: data.resume_revision,
        snapshot_data: frozenCopy,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await logJobActivity(
      db,
      context.userId,
      data.job_id,
      "resume_sent",
      `Attached resume snapshot: ${data.resume_name} (rev ${data.resume_revision})`,
      {
        resume_id: data.resume_id,
        resume_name: data.resume_name,
        resume_revision: data.resume_revision,
      },
    );

    return created as JobResumeSnapshot;
  });

const uploadAttachmentInput = z.object({
  jobId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(120),
  category: z.enum(ATTACHMENT_CATEGORIES).default("other"),
  base64Content: z
    .string()
    .min(1)
    .max(ATTACHMENT_MAX_BASE64_CHARS, "File exceeds the 10 MB per-file limit."),
});

export const uploadJobAttachment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => uploadAttachmentInput.parse(d))
  .handler(
    async ({
      context,
      data,
    }): Promise<{ attachment: JobAttachment; userStorageUsedBytes: number }> => {
      const db = context.supabase as UntypedDb;
      await assertJobOwnedByUser(db, context.userId, data.jobId);

      let bytes: Uint8Array;
      try {
        bytes = Uint8Array.from(atob(data.base64Content), (c) => c.charCodeAt(0));
      } catch {
        throw new Error("Invalid file encoding.");
      }
      const currentUsed = await getUserStorageUsedBytes(db, context.userId);
      const check = validateAttachmentUpload({
        fileName: data.fileName,
        mimeType: data.mimeType,
        sizeBytes: bytes.byteLength,
        currentUserBytes: currentUsed,
      });
      if (!check.ok) throw new Error(check.error);
      const magicCheck = verifyAttachmentMagicBytes(data.mimeType, bytes);
      if (!magicCheck.ok) throw new Error(magicCheck.error);

      const safeName = data.fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120);
      const storagePath = `${context.userId}/${data.jobId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadErr } = await context.supabase.storage
        .from(ATTACHMENT_BUCKET)
        .upload(storagePath, bytes, { contentType: data.mimeType, upsert: false });
      if (uploadErr) {
        throw new Error(`Upload failed: ${uploadErr.message}`);
      }

      const { data: row, error: dbErr } = await db
        .from("job_attachments")
        .insert({
          user_id: context.userId,
          job_id: data.jobId,
          file_name: data.fileName,
          mime_type: data.mimeType,
          size_bytes: bytes.byteLength,
          storage_path: storagePath,
          category: data.category,
        })
        .select("*")
        .single();

      if (dbErr) {
        await context.supabase.storage
          .from(ATTACHMENT_BUCKET)
          .remove([storagePath])
          .catch(() => {});
        throw new Error(dbErr.message);
      }

      await logJobActivity(
        db,
        context.userId,
        data.jobId,
        "attachment_added",
        `Uploaded attachment: ${data.fileName}`,
      );

      return {
        attachment: row as JobAttachment,
        userStorageUsedBytes: currentUsed + bytes.byteLength,
      };
    },
  );

export const getAttachmentSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        attachmentId: z.string().uuid(),
        download: z.boolean().optional().default(true),
      })
      .parse(d),
  )
  .handler(
    async ({
      context,
      data,
    }): Promise<{ signedUrl: string; fileName: string; mimeType: string }> => {
      const db = context.supabase as UntypedDb;
      const { data: row, error } = await db
        .from("job_attachments")
        .select("*")
        .eq("id", data.attachmentId)
        .eq("user_id", context.userId)
        .single();
      if (error || !row) throw new Error("Attachment not found.");

      const { data: signed, error: signErr } = await context.supabase.storage
        .from(ATTACHMENT_BUCKET)
        .createSignedUrl(
          row.storage_path,
          120,
          data.download ? { download: row.file_name } : undefined,
        );
      if (signErr || !signed?.signedUrl) throw new Error("Could not generate download link.");

      return {
        signedUrl: signed.signedUrl,
        fileName: row.file_name,
        mimeType: row.mime_type,
      };
    },
  );

export const deleteJobAttachment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ attachmentId: z.string().uuid(), jobId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ context, data }): Promise<{ ok: true; userStorageUsedBytes: number }> => {
    const db = context.supabase as UntypedDb;
    await assertJobOwnedByUser(db, context.userId, data.jobId);
    const { data: row, error } = await db
      .from("job_attachments")
      .select("*")
      .eq("id", data.attachmentId)
      .eq("job_id", data.jobId)
      .eq("user_id", context.userId)
      .single();
    if (error || !row) throw new Error("Attachment not found.");

    await context.supabase.storage
      .from(ATTACHMENT_BUCKET)
      .remove([row.storage_path])
      .catch(() => {});
    const { error: delErr } = await db
      .from("job_attachments")
      .delete()
      .eq("id", data.attachmentId)
      .eq("user_id", context.userId);
    if (delErr) throw new Error(delErr.message);

    await logJobActivity(
      db,
      context.userId,
      data.jobId,
      "attachment_removed",
      `Deleted attachment: ${row.file_name}`,
    );
    const usedBytes = await getUserStorageUsedBytes(db, context.userId);
    return { ok: true, userStorageUsedBytes: usedBytes };
  });

export const scrapeJobUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ url: z.string().trim().min(1).max(2000) }).parse(d))
  .handler(async ({ context, data }): Promise<ScrapedJobDraft> => {
    const db = context.supabase as UntypedDb;
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const { count, error: countErr } = await db
      .from("job_url_fetch_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .gte("created_at", oneHourAgo);

    if (!countErr && (count ?? 0) >= URL_FETCH_RATE_LIMIT_PER_HOUR) {
      throw new Error(
        "Rate limit reached: you can auto-fill up to 15 job URLs per hour. Please enter the job manually or try again later.",
      );
    }

    await db.from("job_url_fetch_logs").insert({ user_id: context.userId });

    const { scrapeJobPostingUrl } = await import("./url-scraper.server");
    return scrapeJobPostingUrl(data.url);
  });
