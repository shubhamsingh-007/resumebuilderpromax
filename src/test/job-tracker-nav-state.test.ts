import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  readJobTrackerNavStateFromUrl,
  writeJobTrackerNavState,
} from "@/lib/job-tracker/nav-state";
import { DEFAULT_BOARD_FILTERS } from "@/lib/job-tracker/types";

describe("job-tracker nav-state URL & history persistence", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/jobs");
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("defaults to board tab and default filters on clean /jobs URL", () => {
    const state = readJobTrackerNavStateFromUrl();
    expect(state.tab).toBe("board");
    expect(state.filters).toEqual(DEFAULT_BOARD_FILTERS);
  });

  it("persists tab, archive toggle, and filters into URL and restores them", () => {
    writeJobTrackerNavState({
      tab: "resumes",
      filters: {
        ...DEFAULT_BOARD_FILTERS,
        showArchived: true,
        search: "Stripe",
        stageId: "stage-1",
        company: "Stripe",
        resumeId: "res-1",
        priority: "high",
        dateFrom: "2026-01-01",
        dateTo: "2026-12-31",
        sortBy: "applied_desc",
      },
    });

    expect(window.location.search).toContain("tab=resumes");
    expect(window.location.search).toContain("archived=1");
    expect(window.location.search).toContain("q=Stripe");
    expect(window.location.search).toContain("priority=high");
    expect(window.location.search).toContain("sort=applied_desc");

    const restored = readJobTrackerNavStateFromUrl();
    expect(restored.tab).toBe("resumes");
    expect(restored.filters.showArchived).toBe(true);
    expect(restored.filters.search).toBe("Stripe");
    expect(restored.filters.stageId).toBe("stage-1");
    expect(restored.filters.company).toBe("Stripe");
    expect(restored.filters.resumeId).toBe("res-1");
    expect(restored.filters.priority).toBe("high");
    expect(restored.filters.dateFrom).toBe("2026-01-01");
    expect(restored.filters.dateTo).toBe("2026-12-31");
    expect(restored.filters.sortBy).toBe("applied_desc");
  });

  it("pushes a history entry when { push: true } for tab or archive switches", () => {
    const startLen = window.history.length;
    writeJobTrackerNavState(
      { tab: "resumes", filters: DEFAULT_BOARD_FILTERS },
      { push: true },
    );
    expect(window.history.length).toBe(startLen + 1);
    expect(window.location.search).toBe("?tab=resumes");
  });

  it("cleans URL query params when returning to default board state", () => {
    writeJobTrackerNavState({
      tab: "resumes",
      filters: { ...DEFAULT_BOARD_FILTERS, search: "Acme", showArchived: true },
    });
    expect(window.location.search).not.toBe("");

    writeJobTrackerNavState({ tab: "board", filters: DEFAULT_BOARD_FILTERS });
    expect(window.location.search).toBe("");
  });

  it("ignores invalid tab, priority, and sort params safely", () => {
    window.history.replaceState(null, "", "/jobs?tab=bogus&priority=urgent&sort=random");
    const restored = readJobTrackerNavStateFromUrl();
    expect(restored.tab).toBe("board");
    expect(restored.filters.priority).toBe("all");
    expect(restored.filters.sortBy).toBe("position");
  });
});
