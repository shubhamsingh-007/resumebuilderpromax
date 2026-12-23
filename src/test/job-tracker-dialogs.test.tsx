import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AddJobDialog } from "@/components/job-tracker/AddJobDialog";
import type { JobStage } from "@/lib/job-tracker/types";

const STAGES: JobStage[] = [
  {
    id: "stage-applied",
    user_id: "u1",
    name: "Applied",
    color: "#5B45FF",
    position: 0,
    is_applied_stage: true,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "stage-interview",
    user_id: "u1",
    name: "Interview",
    color: "#F43F7A",
    position: 1,
    is_applied_stage: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
];

describe("AddJobDialog (F-12)", () => {
  it("syncs selected stage with defaultStageId whenever reopened for a different column", () => {
    const { rerender } = render(
      <AddJobDialog
        open={true}
        onOpenChange={vi.fn()}
        stages={STAGES}
        defaultStageId="stage-applied"
        existingJobs={[]}
        onCreate={vi.fn()}
        onScrapeUrl={vi.fn()}
      />,
    );

    const select = screen.getByLabelText("Stage") as HTMLSelectElement;
    expect(select.value).toBe("stage-applied");

    rerender(
      <AddJobDialog
        open={false}
        onOpenChange={vi.fn()}
        stages={STAGES}
        defaultStageId="stage-applied"
        existingJobs={[]}
        onCreate={vi.fn()}
        onScrapeUrl={vi.fn()}
      />,
    );

    rerender(
      <AddJobDialog
        open={true}
        onOpenChange={vi.fn()}
        stages={STAGES}
        defaultStageId="stage-interview"
        existingJobs={[]}
        onCreate={vi.fn()}
        onScrapeUrl={vi.fn()}
      />,
    );

    const reopenedSelect = screen.getByLabelText("Stage") as HTMLSelectElement;
    expect(reopenedSelect.value).toBe("stage-interview");
  });
});
