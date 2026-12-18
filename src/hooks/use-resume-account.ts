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
  const queue = useRef<Promise<void>>(Promise.resolve());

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
        });
        synced.current = new Map(result.unchanged.map((r) => [r.id, JSON.stringify(r)]));
        localStorage.setItem(OWNER_KEY, userId);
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
      if (!id || !readyRef.current) return;
      const plan = planSync(synced.current, optionsRef.current.resumes);
      if (plan.upserts.length === 0 && plan.deletes.length === 0) return;
      setStatus("saving");
      try {
        await pushAccountChanges(id, plan);
        synced.current = plan.next;
        setStatus("saved");
      } catch (error) {
        console.error("Saving resumes failed", error);
        setStatus("error");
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
    await flush();
    // Stop saving before the list is emptied, so the account's resumes are never removed.
    userIdRef.current = null;
    readyRef.current = false;
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Sign-out failed", error);
    localStorage.removeItem(OWNER_KEY);
    const current = optionsRef.current;
    setUser(null);
    current.setResumes([current.makeDefault()]);
    current.onReplaced();
    current.notify("Logged out");
  }, [flush]);

  return { user, status, signOut };
}
