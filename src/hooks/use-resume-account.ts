import { useCallback, useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import {
  fetchAccountResumes,
  planSync,
  pushAccountChanges,
  reconcileResumes,
  type LocalOwner,
  type StoredResume,
} from "@/lib/resume-cloud";

const OWNER_KEY = "resumeflow_account_owner";
const SYNCED_KEY = "resumeflow_account_synced";

function readSyncedIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SYNCED_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export type AccountUser = { id: string; email: string; name: string };
export type AccountStatus = "guest" | "loading" | "saving" | "saved" | "error";

type Options = {
  resumes: StoredResume[];
  setResumes: (next: StoredResume[]) => void;
  normalize: (resume: StoredResume) => StoredResume;
  isPristine: (resume: StoredResume) => boolean;
  makeDefault: () => StoredResume;
  /** Called after the whole list was swapped, so the editor can drop its undo steps. */
  onReplaced: () => void;
  notify: (message: string) => void;
};

/** Signs people in and keeps the resume list saved to their account while they are signed in. */
export function useResumeAccount(options: Options) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<AccountStatus>("guest");

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const userIdRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const synced = useRef(new Map<string, string>());
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));

  const rememberSynced = () => {
    localStorage.setItem(SYNCED_KEY, JSON.stringify([...synced.current.keys()]));
  };

  /**
   * Ends an account's hold on the list in this browser. The list is emptied only when
   * everything in it is safely in the account; otherwise it stays here, still marked as theirs.
   */
  const release = (ownerId: string, everythingSaved: boolean) => {
    const current = optionsRef.current;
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
  };

  const userId = user?.id ?? null;

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user;
      setUser((prev) => {
        if ((prev?.id ?? null) === (next?.id ?? null)) return prev;
        return next ? { id: next.id, email: next.email ?? "", name: "" } : null;
      });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const previous = userIdRef.current;
    if (!userId && previous) {
      // Signed out from another tab or by an expired session.
      const plan = planSync(synced.current, optionsRef.current.resumes);
      release(previous, readyRef.current && plan.upserts.length === 0 && plan.deletes.length === 0);
    }
    userIdRef.current = userId;
    readyRef.current = false;
    setReady(false);
    if (!userId) {
      setStatus("guest");
      return;
    }
    let cancelled = false;
    setStatus("loading");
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
        const cloud = (await fetchAccountResumes(userId)).map(current.normalize);
        if (cancelled) return;
        const owner = localStorage.getItem(OWNER_KEY);
        const localOwner: LocalOwner = owner === null ? "guest" : owner === userId ? "same" : "other";
        const result = reconcileResumes({
          cloud,
          local: optionsRef.current.resumes,
          localOwner,
          isPristine: current.isPristine,
          suffix: Date.now().toString(36),
          syncedIds: readSyncedIds(),
        });
        synced.current = new Map(result.unchanged.map((r) => [r.id, JSON.stringify(r)]));
        localStorage.setItem(OWNER_KEY, userId);
        rememberSynced();
        current.setResumes(result.resumes.length > 0 ? result.resumes : [current.makeDefault()]);
        current.onReplaced();
        readyRef.current = true;
        setReady(true);
        setStatus("saved");
      } catch (error) {
        if (cancelled) return;
        console.error("Loading saved resumes failed", error);
        setStatus("error");
        optionsRef.current.notify("Couldn't load your saved resumes. Please reload the page.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const flush = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const id = userIdRef.current;
      if (!id || !readyRef.current) return false;
      const plan = planSync(synced.current, optionsRef.current.resumes);
      if (plan.upserts.length === 0 && plan.deletes.length === 0) return true;
      setStatus("saving");
      try {
        await pushAccountChanges(id, plan);
        synced.current = plan.next;
        rememberSynced();
        setStatus("saved");
        return true;
      } catch (error) {
        console.error("Saving resumes failed", error);
        setStatus("error");
        return false;
      }
    });
    return queue.current;
  }, []);

  const { resumes } = options;
  useEffect(() => {
    if (!userId || !ready) return;
    const timer = setTimeout(() => void flush(), 800);
    return () => clearTimeout(timer);
  }, [resumes, userId, ready, flush]);

  const signOut = useCallback(async () => {
    const ownerId = userIdRef.current;
    const everythingSaved = await flush();
    // Stop saving before the list is emptied, so the account's resumes are never removed.
    userIdRef.current = null;
    readyRef.current = false;
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Sign-out failed", error);
    setUser(null);
    if (ownerId) release(ownerId, everythingSaved);
    if (everythingSaved) optionsRef.current.notify("Logged out");
  }, [flush]);

  return { user, status, signOut };
}
