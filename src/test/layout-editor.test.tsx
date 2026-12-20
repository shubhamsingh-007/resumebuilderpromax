import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { LayoutEditor } from "@/components/LayoutEditor";

describe("LayoutEditor UI controls", () => {
  const sampleSections = [
    { id: "edu", title: "Education", column: "left" },
    { id: "summary", title: "Summary", column: "right" },
  ];

  it("renders Header Position, locked Personal Details, and 1% Column Width + Reset controls in Two mode", () => {
    const onChangeLeftWidth = vi.fn();
    const onChangeHeaderPosition = vi.fn();

    render(
      <LayoutEditor
        layout={{ columns: "two", headerPosition: "left", leftWidth: 50 }}
        sections={sampleSections}
        renderIcon={() => <span />}
        isShown={() => true}
        onChangeColumns={vi.fn()}
        onChangeHeaderPosition={onChangeHeaderPosition}
        onChangeLeftWidth={onChangeLeftWidth}
        onChangeSections={vi.fn()}
        onAddBreak={vi.fn()}
        onRemoveBreak={vi.fn()}
      />,
    );

    expect(screen.getByTestId("locked-personal-details")).toBeTruthy();
    expect(screen.getByTestId("left-width-label").textContent).toBe("Left 50%");
    expect(screen.getByTestId("right-width-label").textContent).toBe("Right 50%");

    fireEvent.click(screen.getByTestId("inc-left-width"));
    expect(onChangeLeftWidth).toHaveBeenCalledWith(51);

    fireEvent.click(screen.getByTestId("inc-right-width"));
    expect(onChangeLeftWidth).toHaveBeenCalledWith(49);

    fireEvent.click(screen.getByTestId("header-pos-right"));
    expect(onChangeHeaderPosition).toHaveBeenCalledWith("right");
  });

  it("enables Reset 50% when leftWidth differs from 50% and resets to 50%", () => {
    const onChangeLeftWidth = vi.fn();

    render(
      <LayoutEditor
        layout={{ columns: "mix", headerPosition: "top", leftWidth: 62 }}
        sections={sampleSections}
        renderIcon={() => <span />}
        isShown={() => true}
        onChangeColumns={vi.fn()}
        onChangeHeaderPosition={vi.fn()}
        onChangeLeftWidth={onChangeLeftWidth}
        onChangeSections={vi.fn()}
        onAddBreak={vi.fn()}
        onRemoveBreak={vi.fn()}
      />,
    );

    const resetBtn = screen.getByTestId("reset-column-width");
    expect((resetBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(resetBtn);
    expect(onChangeLeftWidth).toHaveBeenCalledWith(50);
  });
});
