// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

import {
  POST_DOWNLOAD_MUTE_KEY,
  PostDownloadModal,
  isPostDownloadMutedForSignedIn,
} from "@/components/PostDownloadModal";

describe("PostDownloadModal", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => store.clear(),
      },
    });
    if (!window.matchMedia) {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: true,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    }
  });

  it("renders a clean login push and friend share button for guests without print-tip clutter", () => {
    const onOpenAuth = vi.fn();
    const onShareApp = vi.fn();
    const onClose = vi.fn();

    render(
      <PostDownloadModal
        info={{ format: "pdf", mode: "server" }}
        isSignedIn={false}
        resumeName="Product Analyst Resume"
        onClose={onClose}
        onOpenAuth={onOpenAuth}
        onOpenAtsChecker={vi.fn()}
        onDuplicateResume={vi.fn()}
        onShareApp={onShareApp}
      />,
    );

    expect(screen.getByText("Export complete")).toBeTruthy();
    expect(screen.getByTestId("post-download-save-cta")).toBeTruthy();
    expect(screen.getByTestId("post-download-login-cta")).toBeTruthy();
    expect(screen.getByTestId("post-download-share-cta")).toBeTruthy();
    expect(screen.queryByTestId("post-download-print-tip-toggle")).toBeNull();
    expect(screen.queryByTestId("post-download-tracker-cta")).toBeNull();

    fireEvent.click(screen.getByTestId("post-download-save-cta"));
    expect(onOpenAuth).toHaveBeenCalledWith("signup", expect.any(String));

    fireEvent.click(screen.getByTestId("post-download-share-cta"));
    expect(onShareApp).toHaveBeenCalledTimes(1);
  });

  it("shows collapsible print tip only when browser print fallback was used", () => {
    render(
      <PostDownloadModal
        info={{ format: "pdf", mode: "print" }}
        isSignedIn={false}
        resumeName="Resume"
        onClose={vi.fn()}
        onOpenAuth={vi.fn()}
        onOpenAtsChecker={vi.fn()}
        onDuplicateResume={vi.fn()}
        onShareApp={vi.fn()}
      />,
    );

    const toggle = screen.getByTestId("post-download-print-tip-toggle");
    expect(screen.queryByText(/Save as PDF/i)).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText(/Save as PDF/i)).toBeTruthy();
  });

  it("renders signed-in next-step actions (Job Tracker, ATS, Duplicate) and mute preference", () => {
    const onOpenAtsChecker = vi.fn();
    const onDuplicateResume = vi.fn();

    render(
      <PostDownloadModal
        info={{ format: "docx", mode: "docx" }}
        isSignedIn={true}
        resumeName="Senior BA Resume"
        onClose={vi.fn()}
        onOpenAuth={vi.fn()}
        onOpenAtsChecker={onOpenAtsChecker}
        onDuplicateResume={onDuplicateResume}
        onShareApp={vi.fn()}
      />,
    );

    expect(screen.getByText("Word file downloaded")).toBeTruthy();
    expect(screen.getByText("Saved to account")).toBeTruthy();
    expect(screen.getByTestId("post-download-tracker-cta")).toBeTruthy();
    expect(screen.queryByTestId("post-download-save-cta")).toBeNull();

    fireEvent.click(screen.getByTestId("post-download-ats-cta"));
    expect(onOpenAtsChecker).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("post-download-duplicate-cta"));
    expect(onDuplicateResume).toHaveBeenCalledTimes(1);

    const checkbox = screen.getByTestId("post-download-mute-checkbox") as HTMLInputElement;
    expect(isPostDownloadMutedForSignedIn()).toBe(false);
    fireEvent.click(checkbox);
    expect(isPostDownloadMutedForSignedIn()).toBe(true);
  });
});
