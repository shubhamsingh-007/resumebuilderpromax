export type StudioView = "overview" | "content" | "customize" | "ai";

export const VALID_STUDIO_VIEWS: readonly StudioView[] = [
  "overview",
  "content",
  "customize",
  "ai",
] as const;

export const STUDIO_NAV_STORAGE_KEY = "resumeflow_studio_nav_v1";

export interface StudioNavState {
  view: StudioView;
  activeId: string | null;
  customizeNav: string | null;
}

function isValidView(value: unknown): value is StudioView {
  return typeof value === "string" && (VALID_STUDIO_VIEWS as readonly string[]).includes(value);
}

/**
 * Restores the last active Studio view, resume ID, and customize section
 * across page reloads. URL query params take precedence over sessionStorage.
 */
export function readStudioNavState(availableResumeIds: string[]): StudioNavState {
  const validIds = new Set(availableResumeIds);
  let view: StudioView | null = null;
  let activeId: string | null = null;
  let customizeNav: string | null = null;

  try {
    if (typeof window !== "undefined" && window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view");
      const urlResume = params.get("resume");
      const urlSection = params.get("section");
      if (isValidView(urlView)) view = urlView;
      if (urlResume && validIds.has(urlResume)) activeId = urlResume;
      if (urlSection) customizeNav = urlSection;
    }
  } catch {
    // Ignore restricted location environments
  }

  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(STUDIO_NAV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (!view && isValidView(parsed["view"])) {
          view = parsed["view"];
        }
        const storedId = parsed["activeId"];
        if (!activeId && typeof storedId === "string" && validIds.has(storedId)) {
          activeId = storedId;
        }
        const storedNav = parsed["customizeNav"];
        if (!customizeNav && typeof storedNav === "string" && storedNav) {
          customizeNav = storedNav;
        }
      }
    }
  } catch {
    // Ignore storage parse / quota errors
  }

  return {
    view: view ?? "overview",
    activeId: activeId ?? availableResumeIds[0] ?? null,
    customizeNav,
  };
}

/**
 * Persists the current Studio view, active resume ID, and customize section
 * to sessionStorage and updates URL search params without adding history entries.
 */
export function writeStudioNavState(state: StudioNavState): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(STUDIO_NAV_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  try {
    if (typeof window !== "undefined" && window.history?.replaceState && window.location) {
      const url = new URL(window.location.href);
      if (state.view === "overview") {
        url.searchParams.delete("view");
        url.searchParams.delete("resume");
        url.searchParams.delete("section");
      } else {
        url.searchParams.set("view", state.view);
        if (state.activeId) {
          url.searchParams.set("resume", state.activeId);
        } else {
          url.searchParams.delete("resume");
        }
        if (state.view === "customize" && state.customizeNav) {
          url.searchParams.set("section", state.customizeNav);
        } else {
          url.searchParams.delete("section");
        }
      }
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(window.history.state, "", nextUrl);
      }
    }
  } catch {
    // Ignore history API restrictions
  }
}
