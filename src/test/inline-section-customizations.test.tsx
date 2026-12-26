import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { InlineSectionCustomizations } from "@/components/InlineSectionCustomizations";
import {
  getCustomizeNavAnchor,
  getSectionCustomizationCards,
} from "@/lib/section-customization-map";

const BASE_CUSTOMIZE = {
  document: { dateFormat: "MM/YYYY" },
  layout: { columns: "one" as const, headerPosition: "top" as const, leftWidth: 34 },
  entries: { structure: "full" as const, datePos: "right" as const },
  headings: { style: 5, capitalization: "uppercase", icons: "none" },
  font: { body: "Source Sans 3", name: "same" },
  header: {
    alignment: "left",
    arrangement: "inline",
    separator: "icon",
    iconStyle: "plain",
    nameStyle: "bold",
    titleStyle: "italic",
    sameLineTitle: true,
  },
  photo: { size: 72, shape: "circle", grayscale: false },
  links: { clickable: true, hideHttps: true, showIcons: false },
  sections: { skillsFormat: "grid", bulletStyle: "•" },
};

describe("section-customization-map", () => {
  it("maps Personal Details to Header, Name, Professional Title, Photo, and Links", () => {
    const cards = getSectionCustomizationCards("personal");
    expect(cards.map((c) => c.id)).toEqual([
      "header",
      "name",
      "professional-title",
      "photo",
      "links",
    ]);
    expect(getCustomizeNavAnchor("personal")).toBe("header");
  });

  it("maps Summary to Section Options and Section Headings", () => {
    const cards = getSectionCustomizationCards({ id: "s1", type: "summary", title: "Summary" });
    expect(cards.map((c) => c.id)).toEqual(["section-options", "headings"]);
    expect(cards[0]?.scope).toBe("section");
    expect(cards[1]?.scope).toBe("all-sections");
  });

  it("maps Work Experience and Internships to Section Options, Entry Layout, Bullet Style, Date Format, and Headings", () => {
    for (const type of ["experience", "internship"]) {
      const cards = getSectionCustomizationCards({ id: "s2", type, title: "Work Experience" });
      expect(cards.map((c) => c.id)).toEqual([
        "section-options",
        "entry-layout",
        "bullet-style",
        "date-format",
        "headings",
      ]);
    }
  });

  it("maps Education without Bullet Style and Skills/Languages/Interests to Section Options + Headings", () => {
    const edu = getSectionCustomizationCards({ id: "s3", type: "education", title: "Education" });
    expect(edu.map((c) => c.id)).toEqual([
      "section-options",
      "entry-layout",
      "date-format",
      "headings",
    ]);

    const skills = getSectionCustomizationCards({
      id: "s4",
      type: "skills",
      kind: "languages",
      title: "Languages",
    });
    expect(skills.map((c) => c.id)).toEqual(["section-options", "headings"]);
  });

  it("includes Entry Layout for Certifications/Courses/Awards only when format is rows", () => {
    const sec = { id: "s5", type: "certifications", title: "Certifications" };
    expect(getSectionCustomizationCards(sec, "rows").map((c) => c.id)).toEqual([
      "section-options",
      "entry-layout",
      "date-format",
      "headings",
    ]);
    expect(getSectionCustomizationCards(sec, "grid").map((c) => c.id)).toEqual([
      "section-options",
      "date-format",
      "headings",
    ]);
  });

  it("maps Projects, Custom sections, and Declaration cleanly with zero empty drawers", () => {
    const projects = getSectionCustomizationCards({
      id: "s6",
      type: "projects",
      title: "Projects",
    });
    expect(projects.map((c) => c.id)).toEqual([
      "entry-layout",
      "bullet-style",
      "date-format",
      "headings",
    ]);
    expect(getCustomizeNavAnchor({ id: "s6", type: "projects", title: "Projects" })).toBe(
      "entries",
    );

    const decl = getSectionCustomizationCards({
      id: "s7",
      type: "custom",
      kind: "declaration",
      title: "Declaration",
    });
    expect(decl.map((c) => c.id)).toEqual(["date-format", "headings"]);
    expect(
      getCustomizeNavAnchor({
        id: "s7",
        type: "custom",
        kind: "declaration",
        title: "Declaration",
      }),
    ).toBe("headings");
  });
});

describe("InlineSectionCustomizations component", () => {
  function makeHandlers() {
    return {
      onPatchHeader: vi.fn(),
      onPatchPhoto: vi.fn(),
      onPatchLinks: vi.fn(),
      onPatchEntries: vi.fn(),
      onPatchHeadings: vi.fn(),
      onPatchDateFormat: vi.fn(),
      onPatchBulletStyle: vi.fn(),
      onSelectNameFont: vi.fn(),
      onPreviewNameFont: vi.fn(),
      onPatchSectionOptions: vi.fn(),
      onOpenCustomizeAnchor: vi.fn(),
    };
  }

  it("starts collapsed by default and toggles between Show and Hide labels", () => {
    const handlers = makeHandlers();
    render(
      <InlineSectionCustomizations
        target="personal"
        hasPhoto={false}
        customize={BASE_CUSTOMIZE}
        defaultPhotoSize={72}
        {...handlers}
      />,
    );

    const toggle = screen.getByTestId("inline-customizations-toggle");
    expect(toggle).toHaveTextContent("Show customizations for this section");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("inline-customizations-panel")).toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent("Hide customizations for this section");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("inline-customizations-panel")).toBeInTheDocument();

    // Personal details cards rendered without duplicate Customize anchor IDs
    expect(screen.getByText("Header")).toBeInTheDocument();
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Professional Title")).toBeInTheDocument();
    expect(screen.getByText("Photo")).toBeInTheDocument();
    expect(screen.getByText("Link Styling")).toBeInTheDocument();
    expect(document.getElementById("cust-header")).toBeNull();
    expect(document.getElementById("cust-photo")).toBeNull();

    // Creative font mode triggers onSelectNameFont
    fireEvent.click(screen.getByRole("radio", { name: "Creative" }));
    expect(handlers.onSelectNameFont).toHaveBeenCalledWith("Comfortaa");
  });

  it("auto-collapses when switching to a different section and dispatches section-specific updates", () => {
    const handlers = makeHandlers();
    const expSection = {
      id: "sec-exp",
      type: "experience",
      title: "Work Experience",
      options: { order: "title-first" as const, groupPromotions: false },
    };
    const skillsSection = {
      id: "sec-skills",
      type: "skills",
      title: "Skills",
      options: { format: "grid" as const, columns: 2 },
    };

    const { rerender } = render(
      <InlineSectionCustomizations
        target={expSection}
        hasPhoto={false}
        customize={BASE_CUSTOMIZE}
        defaultPhotoSize={72}
        {...handlers}
      />,
    );

    fireEvent.click(screen.getByTestId("inline-customizations-toggle"));
    expect(screen.getByTestId("inline-customizations-panel")).toBeInTheDocument();

    // Toggle Group promotions inside Work Experience
    fireEvent.click(screen.getByLabelText("Group promotions"));
    expect(handlers.onPatchSectionOptions).toHaveBeenCalledWith("sec-exp", {
      groupPromotions: true,
    });

    // Switch to Skills -> drawer automatically resets to collapsed
    rerender(
      <InlineSectionCustomizations
        target={skillsSection}
        hasPhoto={false}
        customize={BASE_CUSTOMIZE}
        defaultPhotoSize={72}
        {...handlers}
      />,
    );
    expect(screen.getByTestId("inline-customizations-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // Expand Skills and change format to Bubble
    fireEvent.click(screen.getByTestId("inline-customizations-toggle"));
    fireEvent.click(screen.getByRole("button", { name: "Bubble" }));
    expect(handlers.onPatchSectionOptions).toHaveBeenCalledWith("sec-skills", {
      format: "bubble",
    });
  });
});
