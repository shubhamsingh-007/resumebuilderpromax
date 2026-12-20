import { useEffect, useRef, useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MobilePreviewModal } from "@/components/MobilePreviewModal";
import { ResponsiveModal } from "@/components/ui/responsive-modal";

function PreviewHarness({ initialName = "Alex Morgan", initialPages = 1 }: { initialName?: string; initialPages?: number }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initialName);
  const [downloadClicks, setDownloadClicks] = useState(0);
  const previewBtnRef = useRef<HTMLButtonElement>(null);

  return (
    <div>
      <label htmlFor="editor-name">Full Name</label>
      <input
        id="editor-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        ref={previewBtnRef}
        type="button"
        onClick={() => setOpen(true)}
      >
        Preview
      </button>
      <span data-testid="download-count">{downloadClicks}</span>

      <MobilePreviewModal
        open={open}
        onOpenChange={setOpen}
        resumeName="Product Manager Resume"
        pageFormat="A4"
        returnFocusRef={previewBtnRef}
        onDownload={() => setDownloadClicks((c) => c + 1)}
        renderPreview={({ zoom, onPageCountChange }) => (
          <MockResumePreview
            name={name}
            zoom={zoom}
            pages={initialPages}
            onPageCountChange={onPageCountChange}
          />
        )}
      />
    </div>
  );
}

function MockResumePreview({
  name,
  zoom,
  pages,
  onPageCountChange,
}: {
  name: string;
  zoom: number;
  pages: number;
  onPageCountChange: (count: number) => void;
}) {
  useEffect(() => {
    onPageCountChange(pages);
  }, [pages, onPageCountChange]);

  return (
    <div data-testid="mounted-preview" data-zoom={zoom}>
      {Array.from({ length: pages }).map((_, i) => (
        <div key={i} data-page-index={i + 1}>
          {name} — Page {i + 1}
        </div>
      ))}
    </div>
  );
}

describe("MobilePreviewModal", () => {
  it("mounts preview only while open, reflects edits made while closed, and closes via button", () => {
    render(<PreviewHarness initialName="Initial Name" />);

    // Preview must not be mounted before opening
    expect(screen.queryByTestId("mounted-preview")).not.toBeInTheDocument();

    // Edit content while preview is closed
    fireEvent.change(screen.getByLabelText("Full Name"), {
      target: { value: "Updated Candidate" },
    });

    // Open preview
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("mounted-preview")).toHaveTextContent("Updated Candidate");

    // Trigger Download action inside modal
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(screen.getByTestId("download-count")).toHaveTextContent("1");

    // Close via Close button and confirm unmount
    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByTestId("mounted-preview")).not.toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the Preview button", async () => {
    render(<PreviewHarness />);
    const previewBtn = screen.getByRole("button", { name: "Preview" });
    previewBtn.focus();
    fireEvent.click(previewBtn);

    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(document.activeElement).toBe(previewBtn);
    });
  });

  it("closes on Android/browser back button (popstate) without leaving the page", () => {
    const pushSpy = vi.spyOn(window.history, "pushState");
    render(<PreviewHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(pushSpy).toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    pushSpy.mockRestore();
  });

  it("shows Page X of Y indicator for multi-page resumes and supports zoom controls", () => {
    render(<PreviewHarness initialPages={3} />);

    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    expect(screen.getByTestId("mobile-preview-page-indicator")).toHaveTextContent("Page 1 of 3");

    const zoomIn = screen.getByRole("button", { name: "Zoom in preview" });
    const resetZoom = screen.getByRole("button", { name: "Reset preview zoom to fit width" });

    const beforeZoom = Number(screen.getByTestId("mounted-preview").getAttribute("data-zoom"));
    fireEvent.click(zoomIn);
    const afterZoom = Number(screen.getByTestId("mounted-preview").getAttribute("data-zoom"));
    expect(afterZoom).toBeGreaterThan(beforeZoom);

    fireEvent.click(resetZoom);
    const resetVal = Number(screen.getByTestId("mounted-preview").getAttribute("data-zoom"));
    expect(resetVal).toBeCloseTo(beforeZoom, 2);
  });
});

describe("ResponsiveModal primitive", () => {
  it("renders accessible dialog with title and closes on Escape", () => {
    const onOpenChange = vi.fn();
    render(
      <ResponsiveModal
        open={true}
        onOpenChange={onOpenChange}
        title="Resume actions"
        description="Choose an action"
        variant="sheet"
      >
        <button type="button">Duplicate</button>
      </ResponsiveModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Resume actions" });
    expect(dialog).toBeInTheDocument();

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
