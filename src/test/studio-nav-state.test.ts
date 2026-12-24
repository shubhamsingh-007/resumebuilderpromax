import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  STUDIO_NAV_STORAGE_KEY,
  readStudioNavState,
  readStudioNavStateFromUrl,
  resetStudioNavToOverview,
  writeStudioNavState,
} from "@/lib/studio-nav-state";

describe("studio-nav-state reload persistence", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("defaults to overview and first resume when no prior state exists", () => {
    const state = readStudioNavState(["r-1", "r-2"]);
    expect(state).toEqual({
      view: "overview",
      activeId: "r-1",
      customizeNav: null,
    });
  });

  it("persists and restores customize view, active resume, and section across reloads", () => {
    writeStudioNavState({
      view: "customize",
      activeId: "r-2",
      customizeNav: "header",
    });

    expect(window.location.search).toContain("view=customize");
    expect(window.location.search).toContain("resume=r-2");
    expect(window.location.search).toContain("section=header");

    const restored = readStudioNavState(["r-1", "r-2"]);
    expect(restored).toEqual({
      view: "customize",
      activeId: "r-2",
      customizeNav: "header",
    });
  });

  it("restores from sessionStorage even when URL has no query params", () => {
    window.sessionStorage.setItem(
      STUDIO_NAV_STORAGE_KEY,
      JSON.stringify({ view: "content", activeId: "r-2", customizeNav: null }),
    );
    const restored = readStudioNavState(["r-1", "r-2"]);
    expect(restored.view).toBe("content");
    expect(restored.activeId).toBe("r-2");
  });

  it("falls back safely when stored resume ID was deleted or view is invalid", () => {
    window.history.replaceState(null, "", "/?view=bogus&resume=deleted-id");
    const restored = readStudioNavState(["r-1", "r-2"]);
    expect(restored.view).toBe("overview");
    expect(restored.activeId).toBe("r-1");
  });

  it("clears URL query params when returning to overview", () => {
    writeStudioNavState({ view: "customize", activeId: "r-1", customizeNav: "font" });
    expect(window.location.search).toContain("view=customize");

    writeStudioNavState({ view: "overview", activeId: "r-1", customizeNav: "font" });
    expect(window.location.search).toBe("");
  });

  it("pushes a history entry when { push: true } and reads overview strictly from URL on popstate", () => {
    const startLen = window.history.length;
    writeStudioNavState({ view: "content", activeId: "r-2", customizeNav: null }, { push: true });
    expect(window.history.length).toBe(startLen + 1);
    expect(window.location.search).toContain("view=content");

    // Simulate popping back to "/" while sessionStorage still holds "content"
    window.history.replaceState(null, "", "/");
    const fromUrl = readStudioNavStateFromUrl(["r-1", "r-2"]);
    expect(fromUrl.view).toBe("overview");
  });

  it("resets stored view to overview without losing activeId when navigating from sidebar", () => {
    writeStudioNavState({ view: "customize", activeId: "r-2", customizeNav: "colors" });
    window.history.replaceState(null, "", "/");

    resetStudioNavToOverview();
    const restored = readStudioNavState(["r-1", "r-2"]);
    expect(restored.view).toBe("overview");
    expect(restored.activeId).toBe("r-2");
  });

  it("strips stale modal history stack markers when pushing a view transition", () => {
    window.history.replaceState(
      { __rfModal: "studio-section", __rfModalStack: ["studio-section"] },
      "",
      "/?view=content&resume=r-1",
    );
    writeStudioNavState({ view: "overview", activeId: "r-1", customizeNav: null }, { push: true });
    expect(window.location.search).toBe("");
    expect((window.history.state as Record<string, unknown>)["__rfModal"]).toBeUndefined();
    expect((window.history.state as Record<string, unknown>)["__rfModalStack"]).toBeUndefined();
  });

  it("strips stale modal history stack markers on replaceState when { stripModal: true }", () => {
    window.history.replaceState(
      {
        __rfModal: "studio-subheading",
        __rfModalStack: ["studio-section", "studio-subheading"],
      },
      "",
      "/?view=content&resume=r-1",
    );
    writeStudioNavState(
      { view: "customize", activeId: "r-1", customizeNav: "document" },
      { stripModal: true },
    );
    expect(window.location.search).toContain("view=customize");
    expect((window.history.state as Record<string, unknown>)["__rfModal"]).toBeUndefined();
    expect((window.history.state as Record<string, unknown>)["__rfModalStack"]).toBeUndefined();
  });
});
