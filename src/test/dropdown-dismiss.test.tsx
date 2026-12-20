import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FontPicker } from "@/components/FontPicker";
import { useClickOutside } from "@/hooks/use-click-outside";

function TestDropdown({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useClickOutside(
    ref,
    () => {
      setOpen(false);
      onClose?.();
    },
    open,
  );

  return (
    <div>
      <button type="button" data-testid="outside">
        Outside
      </button>
      <div ref={ref}>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          Toggle menu
        </button>
        {open && (
          <div role="menu">
            <button type="button">Menu Item</button>
          </div>
        )}
      </div>
    </div>
  );
}

describe("useClickOutside", () => {
  it("closes an open dropdown when clicking or tapping outside", () => {
    const onClose = vi.fn();
    render(<TestDropdown onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Toggle menu" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId("outside"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Toggle menu" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.touchStart(screen.getByTestId("outside"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("stays open when clicking inside the dropdown container", () => {
    const onClose = vi.fn();
    render(<TestDropdown onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Toggle menu" }));
    fireEvent.mouseDown(screen.getByRole("button", { name: "Menu Item" }));

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Escape and does not fire when disabled", () => {
    const onClose = vi.fn();
    render(<TestDropdown onClose={onClose} />);

    fireEvent.mouseDown(screen.getByTestId("outside"));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Toggle menu" }));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("FontPicker click-outside dismissal", () => {
  it("retracts and clears preview when clicking outside", () => {
    const onSelect = vi.fn();
    const onPreview = vi.fn();
    render(
      <div>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <FontPicker label="Body Font" value="Inter" onSelect={onSelect} onPreview={onPreview} />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Body Font: Inter" }));
    expect(screen.getByRole("listbox", { name: "Body Font" })).toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByRole("option", { name: "Lato" }));
    expect(onPreview).toHaveBeenCalledWith("Lato");

    fireEvent.mouseDown(screen.getByTestId("outside"));
    expect(screen.queryByRole("listbox", { name: "Body Font" })).not.toBeInTheDocument();
    expect(onPreview).toHaveBeenLastCalledWith(null);
  });

  it("closes one FontPicker when opening another", () => {
    render(
      <div>
        <FontPicker label="Body Font" value="Inter" onSelect={vi.fn()} onPreview={vi.fn()} />
        <FontPicker label="Headings Font" value="Lora" onSelect={vi.fn()} onPreview={vi.fn()} />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Body Font: Inter" }));
    expect(screen.getByRole("listbox", { name: "Body Font" })).toBeInTheDocument();

    const headingsBtn = screen.getByRole("button", { name: "Headings Font: Lora" });
    fireEvent.mouseDown(headingsBtn);
    fireEvent.click(headingsBtn);

    expect(screen.queryByRole("listbox", { name: "Body Font" })).not.toBeInTheDocument();
    expect(screen.getByRole("listbox", { name: "Headings Font" })).toBeInTheDocument();
  });
});
