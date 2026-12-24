import {
  DEFAULT_BOARD_FILTERS,
  PRIORITIES,
  type BoardFilters,
  type JobPriority,
} from "@/lib/job-tracker/types";

export type JobTrackerTab = "board" | "resumes";

export interface JobTrackerNavState {
  tab: JobTrackerTab;
  filters: BoardFilters;
}

const VALID_SORT_BY: readonly BoardFilters["sortBy"][] = [
  "position",
  "updated_desc",
  "applied_desc",
  "priority_desc",
  "company_asc",
] as const;

function isValidSortBy(value: string | null): value is BoardFilters["sortBy"] {
  return value !== null && (VALID_SORT_BY as readonly string[]).includes(value);
}

function isValidPriority(value: string | null): value is JobPriority {
  return value !== null && (PRIORITIES as readonly string[]).includes(value);
}

/**
 * Reads the Job Tracker tab, archive toggle, and active filters from URL search params.
 */
export function readJobTrackerNavStateFromUrl(): JobTrackerNavState {
  const filters: BoardFilters = { ...DEFAULT_BOARD_FILTERS };
  let tab: JobTrackerTab = "board";

  try {
    if (typeof window !== "undefined" && window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "resumes") tab = "resumes";
      if (params.get("archived") === "1") filters.showArchived = true;
      const q = params.get("q");
      if (q) filters.search = q;
      const stage = params.get("stage");
      if (stage) filters.stageId = stage;
      const company = params.get("company");
      if (company) filters.company = company;
      const resume = params.get("resume");
      if (resume) filters.resumeId = resume;
      const priority = params.get("priority");
      if (isValidPriority(priority)) filters.priority = priority;
      const from = params.get("from");
      if (from) filters.dateFrom = from;
      const to = params.get("to");
      if (to) filters.dateTo = to;
      const sort = params.get("sort");
      if (isValidSortBy(sort)) filters.sortBy = sort;
    }
  } catch {
    // Ignore restricted location environments
  }

  return { tab, filters };
}

/**
 * Syncs Job Tracker tab, archive toggle, and filters into URL search params.
 * Pass `{ push: true }` when switching tabs or toggling Archived so Browser Back
 * steps back within `/jobs` instead of leaving the page.
 */
export function writeJobTrackerNavState(
  state: JobTrackerNavState,
  options?: { push?: boolean },
): void {
  try {
    if (typeof window === "undefined" || !window.history?.replaceState || !window.location) {
      return;
    }
    const url = new URL(window.location.href);
    const setOrDelete = (key: string, value: string | null) => {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    };

    setOrDelete("tab", state.tab === "resumes" ? "resumes" : null);
    setOrDelete("archived", state.filters.showArchived ? "1" : null);
    setOrDelete("q", state.filters.search.trim() ? state.filters.search : null);
    setOrDelete("stage", state.filters.stageId !== "all" ? state.filters.stageId : null);
    setOrDelete("company", state.filters.company !== "all" ? state.filters.company : null);
    setOrDelete("resume", state.filters.resumeId !== "all" ? state.filters.resumeId : null);
    setOrDelete("priority", state.filters.priority !== "all" ? state.filters.priority : null);
    setOrDelete("from", state.filters.dateFrom || null);
    setOrDelete("to", state.filters.dateTo || null);
    setOrDelete("sort", state.filters.sortBy !== "position" ? state.filters.sortBy : null);

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) return;

    const cleanState = (() => {
      if (!window.history.state || typeof window.history.state !== "object") return {};
      const copy = { ...(window.history.state as Record<string, unknown>) };
      if (options?.push) {
        delete copy["__rfModal"];
        delete copy["__rfModalStack"];
      }
      return copy;
    })();

    if (options?.push && typeof window.history.pushState === "function") {
      window.history.pushState(cleanState, "", nextUrl);
    } else {
      window.history.replaceState(cleanState, "", nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}
