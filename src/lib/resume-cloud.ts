// Pure rules for keeping a visitor's resumes in step with their account, plus the account reads/writes.
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type StoredResume = {
  id: string;
  name?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

/** Whose resumes the browser currently holds: nobody signed in yet, this account, or a different account. */
export type LocalOwner = "guest" | "same" | "other";

/** A resume as the account holds it. The revision goes up by one on every save. */
export type AccountResume = { resume: StoredResume; revision: number };

/** What this browser believes the account holds for one resume. */
export type SyncedEntry = { revision: number; snapshot: string; hash: string };

/** The part of a SyncedEntry that survives a reload. */
export type KnownEntry = { revision: number; hash: string };

/** The same resume changed here and in the account; `theirs` is null when it was deleted there. */
export type ResumeConflict = { id: string; theirs: AccountResume | null };

export type ConflictChoice = "mine" | "theirs" | "both";

export type SyncPlan = { upserts: StoredResume[]; deletes: string[] };

export function hashText(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return `${text.length}:${hash}`;
}

export function syncedEntry(
  resume: StoredResume,
  revision: number,
  fingerprint: (resume: StoredResume) => string,
): SyncedEntry {
  return { revision, snapshot: JSON.stringify(resume), hash: fingerprint(resume) };
}

/** What still has to reach the account. Resumes waiting for a conflict decision are held back. */
export function planSync(
  synced: ReadonlyMap<string, SyncedEntry>,
  resumes: StoredResume[],
  held: ReadonlySet<string> = new Set(),
): SyncPlan {
  const present = new Set<string>();
  const upserts: StoredResume[] = [];
  for (const resume of resumes) {
    present.add(resume.id);
    if (held.has(resume.id)) continue;
    if (synced.get(resume.id)?.snapshot !== JSON.stringify(resume)) upserts.push(resume);
  }
  const deletes = [...synced.keys()].filter((id) => !present.has(id) && !held.has(id));
  return { upserts, deletes };
}

export type ReconcileInput = {
  cloud: AccountResume[];
  local: StoredResume[];
  localOwner: LocalOwner;
  /** True for a resume nobody has edited since it was created from the sample. */
  isPristine: (resume: StoredResume) => boolean;
  /** Makes a renamed copy's id unique. */
  suffix: string;
  /** What this browser last saw the account hold, by resume id. */
  known?: Record<string, KnownEntry>;
  fingerprint?: (resume: StoredResume) => string;
};

export type ReconcileResult = {
  /** The list to show after signing in. */
  resumes: StoredResume[];
  /** What the account holds for each resume shown; anything that differs still needs saving. */
  synced: Map<string, SyncedEntry>;
  /** Resumes changed both here and in the account, for the person to decide. */
  conflicts: ResumeConflict[];
};

/**
 * Decides what a person sees right after signing in.
 * - Another account's leftovers in this browser are never shown or uploaded.
 * - Work done before signing in is added to the account; an untouched sample is not
 *   added to an account that already has resumes, and nothing saved is overwritten.
 * - On this account's own browser copy: an unsaved edit is kept and saved, a change made
 *   on another device is taken, and a resume changed in both places becomes a conflict.
 */
export function reconcileResumes(input: ReconcileInput): ReconcileResult {
  const { cloud, local, localOwner, isPristine, suffix } = input;
  const fingerprint =
    input.fingerprint ?? ((resume: StoredResume) => hashText(JSON.stringify(resume)));
  const known = input.known ?? {};
  const synced = new Map(
    cloud.map((entry) => [entry.resume.id, syncedEntry(entry.resume, entry.revision, fingerprint)]),
  );
  const saved = cloud.map((entry) => entry.resume);
  if (localOwner === "other") return { resumes: saved, synced, conflicts: [] };

  const cloudById = new Map(cloud.map((entry) => [entry.resume.id, entry]));

  if (localOwner === "same") {
    const localById = new Map(local.map((resume) => [resume.id, resume]));
    const conflicts: ResumeConflict[] = [];
    const resumes = cloud.map((entry) => {
      const mine = localById.get(entry.resume.id);
      if (!mine) return entry.resume;
      const before = known[mine.id];
      const mineHash = fingerprint(mine);
      if (mineHash === fingerprint(entry.resume)) return entry.resume;
      const changedHere = !before || before.hash !== mineHash;
      if (!changedHere) return entry.resume;
      const changedThere = !before || before.revision !== entry.revision;
      if (!changedThere) return mine;
      conflicts.push({ id: mine.id, theirs: entry });
      return mine;
    });
    const extra: StoredResume[] = [];
    for (const mine of local) {
      if (cloudById.has(mine.id)) continue;
      const before = known[mine.id];
      if (!before) {
        extra.push(mine); // made here, never reached the account
      } else if (before.hash !== fingerprint(mine)) {
        extra.push(mine); // deleted on another device, but edited here since
        conflicts.push({ id: mine.id, theirs: null });
      }
    }
    return { resumes: [...extra, ...resumes], synced, conflicts };
  }

  const added: StoredResume[] = [];
  for (const resume of local) {
    const existing = cloudById.get(resume.id);
    if (!existing) {
      if (cloud.length > 0 && isPristine(resume)) continue;
      added.push(resume);
      continue;
    }
    if (isPristine(resume) || fingerprint(existing.resume) === fingerprint(resume)) continue;
    added.push({
      ...resume,
      id: `${resume.id}-${suffix}`,
      name: `${resume.name ?? "Resume"} (from this device)`,
    });
  }
  return { resumes: [...added, ...saved], synced, conflicts: [] };
}

export type ResolveInput = {
  resumes: StoredResume[];
  conflict: ResumeConflict;
  choice: ConflictChoice;
  suffix: string;
};

export type ResolveResult = {
  resumes: StoredResume[];
  /** What the account is now known to hold for this id; null means nothing. */
  account: AccountResume | null;
};

/** Applies the person's decision. Saving afterwards writes whatever differs from `account`. */
export function resolveConflict({
  resumes,
  conflict,
  choice,
  suffix,
}: ResolveInput): ResolveResult {
  const { id, theirs } = conflict;
  const mine = resumes.find((resume) => resume.id === id);
  if (choice === "mine" || !mine) {
    return { resumes: mine || !theirs ? resumes : [theirs.resume, ...resumes], account: theirs };
  }
  if (!theirs) {
    // "theirs" of a resume deleted elsewhere: delete it here too.
    return { resumes: resumes.filter((resume) => resume.id !== id), account: null };
  }
  if (choice === "theirs") {
    return { resumes: resumes.map((r) => (r.id === id ? theirs.resume : r)), account: theirs };
  }
  const copy: StoredResume = {
    ...mine,
    id: `${id}-${suffix}`,
    name: `${mine.name ?? "Resume"} (this device)`,
  };
  return {
    resumes: resumes.flatMap((r) => (r.id === id ? [copy, theirs.resume] : [r])),
    account: theirs,
  };
}

// ---- Account reads and writes -------------------------------------------------------------

type Row = { id: string; data: Json; revision: number };

function fromRow(row: Row): AccountResume {
  return {
    resume: { ...(row.data as Record<string, unknown>), id: row.id },
    revision: row.revision,
  };
}

export async function fetchAccountResumes(userId: string): Promise<AccountResume[]> {
  const { data, error } = await supabase
    .from("resumes")
    .select("id, data, revision")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

export async function fetchAccountResume(
  userId: string,
  id: string,
): Promise<AccountResume | null> {
  const { data, error } = await supabase
    .from("resumes")
    .select("id, data, revision")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

export async function fetchAccountRevisions(userId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from("resumes")
    .select("id, revision")
    .eq("user_id", userId)
    .order("id", { ascending: true });
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.id, row.revision]));
}

/**
 * Saves one resume, but only on top of the revision this browser last saw.
 * Returns the new revision, or null when the account's copy changed (or went away) meanwhile.
 */
export async function saveAccountResume(
  userId: string,
  resume: StoredResume,
  baseRevision: number | null,
): Promise<number | null> {
  const fields = {
    name: typeof resume.name === "string" && resume.name ? resume.name : "Untitled resume",
    data: resume as unknown as NonNullable<Json>,
    updated_at: new Date().toISOString(),
  };
  if (baseRevision === null) {
    const { error } = await supabase
      .from("resumes")
      .insert({ ...fields, user_id: userId, id: resume.id, revision: 1 });
    if (!error) return 1;
    if (error.code === "23505") return null;
    throw error;
  }
  const { data, error } = await supabase
    .from("resumes")
    .update({ ...fields, revision: baseRevision + 1 })
    .eq("user_id", userId)
    .eq("id", resume.id)
    .eq("revision", baseRevision)
    .select("id");
  if (error) throw error;
  return data && data.length > 0 ? baseRevision + 1 : null;
}

/** Deletes one resume unless it changed in the account since this browser last saw it. */
export async function removeAccountResume(
  userId: string,
  id: string,
  baseRevision: number,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("resumes")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .eq("revision", baseRevision)
    .select("id");
  if (error) throw error;
  return Boolean(data && data.length > 0);
}
