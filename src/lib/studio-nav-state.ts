export type StudioView = "overview" | "content" | "customize" | "ai";

export const VALID_STUDIO_VIEWS: readonly StudioView[] = [
  "overview",
  "content",
  "customize",
  "ai",
] as const;

export const STUDIO_NAV_STORAGE_KEY = "resumeflow_studio_nav_v1";
export const STUDIO_ENTERED_STORAGE_KEY = "resumeflow_entered_studio_v1";

export function hasEnteredStudio(): boolean {
  try {
    if (typeof window === "undefined") return false;
    if (window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") || params.get("resume")) return true;
    }
    return window.sessionStorage?.getItem(STUDIO_ENTERED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markEnteredStudio(): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(STUDIO_ENTERED_STORAGE_KEY, "1");
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearEnteredStudio(): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(STUDIO_ENTERED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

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
 * Reads the Studio view/resume/section strictly from the current URL search params
 * (without falling back to sessionStorage). Used on browser Back/Forward (`popstate`)
 * so navigating back to `/` restores `"overview"`.
 */
export function readStudioNavStateFromUrl(availableResumeIds: string[]): StudioNavState {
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

  return {
    view: view ?? "overview",
    activeId: activeId ?? availableResumeIds[0] ?? null,
    customizeNav,
  };
}

/**
 * Persists the current Studio view, active resume ID, and customize section
 * to sessionStorage and updates URL search params. Pass `{ push: true }` when
 * crossing between Overview and the Resume Editor so the browser Back button
 * returns to Overview instead of leaving the Studio route.
 */
export function writeStudioNavState(
  state: StudioNavState,
  options?: { push?: boolean; stripModal?: boolean },
): void {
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
      const rawState = window.history.state;
      const shouldStrip = Boolean(options?.push || options?.stripModal);
      const hasModalMarkers =
        rawState !== null &&
        typeof rawState === "object" &&
        ("__rfModal" in (rawState as Record<string, unknown>) ||
          "__rfModalStack" in (rawState as Record<string, unknown>));

      const buildNextState = () => {
        if (!shouldStrip) return rawState;
        const copy =
          rawState && typeof rawState === "object"
            ? { ...(rawState as Record<string, unknown>) }
            : {};
        delete copy["__rfModal"];
        delete copy["__rfModalStack"];
        return copy;
      };

      if (nextUrl !== currentUrl) {
        if (options?.push && typeof window.history.pushState === "function") {
          window.history.pushState(buildNextState(), "", nextUrl);
        } else {
          window.history.replaceState(buildNextState(), "", nextUrl);
        }
      } else if (options?.stripModal && hasModalMarkers) {
        window.history.replaceState(buildNextState(), "", nextUrl);
      }
    }
  } catch {
    // Ignore history API restrictions
  }
}

/**
 * Resets the persisted Studio view in sessionStorage to "overview" while
 * preserving activeId/customizeNav. Called when navigating to `/` from another
 * route (e.g. clicking "Resume" in the sidebar from `/jobs`) so it always lands
 * on the Resume Overview list.
 */
export function resetStudioNavToOverview(): void {
  markEnteredStudio();
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    const raw = window.sessionStorage.getItem(STUDIO_NAV_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    window.sessionStorage.setItem(
      STUDIO_NAV_STORAGE_KEY,
      JSON.stringify({
        activeId: typeof parsed["activeId"] === "string" ? parsed["activeId"] : null,
        customizeNav: typeof parsed["customizeNav"] === "string" ? parsed["customizeNav"] : null,
        view: "overview",
      }),
    );
  } catch {
    // Ignore storage errors
  }
}
