import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { planSync, reconcileResumes, type StoredResume } from "@/lib/resume-cloud";

const resume = (id: string, name: string, updatedAt = "2026-01-01T00:00:00.000Z"): StoredResume => ({
  id,
  name,
  updatedAt,
});
const never = () => false;
const snapshot = (list: StoredResume[]) => new Map(list.map((r) => [r.id, JSON.stringify(r)]));

describe("saving resumes to an account", () => {
  it("saves only resumes that changed and removes deleted ones", () => {
    const a = resume("a", "A");
    const b = resume("b", "B");
    const plan = planSync(snapshot([a, b]), [{ ...a, name: "A2" }, resume("c", "C")]);
    expect(plan.upserts.map((r) => r.id)).toEqual(["a", "c"]);
    expect(plan.deletes).toEqual(["b"]);
    expect(planSync(plan.next, [{ ...a, name: "A2" }, resume("c", "C")])).toMatchObject({
      upserts: [],
      deletes: [],
    });
  });
});

describe("signing in", () => {
  it("adds work done before signing in to the account's resumes", () => {
    const cloud = [resume("saved", "Saved")];
    const result = reconcileResumes({
      cloud,
      local: [resume("draft", "Draft")],
      localOwner: "guest",
      isPristine: never,
      suffix: "x",
    });
    expect(result.resumes.map((r) => r.id)).toEqual(["draft", "saved"]);
    expect(result.unchanged).toEqual(cloud);
  });

  it("keeps the untouched sample for a brand-new account only", () => {
    const sample = resume("sample", "Sample");
    const pristine = () => true;
    const fresh = reconcileResumes({ cloud: [], local: [sample], localOwner: "guest", isPristine: pristine, suffix: "x" });
    expect(fresh.resumes).toEqual([sample]);
    const existing = reconcileResumes({
      cloud: [resume("saved", "Saved")],
      local: [sample],
      localOwner: "guest",
      isPristine: pristine,
      suffix: "x",
    });
    expect(existing.resumes.map((r) => r.id)).toEqual(["saved"]);
  });

  it("never overwrites a saved resume with a different draft of the same id", () => {
    const result = reconcileResumes({
      cloud: [resume("r1", "Saved")],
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
    const cloud = [resume("mine", "Mine")];
    const result = reconcileResumes({
      cloud,
      local: [resume("theirs", "Theirs")],
      localOwner: "other",
      isPristine: never,
      suffix: "x",
    });
    expect(result.resumes).toEqual(cloud);
  });

  it("keeps this account's newer unsaved edit and drops resumes deleted elsewhere", () => {
    const newer = resume("r1", "Newer", "2026-02-01T00:00:00.000Z");
    const result = reconcileResumes({
      cloud: [resume("r1", "Older"), resume("r2", "Other")],
      local: [newer, resume("gone", "Deleted elsewhere")],
      localOwner: "same",
      isPristine: never,
      suffix: "x",
      syncedIds: ["r1", "r2", "gone"],
    });
    expect(result.resumes.map((r) => r.name)).toEqual(["Newer", "Other"]);
    expect(result.unchanged.map((r) => r.id)).toEqual(["r2"]);
  });

  it("keeps a resume made on this device that never reached the account", () => {
    const result = reconcileResumes({
      cloud: [resume("r1", "Saved")],
      local: [resume("fresh", "Made offline"), resume("gone", "Deleted elsewhere")],
      localOwner: "same",
      isPristine: never,
      suffix: "x",
      syncedIds: ["r1", "gone"],
    });
    expect(result.resumes.map((r) => r.id)).toEqual(["fresh", "r1"]);
    expect(result.unchanged.map((r) => r.id)).toEqual(["r1"]);
  });
});
