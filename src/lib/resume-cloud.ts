// Pure rules for keeping a visitor's resumes in step with their account, plus the account reads/writes.
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type StoredResume = { id: string; name?: string; updatedAt?: string; [key: string]: unknown };

/** Whose resumes the browser currently holds: nobody signed in yet, this account, or a different account. */
export type LocalOwner = "guest" | "same" | "other";

export type SyncPlan = {
  upserts: StoredResume[];
  deletes: string[];
  next: Map<string, string>;
};

/** Compares what the account last received with the current list. */
export function planSync(synced: Map<string, string>, resumes: StoredResume[]): SyncPlan {
  const next = new Map<string, string>();
  const upserts: StoredResume[] = [];
  for (const resume of resumes) {
    const snapshot = JSON.stringify(resume);
    next.set(resume.id, snapshot);
    if (synced.get(resume.id) !== snapshot) upserts.push(resume);
  }
  const deletes = [...synced.keys()].filter((id) => !next.has(id));
  return { upserts, deletes, next };
}

function time(resume: StoredResume): number {
  const parsed = Date.parse(resume.updatedAt ?? "");
  return Number.isNaN(parsed) ? 0 : parsed;
}

export type ReconcileInput = {
  cloud: StoredResume[];
  local: StoredResume[];
  localOwner: LocalOwner;
  /** True for a resume nobody has edited since it was created from the sample. */
  isPristine: (resume: StoredResume) => boolean;
  /** Makes a renamed copy's id unique. */
  suffix: string;
  /** Ids this browser knows reached the account; one missing from the account was deleted elsewhere. */
  syncedIds?: string[];
};

export type ReconcileResult = {
  /** The list to show after signing in. */
  resumes: StoredResume[];
  /** Resumes shown exactly as the account holds them; everything else still needs saving. */
  unchanged: StoredResume[];
};

/**
 * Decides what a person sees right after signing in.
 * - Another account's leftovers in this browser are never shown or uploaded.
 * - This account's own browser copy keeps an edit that is newer than the saved one.
 * - Work done before signing in is added to the account; an untouched sample is not
 *   added to an account that already has resumes, and nothing saved is overwritten.
 */
export function reconcileResumes(input: ReconcileInput): ReconcileResult {
  const { cloud, local, localOwner, isPristine, suffix } = input;
  if (localOwner === "other") return { resumes: cloud, unchanged: cloud };

  const cloudById = new Map(cloud.map((resume) => [resume.id, resume]));

  if (localOwner === "same") {
    if (cloud.length === 0) return { resumes: local, unchanged: [] };
    const localById = new Map(local.map((resume) => [resume.id, resume]));
    const unchanged: StoredResume[] = [];
    const resumes = cloud.map((saved) => {
      const mine = localById.get(saved.id);
      if (mine && time(mine) > time(saved)) return mine;
      unchanged.push(saved);
      return saved;
    });
    // A resume made here that never reached the account is kept and saved now.
    const known = new Set(input.syncedIds ?? []);
    const unsaved = local.filter((resume) => !cloudById.has(resume.id) && !known.has(resume.id));
    return { resumes: [...unsaved, ...resumes], unchanged };
  }

  const added: StoredResume[] = [];
  for (const resume of local) {
    const saved = cloudById.get(resume.id);
    if (!saved) {
      if (cloud.length > 0 && isPristine(resume)) continue;
      added.push(resume);
      continue;
    }
    if (isPristine(resume) || JSON.stringify(saved) === JSON.stringify(resume)) continue;
    added.push({
      ...resume,
      id: `${resume.id}-${suffix}`,
      name: `${resume.name ?? "Resume"} (from this device)`,
    });
  }
  return { resumes: [...added, ...cloud], unchanged: cloud };
}

export async function fetchAccountResumes(userId: string): Promise<StoredResume[]> {
  const { data, error } = await supabase
    .from("resumes")
    .select("id, data")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({ ...(row.data as Record<string, unknown>), id: row.id }));
}

export async function pushAccountChanges(userId: string, plan: SyncPlan): Promise<void> {
  if (plan.upserts.length > 0) {
    const { error } = await supabase.from("resumes").upsert(
      plan.upserts.map((resume) => ({
        user_id: userId,
        id: resume.id,
        name: typeof resume.name === "string" && resume.name ? resume.name : "Untitled resume",
        data: resume as unknown as NonNullable<Json>,
        updated_at: time(resume) ? new Date(time(resume)).toISOString() : new Date().toISOString(),
      })),
      { onConflict: "user_id,id" },
    );
    if (error) throw error;
  }
  if (plan.deletes.length > 0) {
    const { error } = await supabase
      .from("resumes")
      .delete()
      .eq("user_id", userId)
      .in("id", plan.deletes);
    if (error) throw error;
  }
}
