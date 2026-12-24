import { render, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useModalHistory } from "@/hooks/use-modal-history";

function ModalHarness({
  openA,
  openB,
  onCloseA,
  onCloseB,
}: {
  openA: boolean;
  openB: boolean;
  onCloseA: () => void;
  onCloseB: () => void;
}) {
  useModalHistory(openA, onCloseA, "modal-a");
  useModalHistory(openB, onCloseB, "modal-b");
  return null;
}

describe("useModalHistory stacked modal handling", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it("closes only the topmost stacked modal on popstate while keeping parent modal open", () => {
    const onCloseA = vi.fn();
    const onCloseB = vi.fn();

    const { rerender } = render(
      <ModalHarness openA={true} openB={false} onCloseA={onCloseA} onCloseB={onCloseB} />,
    );
    expect((window.history.state as Record<string, unknown>)["__rfModalStack"]).toEqual(["modal-a"]);

    rerender(<ModalHarness openA={true} openB={true} onCloseA={onCloseA} onCloseB={onCloseB} />);
    expect((window.history.state as Record<string, unknown>)["__rfModalStack"]).toEqual([
      "modal-a",
      "modal-b",
    ]);

    // Simulate Browser Back popping modal-b while modal-a remains in the stack
    act(() => {
      const parentState = { __rfModal: "modal-a", __rfModalStack: ["modal-a"] };
      window.history.replaceState(parentState, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate", { state: parentState }));
    });

    expect(onCloseB).toHaveBeenCalledTimes(1);
    expect(onCloseA).not.toHaveBeenCalled();

    // Simulate a second Browser Back popping modal-a
    act(() => {
      window.history.replaceState({}, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
    });

    expect(onCloseA).toHaveBeenCalledTimes(1);
  });

  it("coalesces closing two stacked modals in the same tick into a single history.go(-2)", async () => {
    vi.useFakeTimers();
    const goSpy = vi.spyOn(window.history, "go").mockImplementation(() => {});
    const onCloseA = vi.fn();
    const onCloseB = vi.fn();

    const { rerender } = render(
      <ModalHarness openA={true} openB={true} onCloseA={onCloseA} onCloseB={onCloseB} />,
    );

    rerender(<ModalHarness openA={false} openB={false} onCloseA={onCloseA} onCloseB={onCloseB} />);
    await act(async () => {
      vi.runAllTimers();
    });

    expect(goSpy).toHaveBeenCalledWith(-2);
    vi.useRealTimers();
  });
});
