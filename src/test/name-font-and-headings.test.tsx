import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { unzipSync, strFromU8 } from "fflate";

import {
  ALL_RESUME_FONTS,
  NAME_FONTS,
  RESUME_FONTS,
  fontStack,
  fontStylesheetUrl,
} from "@/lib/resume-fonts";
import { SECTION_HEADING_STYLES, normalizeHeadingStyle } from "@/lib/section-heading-styles";
import { FontPicker } from "@/components/FontPicker";
import { SectionHeadingStylePicker } from "@/components/SectionHeadingStylePicker";
import { generateResumeDocxBytes } from "@/lib/resume-docx";

function extractDocXml(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const docXmlBytes = files["word/document.xml"];
  if (!docXmlBytes) throw new Error("Missing word/document.xml in generated docx");
  return strFromU8(docXmlBytes);
}

const sampleResume = (overrides: Record<string, unknown> = {}) => ({
  name: "BA Resume",
  personal: {
    fullName: "Shubham Singh",
    title: "Senior Business Analyst",
    email: "shubham@example.com",
  },
  customize: {
    font: { body: "Source Sans 3", name: "same" },
    colors: { primary: "#1B365D" },
    headings: { style: 0, capitalization: "uppercase", icons: "none", centered: false },
    header: { alignment: "center" },
    ...overrides,
  },
  sections: [
    {
      id: "summary",
      type: "summary",
      title: "Summary",
      summaryText: "Experienced Business Analyst driving MedTech product delivery.",
      visible: true,
    },
    {
      id: "exp",
      type: "experience",
      title: "Work Experience",
      visible: true,
      items: [
        {
          id: "e1",
          role: "Business Analyst",
          org: "Cognizant",
          startDate: "2023-09",
          present: true,
          description: "- Led regulatory release delivery.",
        },
      ],
    },
  ],
});

describe("Curated Name Font catalog", () => {
  it("includes FlowCV display and handwritten fonts with valid Google Fonts axis URLs", () => {
    const names = NAME_FONTS.map((f) => f.name);
    for (const expected of [
      "Comfortaa",
      "Abril Fatface",
      "Amatic SC",
      "Bungee Shade",
      "Caveat",
      "Caveat Brush",
      "Elsie",
      "Lobster",
      "Pacifico",
    ]) {
      expect(names).toContain(expected);
    }

    const pacifico = ALL_RESUME_FONTS.find((f) => f.name === "Pacifico");
    expect(pacifico).toBeDefined();
    expect(fontStylesheetUrl("Pacifico")).toContain("family=Pacifico:wght@400");

    const amatic = ALL_RESUME_FONTS.find((f) => f.name === "Amatic SC");
    expect(amatic).toBeDefined();
    expect(fontStylesheetUrl("Amatic SC")).toContain("family=Amatic+SC:wght@400;700");
  });

  it("remains backwards compatible with saved body fonts used as name font", () => {
    expect(ALL_RESUME_FONTS.find((f) => f.name === "Merriweather")).toBeDefined();
    expect(fontStack("Merriweather")).toContain("'Merriweather'");
    expect(fontStack("Pacifico")).toContain("'Pacifico'");
    expect(RESUME_FONTS.length).toBeGreaterThanOrEqual(30);
  });

  it("renders a flat curated list with Same as body font when fonts prop is provided", () => {
    const onSelect = vi.fn();
    render(
      <FontPicker
        label="Name Font"
        value="same"
        fonts={NAME_FONTS}
        sameOption={{ value: "same", label: "Same as body font", previewFont: "Source Sans 3" }}
        onSelect={onSelect}
        onPreview={() => {}}
      />,
    );

    const trigger = screen.getByRole("button", { name: /Same as body font/i });
    fireEvent.click(trigger);

    expect(screen.getByRole("listbox", { name: "Name Font" })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Abril Fatface/i })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Pacifico/i })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Caveat Brush/i })).toBeTruthy();
    // Flat curated list does not render body font category headers
    expect(screen.queryByText("Sans-Serif")).toBeNull();

    fireEvent.click(screen.getByRole("option", { name: /Pacifico/i }));
    expect(onSelect).toHaveBeenCalledWith("Pacifico");
  });
});

describe("Section Heading styles (12 styles + visual thumbnail picker)", () => {
  it("preserves 0-7 and appends 8-11 with safe normalization", () => {
    expect(SECTION_HEADING_STYLES).toHaveLength(12);
    expect(SECTION_HEADING_STYLES[0]?.name).toBe("Line");
    expect(SECTION_HEADING_STYLES[7]?.name).toBe("Dotted");
    expect(SECTION_HEADING_STYLES[8]?.name).toBe("Side Lines");
    expect(SECTION_HEADING_STYLES[9]?.name).toBe("Tinted Band");
    expect(SECTION_HEADING_STYLES[10]?.name).toBe("Solid Banner");
    expect(SECTION_HEADING_STYLES[11]?.name).toBe("Wavy");

    expect(normalizeHeadingStyle(11)).toBe(11);
    expect(normalizeHeadingStyle(99)).toBe(0);
    expect(normalizeHeadingStyle(-1)).toBe(0);
    expect(normalizeHeadingStyle(undefined)).toBe(0);
  });

  it("renders 12 visual thumbnail radios without any alignment toggle", () => {
    const onChange = vi.fn();
    render(<SectionHeadingStylePicker value={5} onChange={onChange} />);

    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(12);
    expect(radios[5]?.getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByText(/center/i)).toBeNull();
    expect(screen.queryByText(/left/i)).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "Wavy" }));
    expect(onChange).toHaveBeenCalledWith(11);
  });
});

describe("Word (.docx) export — Name Font and 12 heading styles", () => {
  it("applies custom Name Font strictly to fullName and keeps title/body in bodyFont", () => {
    const xml = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({
          font: { body: "Source Sans 3", name: "Abril Fatface" },
        }),
      ),
    );

    expect(xml).toContain('w:ascii="Abril Fatface"');
    const nameIdx = xml.indexOf("Shubham Singh");
    const titleIdx = xml.indexOf("Senior Business Analyst");
    const nameSlice = xml.slice(Math.max(0, nameIdx - 300), nameIdx);
    const titleSlice = xml.slice(Math.max(0, titleIdx - 300), titleIdx);

    expect(nameSlice).toContain('w:ascii="Abril Fatface"');
    expect(titleSlice).toContain('w:ascii="Source Sans 3"');
    expect(titleSlice).not.toContain("Abril Fatface");
  });

  it("falls back to bodyFont when Name Font is 'same'", () => {
    const xml = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({
          font: { body: "Source Sans 3", name: "same" },
        }),
      ),
    );
    expect(xml).not.toContain('w:ascii="same"');
    expect(xml).toContain('w:ascii="Source Sans 3"');
  });

  it("renders distinct OOXML structures for all 12 heading styles (0..11)", () => {
    const xml7 = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ headings: { style: 7, capitalization: "uppercase" } }),
      ),
    );
    expect(xml7).toContain('w:val="dotted"');

    const xml8 = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ headings: { style: 8, capitalization: "uppercase" } }),
      ),
    );
    expect(xml8).toContain("──────  WORK EXPERIENCE  ──────");

    const xml9 = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ headings: { style: 9, capitalization: "uppercase" } }),
      ),
    );
    expect(xml9).toContain("<w:shd ");

    const xml10 = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ headings: { style: 10, capitalization: "uppercase" } }),
      ),
    );
    expect(xml10).toContain('w:fill="1B365D"');
    expect(xml10).toContain('w:color w:val="FFFFFF"');

    const xml11 = extractDocXml(
      generateResumeDocxBytes(
        sampleResume({ headings: { style: 11, capitalization: "uppercase" } }),
      ),
    );
    expect(xml11).toContain('w:val="wave"');

    for (let s = 0; s < 12; s++) {
      const xml = extractDocXml(
        generateResumeDocxBytes(
          sampleResume({ headings: { style: s, capitalization: "uppercase" } }),
        ),
      );
      expect(xml).toContain("WORK EXPERIENCE");
    }
  });
});
