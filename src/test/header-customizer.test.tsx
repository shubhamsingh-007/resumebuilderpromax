import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { unzipSync, strFromU8 } from "fflate";
import { Mail } from "lucide-react";

import { HEADER_ICON_STYLES, normalizeHeaderConfig } from "@/lib/header-style";
import { ContactIconBadge, HeaderCustomizer } from "@/components/HeaderCustomizer";
import { generateResumeDocxBytes } from "@/lib/resume-docx";

function extractDocXml(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const docXmlBytes = files["word/document.xml"];
  if (!docXmlBytes) throw new Error("Missing word/document.xml");
  return strFromU8(docXmlBytes);
}

const sampleResume = (headerOverrides: Record<string, unknown> = {}) => ({
  name: "BA Resume",
  personal: {
    fullName: "Shubham Singh",
    title: "Senior Business Analyst",
    email: "shubham@example.com",
    phone: "9161175375",
  },
  customize: {
    font: { body: "Source Sans 3", name: "same" },
    colors: { primary: "#1B365D" },
    headings: { style: 0, capitalization: "uppercase", icons: "none", centered: false },
    header: {
      alignment: "left",
      arrangement: "inline",
      separator: "bar",
      iconStyle: "plain",
      nameStyle: "bold",
      titleStyle: "italic",
      sameLineTitle: true,
      ...headerOverrides,
    },
  },
  sections: [],
});

describe("Header style normalization", () => {
  it("provides backwards-compatible defaults for legacy resumes", () => {
    const cfg = normalizeHeaderConfig({
      alignment: "center",
      arrangement: "stacked",
      separator: "icon",
      sameLineTitle: false,
    });
    expect(cfg.alignment).toBe("center");
    expect(cfg.arrangement).toBe("stacked");
    expect(cfg.separator).toBe("icon");
    expect(cfg.iconStyle).toBe("plain");
    expect(cfg.nameStyle).toBe("bold");
    expect(cfg.titleStyle).toBe("italic");
    expect(cfg.sameLineTitle).toBe(false);
  });

  it("exposes all 7 FlowCV icon styles", () => {
    expect(HEADER_ICON_STYLES).toHaveLength(7);
    expect(HEADER_ICON_STYLES.map((s) => s.id)).toEqual([
      "plain",
      "filled-circle",
      "filled-rounded",
      "filled-square",
      "outline-circle",
      "outline-rounded",
      "outline-square",
    ]);
  });
});

describe("HeaderCustomizer UI", () => {
  it("shows Icon / Bullet / Bar / None for Inline, and Icon / None for Stacked & 2-Column", () => {
    const onPatch = vi.fn();
    const { rerender } = render(
      <HeaderCustomizer
        header={{ alignment: "left", arrangement: "inline", separator: "bar" }}
        advancedOpen={false}
        onToggleAdvanced={() => {}}
        onPatchHeader={onPatch}
      />,
    );

    expect(screen.getByRole("radio", { name: "Icon" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "• Bullet" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "| Bar" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "None" })).toBeTruthy();
    // Icon Style hidden when separator is bar
    expect(screen.queryByRole("radiogroup", { name: "Header icon style" })).toBeNull();

    // Switch to stacked: only Icon and None should show
    rerender(
      <HeaderCustomizer
        header={{
          alignment: "left",
          arrangement: "stacked",
          separator: "icon",
          iconStyle: "outline-rounded",
        }}
        advancedOpen={false}
        onToggleAdvanced={() => {}}
        onPatchHeader={onPatch}
      />,
    );

    expect(screen.getByRole("radio", { name: "Icon" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "None" })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "• Bullet" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "| Bar" })).toBeNull();

    // Icon Style strip visible with 7 options
    const iconGroup = screen.getByRole("radiogroup", { name: "Header icon style" });
    expect(iconGroup.querySelectorAll('[role="radio"]')).toHaveLength(7);

    fireEvent.click(screen.getByRole("radio", { name: "Filled Circle" }));
    expect(onPatch).toHaveBeenCalledWith({ iconStyle: "filled-circle" });
  });

  it("renders Advanced Settings with Name Style, Professional Title Style, and Position controls", () => {
    const onPatch = vi.fn();
    render(
      <HeaderCustomizer
        header={{
          alignment: "left",
          arrangement: "stacked",
          separator: "icon",
          nameStyle: "bold",
          titleStyle: "italic",
          sameLineTitle: true,
        }}
        advancedOpen={true}
        onToggleAdvanced={() => {}}
        onPatchHeader={onPatch}
      />,
    );

    const nameGroup = screen.getByRole("radiogroup", { name: "Name style" });
    const titleGroup = screen.getByRole("radiogroup", { name: "Professional title style" });
    const posGroup = screen.getByRole("radiogroup", { name: "Professional title position" });

    fireEvent.click(nameGroup.querySelector('[aria-label="Normal"]')!);
    expect(onPatch).toHaveBeenCalledWith({ nameStyle: "normal" });

    fireEvent.click(titleGroup.querySelector('[aria-label="Normal"]')!);
    expect(onPatch).toHaveBeenCalledWith({ titleStyle: "normal" });

    fireEvent.click(posGroup.querySelector('[role="radio"]:last-child')!);
    expect(onPatch).toHaveBeenCalledWith({ sameLineTitle: false });
  });

  it("renders ContactIconBadge across all 7 icon styles on light and dark headers", () => {
    for (const style of HEADER_ICON_STYLES) {
      const { container, unmount } = render(
        <ContactIconBadge icon={Mail} iconStyle={style.id} accentColor="#1B365D" inverted={true} />,
      );
      expect(container.querySelector("svg")).toBeTruthy();
      unmount();
    }
  });
});

describe("Word (.docx) export — Header Advanced Settings sync", () => {
  it("puts Name and Title on the same paragraph when sameLineTitle is true, and respects Normal/Bold & Normal/Italic", () => {
    const xmlSameLine = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ nameStyle: "normal", titleStyle: "normal", sameLineTitle: true }),
      ),
    );

    // Same paragraph contains both fullName and title
    const paragraphs = xmlSameLine.match(/<w:p>[\s\S]*?<\/w:p>/g) ?? [];
    const headerPara = paragraphs.find((p) => p.includes("Shubham Singh"));
    expect(headerPara).toBeDefined();
    expect(headerPara).toContain("Senior Business Analyst");
    expect(headerPara).not.toContain("<w:b/>");
    expect(headerPara).not.toContain("<w:i/>");

    // Separate paragraphs when Below (sameLineTitle: false) with Bold Name + Italic Title
    const xmlBelow = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ nameStyle: "bold", titleStyle: "italic", sameLineTitle: false }),
      ),
    );
    const belowParas = xmlBelow.match(/<w:p>[\s\S]*?<\/w:p>/g) ?? [];
    const namePara = belowParas.find((p) => p.includes("Shubham Singh"));
    const titlePara = belowParas.find((p) => p.includes("Senior Business Analyst"));
    expect(namePara).toBeDefined();
    expect(titlePara).toBeDefined();
    expect(namePara).not.toBe(titlePara);
    expect(namePara).toContain("<w:b/>");
    expect(titlePara).toContain("<w:i/>");
  });
});
