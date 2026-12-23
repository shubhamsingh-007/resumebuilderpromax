import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import {
  hashText,
  planSync,
  reconcileResumes,
  resolveConflict,
  syncedEntry,
  type AccountResume,
  type KnownEntry,
  type StoredResume,
} from "@/lib/resume-cloud";

const resume = (id: string, name: string): StoredResume => ({ id, name });
const saved = (id: string, name: string, revision = 1): AccountResume => ({
  resume: resume(id, name),
  revision,
});
const fingerprint = (r: StoredResume) => hashText(JSON.stringify(r));
const knownAs = (r: StoredResume, revision = 1): KnownEntry => ({ revision, hash: fingerprint(r) });
const never = () => false;
const names = (list: StoredResume[]) => list.map((r) => r.name);

describe("saving resumes to an account", () => {
  it("saves only resumes that changed, removes deleted ones and holds back conflicts", () => {
    const a = resume("a", "A");
    const b = resume("b", "B");
    const held = resume("h", "H");
    const synced = new Map(
      [a, b, held].map((r) => [r.id, syncedEntry(r, 1, fingerprint)] as const),
    );
    const now = [{ ...a, name: "A2" }, resume("c", "C"), { ...held, name: "H2" }];
    expect(planSync(synced, now, new Set(["h"]))).toEqual({
      upserts: [now[0], now[1]],
      deletes: ["b"],
    });
    expect(planSync(synced, [a, b, held])).toEqual({ upserts: [], deletes: [] });
  });
});

describe("signing in", () => {
  it("adds work done before signing in to the account's resumes", () => {
    const result = reconcileResumes({
      cloud: [saved("saved", "Saved")],
      local: [resume("draft", "Draft")],
      localOwner: "guest",
      isPristine: never,
      suffix: "x",
    });
    expect(result.resumes.map((r) => r.id)).toEqual(["draft", "saved"]);
    expect([...result.synced.keys()]).toEqual(["saved"]);
  });

  it("keeps the untouched sample for a brand-new account only", () => {
    const sample = resume("sample", "Sample");
    const pristine = () => true;
    const fresh = reconcileResumes({
      cloud: [],
      local: [sample],
      localOwner: "guest",
      isPristine: pristine,
      suffix: "x",
    });
    expect(fresh.resumes).toEqual([sample]);
    const existing = reconcileResumes({
      cloud: [saved("saved", "Saved")],
      local: [sample],
      localOwner: "guest",
      isPristine: pristine,
      suffix: "x",
    });
    expect(existing.resumes.map((r) => r.id)).toEqual(["saved"]);
  });

  it("never overwrites a saved resume with a different draft of the same id", () => {
    const result = reconcileResumes({
      cloud: [saved("r1", "Saved")],
      local: [resume("r1", "Edited offline")],
      localOwner: "guest",
      isPristine: never,
      suffix: "x",
    });
    expect(result.resumes.map((r) => [r.id, r.name])).toEqual([
      ["r1-x", "Edited offline (from this device)"],
      ["r1", "Saved"],
    ]);
  });

  it("never shows or uploads another account's resumes left in the browser", () => {
    const result = reconcileResumes({
      cloud: [saved("mine", "Mine")],
      local: [resume("theirs", "Theirs")],
      localOwner: "other",
      isPristine: never,
      suffix: "x",
    });
    expect(names(result.resumes)).toEqual(["Mine"]);
  });
});

describe("the same account on more than one device", () => {
  const base = resume("r1", "Original");
  const run = (cloud: AccountResume[], local: StoredResume[], known: Record<string, KnownEntry>) =>
    reconcileResumes({ cloud, local, localOwner: "same", isPristine: never, suffix: "x", known });

  it("takes a change made on another device when nothing changed here", () => {
    const result = run([saved("r1", "Changed there", 2)], [base], { r1: knownAs(base) });
    expect(names(result.resumes)).toEqual(["Changed there"]);
    expect(result.conflicts).toEqual([]);
  });

  it("keeps an unsaved change made here when the account has not changed", () => {
    const result = run([saved("r1", "Original")], [resume("r1", "Changed here")], {
      r1: knownAs(base),
    });
    expect(names(result.resumes)).toEqual(["Changed here"]);
    expect(result.conflicts).toEqual([]);
    expect(planSync(result.synced, result.resumes).upserts.map((r) => r.id)).toEqual(["r1"]);
  });

  it("asks the person when a resume changed in both places", () => {
    const theirs = saved("r1", "Changed there", 2);
    const result = run([theirs], [resume("r1", "Changed here")], { r1: knownAs(base) });
    expect(result.conflicts).toEqual([{ id: "r1", theirs }]);
    expect(names(result.resumes)).toEqual(["Changed here"]);
  });

  it("keeps a resume made here that never reached the account", () => {
    const result = run([saved("r1", "Original")], [resume("fresh", "Made offline"), base], {
      r1: knownAs(base),
    });
    expect(result.resumes.map((r) => r.id)).toEqual(["fresh", "r1"]);
  });

  it("drops a resume deleted on another device, unless it was edited here since", () => {
    const gone = resume("gone", "Gone");
    const known = { r1: knownAs(base), gone: knownAs(gone) };
    expect(run([saved("r1", "Original")], [base, gone], known).resumes.map((r) => r.id)).toEqual([
      "r1",
    ]);
    const edited = run([saved("r1", "Original")], [base, { ...gone, name: "Edited" }], known);
    expect(edited.resumes.map((r) => r.id)).toEqual(["gone", "r1"]);
    expect(edited.conflicts).toEqual([{ id: "gone", theirs: null }]);
  });
});

describe("choosing a version", () => {
  const mine = resume("r1", "Mine");
  const theirs = saved("r1", "Theirs", 4);
  const others = resume("r2", "Other");
  const pick = (choice: "mine" | "theirs" | "both", account: AccountResume | null = theirs) =>
    resolveConflict({
      resumes: [mine, others],
      conflict: { id: "r1", theirs: account },
      choice,
      suffix: "x",
    });

  it("keeps this device's version and saves it over the account's", () => {
    const result = pick("mine");
    expect(names(result.resumes)).toEqual(["Mine", "Other"]);
    expect(result.account).toEqual(theirs);
  });

  it("keeps the other device's version", () => {
    expect(names(pick("theirs").resumes)).toEqual(["Theirs", "Other"]);
  });

  it("keeps both, with this device's version as a separate copy", () => {
    const result = pick("both");
    expect(result.resumes.map((r) => [r.id, r.name])).toEqual([
      ["r1-x", "Mine (this device)"],
      ["r1", "Theirs"],
      ["r2", "Other"],
    ]);
  });

  it("handles a resume that was deleted on the other device", () => {
    const kept = pick("mine", null);
    expect(names(kept.resumes)).toEqual(["Mine", "Other"]);
    expect(kept.account).toBeNull();
    expect(names(pick("theirs", null).resumes)).toEqual(["Other"]);
  });
});
