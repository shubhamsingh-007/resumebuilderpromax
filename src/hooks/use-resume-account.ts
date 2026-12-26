import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import {
  isValidAppAccentId,
  resetAppAccentToDefault,
  setLocalAppAccent,
  type AppAccentId,
} from "@/lib/app-accent";
import {
  clearDevTestAccountData,
  DEV_AUTH_EVENT,
  getDevTestUser,
  isDevTestUserId,
  signOutDevTestUser,
  updateDevTestUserName,
} from "@/lib/dev-test-auth";
import { consumeOAuthSignInStarted } from "@/lib/pending-download";
import { trackEvent } from "@/lib/telemetry";
import {
  fetchAccountResume,
  fetchAccountResumes,
  fetchAccountRevisions,
  hashText,
  planSync,
  reconcileResumes,
  removeAccountResume,
  resolveConflict,
  saveAccountResume,
  syncedEntry,
  type AccountResume,
  type ConflictChoice,
  type KnownEntry,
  type LocalOwner,
  type ResumeConflict,
  type StoredResume,
  type SyncedEntry,
} from "@/lib/resume-cloud";

const OWNER_KEY = "resumeflow_account_owner";
const SYNCED_KEY = "resumeflow_account_synced";
const PLAN_SYNC_DELAY_MS = 400;
const SAVE_DELAY_MS = 800;
const RETRY_DELAY_MS = 15_000;
const REFRESH_GAP_MS = 5_000;

export type AccountUser = {
  id: string;
  email: string;
  name: string;
  provider?: string;
  providers?: string[];
  createdAt?: string;
  isDevTest?: boolean;
  appAccent?: AppAccentId;
};

export function accountUserFromSupabase(raw: User, existingName = ""): AccountUser {
  const appMeta = (raw.app_metadata ?? {}) as Record<string, unknown>;
  const userMeta = (raw.user_metadata ?? {}) as Record<string, unknown>;
  const rawProviders = Array.isArray(appMeta["providers"])
    ? appMeta["providers"].filter((p): p is string => typeof p === "string")
    : [];
  const identityProviders = Array.isArray(raw.identities)
    ? raw.identities
        .map((identity) => identity.provider)
        .filter((p): p is string => typeof p === "string")
    : [];
  const providers = [...new Set([...rawProviders, ...identityProviders])];
  const provider =
    typeof appMeta["provider"] === "string" ? appMeta["provider"] : (providers[0] ?? "email");

  const metaName =
    (typeof userMeta["display_name"] === "string" && userMeta["display_name"].trim()) ||
    (typeof userMeta["full_name"] === "string" && userMeta["full_name"].trim()) ||
    (typeof userMeta["name"] === "string" && userMeta["name"].trim()) ||
    "";

  const appAccent = isValidAppAccentId(userMeta["app_accent"]) ? userMeta["app_accent"] : undefined;

  return {
    id: raw.id,
    email: raw.email ?? "",
    name: existingName || metaName,
    provider,
    providers: providers.length > 0 ? providers : [provider],
    createdAt: raw.created_at,
    isDevTest: false,
    ...(appAccent ? { appAccent } : {}),
  };
}

export type AccountStatus =
  "guest" | "loading" | "pending" | "saving" | "saved" | "offline" | "error" | "conflict";

type ResumeUpdate = StoredResume[] | ((previous: StoredResume[]) => StoredResume[]);

type Options = {
  resumes: StoredResume[];
  setResumes: (next: ResumeUpdate) => void;
  normalize: (resume: StoredResume) => StoredResume;
  isPristine: (resume: StoredResume) => boolean;
  /** The empty resume a first-time visitor holds before making one; it is never saved to the account. */
  isPlaceholder: (resume: StoredResume) => boolean;
  makeDefault: () => StoredResume;
  /** Called after resumes were swapped for other versions, so the editor can drop its undo steps. */
  onReplaced: () => void;
  notify: (message: string) => void;
};

function readKnown(): Record<string, KnownEntry> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SYNCED_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const known: Record<string, KnownEntry> = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value !== "object" || value === null) continue;
      const { revision, hash } = value as Partial<KnownEntry>;
      if (typeof revision === "number" && typeof hash === "string") known[id] = { revision, hash };
    }
    return known;
  } catch {
    return {};
  }
}

/** Signs people in and keeps the resume list saved to their account while they are signed in. */
export function useResumeAccount(options: Options) {
  const [user, setUser] = useState<AccountUser | null>(() => getDevTestUser());
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<"idle" | "saving" | "error">("idle");
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [conflicts, setConflicts] = useState<ResumeConflict[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const userIdRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const synced = useRef(new Map<string, SyncedEntry>());
  const conflictsRef = useRef<ResumeConflict[]>([]);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const lastRefresh = useRef(0);

  const userId = user?.id ?? null;
  const userAppAccent = user?.appAccent;
  const userIsDevTest = user?.isDevTest;

  const fingerprint = useCallback(
    (resume: StoredResume) => hashText(JSON.stringify(optionsRef.current.normalize(resume))),
    [],
  );

  const remember = useCallback(() => {
    const known: Record<string, KnownEntry> = {};
    for (const [id, entry] of synced.current)
      known[id] = { revision: entry.revision, hash: entry.hash };
    localStorage.setItem(SYNCED_KEY, JSON.stringify(known));
  }, []);

  const setAccountCopy = useCallback(
    (id: string, account: AccountResume | null) => {
      if (account)
        synced.current.set(id, syncedEntry(account.resume, account.revision, fingerprint));
      else synced.current.delete(id);
    },
    [fingerprint],
  );

  const writeConflicts = useCallback((next: ResumeConflict[]) => {
    conflictsRef.current = next;
    setConflicts(next);
  }, []);

  const addConflict = useCallback(
    (conflict: ResumeConflict) => {
      writeConflicts([...conflictsRef.current.filter((c) => c.id !== conflict.id), conflict]);
    },
    [writeConflicts],
  );

  const currentPlan = useCallback(
    () =>
      planSync(
        synced.current,
        optionsRef.current.resumes.filter((r) => !optionsRef.current.isPlaceholder(r)),
        new Set(conflictsRef.current.map((c) => c.id)),
      ),
    [],
  );

  const updatePending = useCallback(() => {
    const plan = currentPlan();
    const ids = [...plan.upserts.map((r) => r.id), ...plan.deletes];
    setPendingIds((prev) => (prev.join("\n") === ids.join("\n") ? prev : ids));
    return plan;
  }, [currentPlan]);

  /**
   * Ends an account's hold on the list in this browser. The list is emptied only when
   * everything in it is safely in the account; otherwise it stays here, still marked as theirs.
   */
  const release = useCallback(
    (ownerId: string, everythingSaved: boolean) => {
      const current = optionsRef.current;
      writeConflicts([]);
      setPendingIds([]);
      setPhase("idle");
      if (!everythingSaved) {
        if (localStorage.getItem(OWNER_KEY) !== null || synced.current.size > 0) {
          localStorage.setItem(OWNER_KEY, ownerId);
        }
        current.notify("Some changes weren't saved to your account. They stay in this browser.");
        return;
      }
      localStorage.removeItem(OWNER_KEY);
      localStorage.removeItem(SYNCED_KEY);
      synced.current = new Map();
      current.setResumes([current.makeDefault()]);
      current.onReplaced();
    },
    [writeConflicts],
  );

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user;
      if (next) {
        signOutDevTestUser();
        const pendingOAuth = consumeOAuthSignInStarted();
        if (pendingOAuth) {
          trackEvent("auth_completed", {
            method: pendingOAuth === "linkedin_oidc" ? "linkedin" : "google",
            action: "oauth",
          });
        }
        setUser((prev) => accountUserFromSupabase(next, prev?.id === next.id ? prev.name : ""));
        return;
      }
      setUser((prev) => {
        if (prev && isDevTestUserId(prev.id)) return prev;
        return getDevTestUser();
      });
    });
    const onDevAuthChange = () => {
      setUser((prev) => {
        if (prev && !isDevTestUserId(prev.id)) return prev;
        return getDevTestUser();
      });
    };
    window.addEventListener(DEV_AUTH_EVENT, onDevAuthChange);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener(DEV_AUTH_EVENT, onDevAuthChange);
    };
  }, []);

  useEffect(() => {
    if (userId && !userIsDevTest && userAppAccent) {
      setLocalAppAccent(userAppAccent);
    }
  }, [userId, userAppAccent, userIsDevTest]);

  useEffect(() => {
    const previous = userIdRef.current;
    if (!userId && previous && !isDevTestUserId(previous)) {
      // Signed out from another tab or by an expired session.
      resetAppAccentToDefault();
      const plan = currentPlan();
      const clean = plan.upserts.length === 0 && plan.deletes.length === 0;
      release(previous, readyRef.current && clean && conflictsRef.current.length === 0);
    }
    userIdRef.current = userId;
    readyRef.current = false;
    setReady(false);
    if (!userId || isDevTestUserId(userId)) {
      setLoading(false);
      setPhase("idle");
      setPendingIds([]);
      writeConflicts([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        const name = data?.display_name ?? "";
        if (cancelled || !name) return;
        setUser((prev) => (prev && prev.id === userId ? { ...prev, name } : prev));
      });
    void (async () => {
      try {
        const current = optionsRef.current;
        const cloud = (await fetchAccountResumes(userId)).map((entry) => ({
          revision: entry.revision,
          resume: current.normalize(entry.resume),
        }));
        if (cancelled) return;
        const owner = localStorage.getItem(OWNER_KEY);
        const localOwner: LocalOwner =
          owner === null ? "guest" : owner === userId ? "same" : "other";
        const result = reconcileResumes({
          cloud,
          local: optionsRef.current.resumes,
          localOwner,
          isPristine: current.isPristine,
          suffix: Date.now().toString(36),
          known: localOwner === "same" ? readKnown() : {},
          fingerprint,
        });
        synced.current = result.synced;
        writeConflicts(result.conflicts);
        localStorage.setItem(OWNER_KEY, userId);
        remember();
        current.setResumes(result.resumes.length > 0 ? result.resumes : [current.makeDefault()]);
        current.onReplaced();
        readyRef.current = true;
        setReady(true);
        setPhase("idle");
      } catch (error) {
        if (cancelled) return;
        console.error("Loading saved resumes failed", error);
        setPhase("error");
        optionsRef.current.notify("Couldn't load your saved resumes. Please reload the page.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, currentPlan, release, writeConflicts, fingerprint, remember]);

  /** Saves what is waiting. Resolves true when the account holds everything except open conflicts. */
  const flush = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const id = userIdRef.current;
      if (!id || !readyRef.current) return false;
      const plan = currentPlan();
      if (plan.upserts.length === 0 && plan.deletes.length === 0) {
        setPhase("idle");
        return true;
      }
      setPhase("saving");
      try {
        for (const resume of plan.upserts) {
          const revision = await saveAccountResume(
            id,
            resume,
            synced.current.get(resume.id)?.revision ?? null,
          );
          if (revision !== null) {
            synced.current.set(resume.id, syncedEntry(resume, revision, fingerprint));
            continue;
          }
          // The account's copy changed on another device since this browser last saw it.
          const theirs = await fetchAccountResume(id, resume.id);
          addConflict({
            id: resume.id,
            theirs: theirs && {
              revision: theirs.revision,
              resume: optionsRef.current.normalize(theirs.resume),
            },
          });
        }
        for (const resumeId of plan.deletes) {
          const entry = synced.current.get(resumeId);
          if (!entry) continue;
          if (await removeAccountResume(id, resumeId, entry.revision)) {
            synced.current.delete(resumeId);
            continue;
          }
          // Not deleted: it changed on another device, so that version comes back instead.
          const theirs = await fetchAccountResume(id, resumeId);
          if (!theirs) {
            synced.current.delete(resumeId);
            continue;
          }
          const restored = optionsRef.current.normalize(theirs.resume);
          setAccountCopy(resumeId, { resume: restored, revision: theirs.revision });
          optionsRef.current.setResumes((prev) =>
            prev.some((r) => r.id === resumeId) ? prev : [restored, ...prev],
          );
          optionsRef.current.notify(
            "A resume you deleted was changed on another device, so it was kept.",
          );
        }
        remember();
        setPhase("idle");
        return true;
      } catch (error) {
        console.error("Saving resumes failed", error);
        remember();
        setPhase("error");
        return false;
      } finally {
        updatePending();
      }
    });
    return queue.current;
  }, [currentPlan, fingerprint, addConflict, setAccountCopy, remember, updatePending]);

  /** Brings in changes made on other devices to resumes that have nothing waiting here. */
  const refresh = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const id = userIdRef.current;
      if (!id || !readyRef.current) return false;
      if (Date.now() - lastRefresh.current < REFRESH_GAP_MS) return true;
      lastRefresh.current = Date.now();
      try {
        const revisions = await fetchAccountRevisions(id);
        const untouched = (resumeId: string) => {
          const plan = currentPlan();
          return (
            !conflictsRef.current.some((c) => c.id === resumeId) &&
            !plan.deletes.includes(resumeId) &&
            !plan.upserts.some((r) => r.id === resumeId)
          );
        };
        let replaced = false;
        for (const [resumeId, revision] of revisions) {
          const entry = synced.current.get(resumeId);
          if (entry?.revision === revision) continue;
          const isLocal = optionsRef.current.resumes.some((r) => r.id === resumeId);
          if (entry ? !untouched(resumeId) : isLocal) continue;
          const theirs = await fetchAccountResume(id, resumeId);
          if (!theirs || (entry && !untouched(resumeId))) continue;
          const incoming = optionsRef.current.normalize(theirs.resume);
          setAccountCopy(resumeId, { resume: incoming, revision: theirs.revision });
          optionsRef.current.setResumes((prev) =>
            prev.some((r) => r.id === resumeId)
              ? prev.map((r) => (r.id === resumeId ? incoming : r))
              : [incoming, ...prev],
          );
          replaced = true;
        }
        for (const resumeId of [...synced.current.keys()]) {
          if (revisions.has(resumeId) || !untouched(resumeId)) continue;
          synced.current.delete(resumeId);
          optionsRef.current.setResumes((prev) => {
            const rest = prev.filter((r) => r.id !== resumeId);
            return rest.length > 0 ? rest : [optionsRef.current.makeDefault()];
          });
          replaced = true;
        }
        if (replaced) {
          remember();
          optionsRef.current.onReplaced();
          optionsRef.current.notify("Updated with changes from another device");
        }
        return true;
      } catch (error) {
        console.error("Checking for changes from other devices failed", error);
        return false;
      }
    });
    return queue.current;
  }, [currentPlan, setAccountCopy, remember]);

  const { resumes } = options;
  useEffect(() => {
    if (!userId || !ready) return;
    // A conflicted resume the person deleted here is settled: nothing of theirs is left to keep.
    const gone = conflictsRef.current.filter((c) => !resumes.some((r) => r.id === c.id));
    if (gone.length > 0) {
      // The account's version was never chosen against, so it comes back instead of being deleted.
      const kept = gone.flatMap((conflict) => (conflict.theirs ? [conflict.theirs] : []));
      for (const conflict of gone) setAccountCopy(conflict.id, conflict.theirs);
      remember();
      writeConflicts(conflictsRef.current.filter((c) => !gone.includes(c)));
      if (kept.length > 0) {
        optionsRef.current.setResumes((prev) => [
          ...kept.map((entry) => entry.resume).filter((r) => !prev.some((p) => p.id === r.id)),
          ...prev,
        ]);
        optionsRef.current.notify(
          "A resume you deleted was changed on another device, so it was kept.",
        );
        return;
      }
    }
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    const planTimer = setTimeout(() => {
      const plan = updatePending();
      if (plan.upserts.length === 0 && plan.deletes.length === 0) return;
      saveTimer = setTimeout(() => void flush(), Math.max(0, SAVE_DELAY_MS - PLAN_SYNC_DELAY_MS));
    }, PLAN_SYNC_DELAY_MS);
    return () => {
      clearTimeout(planTimer);
      if (saveTimer !== null) clearTimeout(saveTimer);
    };
  }, [
    resumes,
    conflicts,
    userId,
    ready,
    flush,
    setAccountCopy,
    remember,
    writeConflicts,
    updatePending,
  ]);

  useEffect(() => {
    if (!userId || !ready || phase !== "error") return;
    const timer = setTimeout(() => void flush(), RETRY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [phase, userId, ready, flush]);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      void flush();
      void refresh();
    };
    const goOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [flush, refresh]);

  const resolve = useCallback(
    (id: string, choice: ConflictChoice) => {
      const conflict = conflictsRef.current.find((c) => c.id === id);
      if (!conflict) return;
      const current = optionsRef.current;
      const result = resolveConflict({
        resumes: current.resumes,
        conflict,
        choice,
        suffix: Date.now().toString(36),
      });
      setAccountCopy(id, result.account);
      remember();
      writeConflicts(conflictsRef.current.filter((c) => c.id !== id));
      if (result.resumes !== current.resumes) {
        current.setResumes(result.resumes.length > 0 ? result.resumes : [current.makeDefault()]);
        current.onReplaced();
      }
    },
    [setAccountCopy, remember, writeConflicts],
  );

  const updateDisplayName = useCallback(async (nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) throw new Error("Please enter a name.");
    const id = userIdRef.current;
    if (!id) throw new Error("You are not signed in.");

    if (isDevTestUserId(id)) {
      const saved = updateDevTestUserName(trimmed);
      setUser((prev) => (prev ? { ...prev, name: saved } : prev));
      optionsRef.current.notify("Account name updated");
      return;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id, display_name: trimmed }, { onConflict: "id" });
    if (profileError) throw new Error(profileError.message);

    const { error: authError } = await supabase.auth.updateUser({
      data: { display_name: trimmed },
    });
    if (authError) throw new Error(authError.message);

    setUser((prev) => (prev && prev.id === id ? { ...prev, name: trimmed } : prev));
    optionsRef.current.notify("Account name updated");
  }, []);

  const signOut = useCallback(async () => {
    const ownerId = userIdRef.current;
    resetAppAccentToDefault();
    if (isDevTestUserId(ownerId)) {
      userIdRef.current = null;
      readyRef.current = false;
      signOutDevTestUser();
      setUser(null);
      optionsRef.current.notify("Logged out");
      return;
    }
    const everythingSaved = (await flush()) && conflictsRef.current.length === 0;
    // Stop saving before the list is emptied, so the account's resumes are never removed.
    userIdRef.current = null;
    readyRef.current = false;
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Sign-out failed", error);
    setUser(null);
    if (ownerId) release(ownerId, everythingSaved);
    if (everythingSaved) optionsRef.current.notify("Logged out");
  }, [flush, release]);

  const completeAccountDeletion = useCallback(async () => {
    const ownerId = userIdRef.current;
    userIdRef.current = null;
    readyRef.current = false;
    resetAppAccentToDefault();
    if (isDevTestUserId(ownerId)) {
      clearDevTestAccountData();
      setUser(null);
      optionsRef.current.notify("Dev test account data cleared");
      return;
    }
    writeConflicts([]);
    setPendingIds([]);
    setPhase("idle");
    localStorage.removeItem(OWNER_KEY);
    localStorage.removeItem(SYNCED_KEY);
    synced.current = new Map();
    await supabase.auth.signOut().catch(() => {});
    setUser(null);
    const current = optionsRef.current;
    current.setResumes([current.makeDefault()]);
    current.onReplaced();
    current.notify("Your account has been deleted.");
  }, [writeConflicts]);

  const status: AccountStatus = !user
    ? "guest"
    : loading
      ? "loading"
      : conflicts.length > 0
        ? "conflict"
        : phase === "saving"
          ? "saving"
          : pendingIds.length === 0 && phase === "idle"
            ? "saved"
            : !online
              ? "offline"
              : phase === "error"
                ? "error"
                : "pending";

  const waitingIds = useMemo(() => new Set(pendingIds), [pendingIds]);

  return {
    user,
    status,
    signOut,
    updateDisplayName,
    completeAccountDeletion,
    conflicts,
    resolveConflict: resolve,
    waitingIds,
  };
}
