import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AddJobDialog } from "@/components/job-tracker/AddJobDialog";
import { JobDetailSheet } from "@/components/job-tracker/JobDetailSheet";
import { StageManagerDialog } from "@/components/job-tracker/StageManagerDialog";
import type { JobDetailBundle, JobStage } from "@/lib/job-tracker/types";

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

function makeBundle(overrides?: Partial<JobDetailBundle>): JobDetailBundle {
  return {
    job: {
      id: "job-1",
      user_id: "u1",
      stage_id: "stage-applied",
      position: 0,
      title: "Senior Product Manager",
      company: "Acme Corp",
      location: "Remote",
      work_mode: "remote",
      job_type: "full_time",
      source_url: "",
      source_name: "",
      date_posted: null,
      date_applied: null,
      priority: "medium",
      description: "",
      notes: "Initial note",
      next_follow_up_at: null,
      archived_at: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    },
    contacts: [],
    interviews: [],
    offer: null,
    snapshots: [],
    attachments: [],
    activities: [],
    userStorageUsedBytes: 0,
    ...overrides,
  };
}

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

describe("StageManagerDialog (F-13)", () => {
  it("displays an inline error alert when updating a stage fails", async () => {
    const onUpdateStage = vi.fn().mockRejectedValue(new Error("Network offline"));
    render(
      <StageManagerDialog
        open={true}
        onOpenChange={vi.fn()}
        stages={STAGES}
        jobs={[]}
        onCreateStage={vi.fn()}
        onUpdateStage={onUpdateStage}
        onReorderStages={vi.fn()}
        onDeleteStage={vi.fn()}
      />,
    );

    const renameInput = screen.getByLabelText("Rename Applied");
    fireEvent.change(renameInput, { target: { value: "Submitted" } });
    fireEvent.blur(renameInput);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Network offline");
    });
  });
});

describe("JobDetailSheet (F-13)", () => {
  function renderSheet(overrides?: {
    loadDetail?: (jobId: string) => Promise<JobDetailBundle>;
    onUpdateJob?: (
      patch: Record<string, unknown> & { id: string },
    ) => Promise<JobDetailBundle["job"]>;
    refreshToken?: number;
  }) {
    const bundle = makeBundle();
    return render(
      <JobDetailSheet
        open={true}
        onOpenChange={vi.fn()}
        jobId="job-1"
        stages={STAGES}
        resumes={[]}
        loadDetail={overrides?.loadDetail ?? vi.fn().mockResolvedValue(bundle)}
        onUpdateJob={overrides?.onUpdateJob ?? vi.fn().mockResolvedValue(bundle.job)}
        onArchiveToggle={vi.fn().mockResolvedValue(undefined)}
        onPermanentDelete={vi.fn().mockResolvedValue(undefined)}
        onUpsertContact={vi.fn().mockResolvedValue(undefined)}
        onDeleteContact={vi.fn().mockResolvedValue(undefined)}
        onUpsertInterview={vi.fn().mockResolvedValue(undefined)}
        onDeleteInterview={vi.fn().mockResolvedValue(undefined)}
        onUpsertOffer={vi.fn().mockResolvedValue(undefined)}
        onAttachSnapshot={vi.fn()}
        onOpenSnapshot={vi.fn()}
        onUploadAttachment={vi.fn().mockResolvedValue(undefined)}
        onGetSignedUrl={vi.fn()}
        onDeleteAttachment={vi.fn().mockResolvedValue(undefined)}
        refreshToken={overrides?.refreshToken ?? 0}
      />,
    );
  }

  it("shows a validation alert instead of silently ignoring empty title/company on save", async () => {
    const onUpdateJob = vi.fn();
    renderSheet({ onUpdateJob });

    const titleInput = await screen.findByLabelText("Job Title");
    fireEvent.change(titleInput, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Job title and company are required.",
    );
    expect(onUpdateJob).not.toHaveBeenCalled();
  });

  it("surfaces mutation errors in an alert when saving core job details fails", async () => {
    const onUpdateJob = vi.fn().mockRejectedValue(new Error("Save failed on server"));
    renderSheet({ onUpdateJob });

    await screen.findByLabelText("Job Title");
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed on server");
  });

  it("preserves unsaved edits in Details when a background reload occurs for the same job", async () => {
    const bundle = makeBundle();
    const loadDetail = vi.fn().mockResolvedValue(bundle);
    const { rerender } = renderSheet({ loadDetail, refreshToken: 0 });

    const notesInput = (await screen.findByLabelText("Notes")) as HTMLTextAreaElement;
    expect(notesInput.value).toBe("Initial note");

    fireEvent.change(notesInput, { target: { value: "My unsaved draft notes" } });
    expect(notesInput.value).toBe("My unsaved draft notes");

    rerender(
      <JobDetailSheet
        open={true}
        onOpenChange={vi.fn()}
        jobId="job-1"
        stages={STAGES}
        resumes={[]}
        loadDetail={loadDetail}
        onUpdateJob={vi.fn().mockResolvedValue(bundle.job)}
        onArchiveToggle={vi.fn().mockResolvedValue(undefined)}
        onPermanentDelete={vi.fn().mockResolvedValue(undefined)}
        onUpsertContact={vi.fn().mockResolvedValue(undefined)}
        onDeleteContact={vi.fn().mockResolvedValue(undefined)}
        onUpsertInterview={vi.fn().mockResolvedValue(undefined)}
        onDeleteInterview={vi.fn().mockResolvedValue(undefined)}
        onUpsertOffer={vi.fn().mockResolvedValue(undefined)}
        onAttachSnapshot={vi.fn()}
        onOpenSnapshot={vi.fn()}
        onUploadAttachment={vi.fn().mockResolvedValue(undefined)}
        onGetSignedUrl={vi.fn()}
        onDeleteAttachment={vi.fn().mockResolvedValue(undefined)}
        refreshToken={1}
      />,
    );

    await waitFor(() => {
      expect(loadDetail).toHaveBeenCalledTimes(2);
    });
    expect((screen.getByLabelText("Notes") as HTMLTextAreaElement).value).toBe(
      "My unsaved draft notes",
    );
  });
});
