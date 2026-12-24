import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children?: React.ReactNode; to?: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

import ResumeFlowStudio from "@/components/ResumeFlowStudio";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

describe("ResumeFlowStudio direct tab switching from section editor", () => {
  beforeEach(() => {
    Object.defineProperty(window, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
    Object.defineProperty(window, "sessionStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    window.history.replaceState({}, "", "/");
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("min-width: 1024px"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("auto-saves edits and switches directly from Summary editor to Customize without snapping back", async () => {
    vi.useFakeTimers();
    const backSpy = vi.spyOn(window.history, "back");
    const goSpy = vi.spyOn(window.history, "go");

    render(<ResumeFlowStudio />);

    // Pick a template to enter Content view
    fireEvent.click(screen.getByRole("button", { name: /Use the CLASSIC CLEAR template/i }));

    // Add Summary section (opens directly into the subheading editor)
    fireEvent.click(screen.getByRole("button", { name: /Add Content/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Summary/i }));

    // Type into the Summary RichTextField
    const textbox = screen.getByRole("textbox");
    textbox.innerHTML = "Experienced Business Analyst";
    fireEvent.input(textbox);

    // Click Customize directly from inside the Summary editor (without clicking Done)
    const customizeBtns = screen.getAllByRole("button", { name: /^Customize$/i });
    fireEvent.click(customizeBtns[customizeBtns.length - 1]!);

    await act(async () => {
      vi.advanceTimersByTime(50);
    });

    expect(window.location.search).toContain("view=customize");
    expect(backSpy).not.toHaveBeenCalled();
    expect(goSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("navigation", { name: /Customize sections/i })).toBeInTheDocument();

    // Switch back to Content and confirm edits were auto-saved
    const contentBtns = screen.getAllByRole("button", { name: /^Content$/i });
    fireEvent.click(contentBtns[contentBtns.length - 1]!);
    expect(screen.getByText(/Experienced Business Analyst/i)).toBeInTheDocument();

    // Simulate a same-view popstate (e.g. from previously clicking Done/Back on a section)
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
    });

    // Re-open Summary and click AI Tools directly — must still not snap back
    fireEvent.click(screen.getByRole("button", { name: /Summary/i }));
    const aiBtns = screen.getAllByRole("button", { name: /^AI Tools$/i });
    fireEvent.click(aiBtns[aiBtns.length - 1]!);

    await act(async () => {
      vi.advanceTimersByTime(50);
    });

    expect(window.location.search).toContain("view=ai");
    expect(backSpy).not.toHaveBeenCalled();
    expect(goSpy).not.toHaveBeenCalled();

    vi.useRealTimers();
  });
});
