import { describe, expect, it } from "vitest";

import { computeResumeVersionOutcomes } from "@/lib/job-tracker/domain";
import { GUEST_PREVIEW_JOBS, GUEST_PREVIEW_STAGES } from "@/lib/job-tracker/guest-preview";

describe("Job Tracker guest preview data", () => {
  it("provides all 5 starter stages and sample job cards for the Job Board", () => {
    expect(GUEST_PREVIEW_STAGES.map((s) => s.name)).toEqual([
      "Saved",
      "Applied",
      "Interview",
      "Offer",
      "Rejected",
    ]);
    expect(GUEST_PREVIEW_JOBS.length).toBeGreaterThanOrEqual(4);
    const stageIds = new Set(GUEST_PREVIEW_STAGES.map((s) => s.id));
    for (const job of GUEST_PREVIEW_JOBS) {
      expect(stageIds.has(job.stage_id)).toBe(true);
    }
  });

  it("populates Resume Versions outcomes table for guest preview", () => {
    const outcomes = computeResumeVersionOutcomes(GUEST_PREVIEW_JOBS, GUEST_PREVIEW_STAGES);
    expect(outcomes.length).toBeGreaterThanOrEqual(2);
    expect(outcomes[0]?.totalApplications).toBeGreaterThanOrEqual(2);
  });
});
