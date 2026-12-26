import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { ColorsCustomizer } from "@/components/ColorsCustomizer";
import {
  CURATED_COLOR_IMAGES,
  DEFAULT_COLORS_CONFIG,
  FULL_PAGE_MULTI_PRESETS,
  HEADER_MULTI_PRESETS,
  SINGLE_COLOR_SWATCHES,
  normalizeColorsConfig,
  resolveResumeColors,
} from "@/lib/resume-colors";

describe("resume-colors normalization & resolution", () => {
  it("normalizes legacy 4-field color configs including twotone mode", () => {
    const normalized = normalizeColorsConfig({
      applyTo: "full",
      mode: "twotone",
      primary: "#1b365d",
      secondary: "#475569",
    });

    expect(normalized.applyTo).toBe("full");
    expect(normalized.mode).toBe("single");
    expect(normalized.primary).toBe("#1B365D");
    expect(normalized.applyAccent.name).toBe(true);
    expect(normalized.applyAccent.entrySubtitle).toBe(true);
    expect(normalized.applyAccent.dates).toBe(false);
    expect(normalized.borderSides).toEqual({ top: true, right: true, bottom: true, left: true });
  });

  it("forces Border placement with multi mode back to single", () => {
    const normalized = normalizeColorsConfig({
      applyTo: "border",
      mode: "multi",
      primary: "#2F849A",
    });

    expect(normalized.applyTo).toBe("border");
    expect(normalized.mode).toBe("single");
  });

  it("resolves Header Multi mode with distinct header and body palettes", () => {
    const preset = HEADER_MULTI_PRESETS[0]!; // Navy & Coral
    const resolved = resolveResumeColors({
      applyTo: "header",
      mode: "multi",
      headerPalette: preset.header,
      bodyPalette: preset.body,
      applyAccent: {
        ...DEFAULT_COLORS_CONFIG.applyAccent,
        name: true,
        jobTitle: false,
        headings: true,
        headingsLine: false,
        dates: true,
      },
    });

    expect(resolved.hasHeaderBanner).toBe(true);
    expect(resolved.headerIsDark).toBe(true);
    expect(resolved.headerBgColor).toBe("#1A3045");
    expect(resolved.headerTextColor).toBe("#FFFFFF");
    expect(resolved.nameColor).toBe("#F25464");
    expect(resolved.headingTextColor).toBe("#F25464");
    expect(resolved.headingLineColor).toBe("#CBD5E1");
    expect(resolved.datesColor).toBe("#F25464");
  });

  it("resolves Border Single and Border Image sizes and enabled sides", () => {
    const singleBorder = resolveResumeColors({
      applyTo: "border",
      mode: "single",
      primary: "#1E4363",
      borderSize: "l",
      borderSides: { top: true, right: false, bottom: true, left: false },
    });

    expect(singleBorder.hasBorder).toBe(true);
    expect(singleBorder.borderPx).toBe(22);
    expect(singleBorder.borderColor).toBe("#1E4363");
    expect(singleBorder.borderImage).toBeNull();
    expect(singleBorder.config.borderSides).toEqual({
      top: true,
      right: false,
      bottom: true,
      left: false,
    });

    const secondImg = CURATED_COLOR_IMAGES[1]!;
    const imageBorder = resolveResumeColors({
      applyTo: "border",
      mode: "image",
      imageId: secondImg.id,
      borderSize: "s",
    });

    expect(imageBorder.hasBorder).toBe(true);
    expect(imageBorder.borderPx).toBe(8);
    expect(imageBorder.borderImage).toBe(secondImg.dataUrl);
  });

  it("resolves None accent swatch to neutral text without accent tinting", () => {
    const resolved = resolveResumeColors({
      applyTo: "full",
      mode: "single",
      primary: "#F25464",
      accentNone: true,
    });

    expect(resolved.accentColor).toBe("#0F172A");
    expect(resolved.nameColor).toBe("#0F172A");
    expect(resolved.headingTextColor).toBe("#0F172A");
  });
});

describe("ColorsCustomizer UI", () => {
  it("renders Full Page + Single swatches and all 10 Apply Accent Color toggles", () => {
    const onPatchColors = vi.fn();
    render(
      <ColorsCustomizer
        colors={DEFAULT_COLORS_CONFIG as unknown as Record<string, unknown>}
        onPatchColors={onPatchColors}
      />,
    );

    expect(screen.getByRole("radio", { name: "Full Page" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: "Single" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Multi" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Image" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No accent color" })).toBeInTheDocument();

    // Clicking a preset swatch patches primary + accentNone: false
    const coral = SINGLE_COLOR_SWATCHES[SINGLE_COLOR_SWATCHES.length - 1]!;
    fireEvent.click(screen.getByRole("button", { name: coral.name }));
    expect(onPatchColors).toHaveBeenCalledWith(
      expect.objectContaining({ primary: coral.hex, accentNone: false }),
    );

    // Toggling an Apply Accent Color checkbox updates applyAccent
    const datesCheckbox = screen.getByLabelText("Dates");
    fireEvent.click(datesCheckbox);
    expect(onPatchColors).toHaveBeenCalledWith(
      expect.objectContaining({
        applyAccent: expect.objectContaining({ dates: true }),
      }),
    );
  });

  it("renders Full Page Multi presets and Custom Text/Background/Accent pickers", () => {
    const onPatchColors = vi.fn();
    render(
      <ColorsCustomizer
        colors={
          {
            ...DEFAULT_COLORS_CONFIG,
            applyTo: "full",
            mode: "multi",
            multiCustom: true,
          } as unknown as Record<string, unknown>
        }
        onPatchColors={onPatchColors}
      />,
    );

    for (const preset of FULL_PAGE_MULTI_PRESETS) {
      expect(screen.getByRole("button", { name: preset.name })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Page Text color")).toBeInTheDocument();
    expect(screen.getByLabelText("Page Background color")).toBeInTheDocument();
    expect(screen.getByLabelText("Page Accent color")).toBeInTheDocument();
  });

  it("renders Header Multi 8 presets and dual Header + Body Custom pickers", () => {
    const onPatchColors = vi.fn();
    render(
      <ColorsCustomizer
        colors={
          {
            ...DEFAULT_COLORS_CONFIG,
            applyTo: "header",
            mode: "multi",
            multiCustom: true,
          } as unknown as Record<string, unknown>
        }
        onPatchColors={onPatchColors}
      />,
    );

    expect(HEADER_MULTI_PRESETS).toHaveLength(8);
    for (const preset of HEADER_MULTI_PRESETS) {
      expect(screen.getByRole("button", { name: preset.name })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Header Text color")).toBeInTheDocument();
    expect(screen.getByLabelText("Header Background color")).toBeInTheDocument();
    expect(screen.getByLabelText("Header Accent color")).toBeInTheDocument();
    expect(screen.getByLabelText("Body Text color")).toBeInTheDocument();
    expect(screen.getByLabelText("Body Background color")).toBeInTheDocument();
    expect(screen.getByLabelText("Body Accent color")).toBeInTheDocument();
  });

  it("hides Multi mode in Border placement and shows Size S/M/L + Show Border checkboxes", () => {
    const onPatchColors = vi.fn();
    render(
      <ColorsCustomizer
        colors={
          {
            ...DEFAULT_COLORS_CONFIG,
            applyTo: "border",
            mode: "single",
          } as unknown as Record<string, unknown>
        }
        onPatchColors={onPatchColors}
      />,
    );

    expect(screen.queryByRole("radio", { name: "Multi" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Single" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Image" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "S" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "M" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "L" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "L" }));
    expect(onPatchColors).toHaveBeenCalledWith({ borderSize: "l" });

    fireEvent.click(screen.getByLabelText("Left"));
    expect(onPatchColors).toHaveBeenCalledWith({
      borderSides: { top: true, right: true, bottom: true, left: false },
    });
  });

  it("renders Image mode with suggested colors and curated images", () => {
    const onPatchColors = vi.fn();
    const firstImg = CURATED_COLOR_IMAGES[0]!;
    const secondImg = CURATED_COLOR_IMAGES[1]!;
    render(
      <ColorsCustomizer
        colors={
          {
            ...DEFAULT_COLORS_CONFIG,
            applyTo: "border",
            mode: "image",
            imageId: firstImg.id,
          } as unknown as Record<string, unknown>
        }
        onPatchColors={onPatchColors}
      />,
    );

    expect(screen.getByText("Colors suggested based on your image")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: secondImg.title })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: secondImg.title }));
    expect(onPatchColors).toHaveBeenCalledWith({
      imageId: secondImg.id,
      mode: "image",
    });
  });
});
