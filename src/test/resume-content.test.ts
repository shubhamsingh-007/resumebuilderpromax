import { describe, expect, it } from "vitest";

import {
  createUniqueId,
  isSectionVisible,
  isValidResumeJson,
  normalizeSectionVisibility,
  reorderSectionSubheadings,
  updateSubheadingVisibility,
  type ResumeContentSection,
} from "@/lib/resume-content";

function experience(): ResumeContentSection {
  return {
    id: "work",
    type: "experience",
    visible: true,
    items: [
      { id: "first", visible: true },
      { id: "second", visible: true },
    ],
  };
}

describe("Content subheading visibility", () => {
  it("treats entries in existing saved resumes as visible", () => {
    const legacy: ResumeContentSection = {
      ...experience(),
      items: [{ id: "legacy-first" }, { id: "legacy-second" }],
    };
    const normalized = normalizeSectionVisibility(legacy);

    expect(normalized.items?.map((item) => item.visible)).toEqual([true, true]);
    expect(isSectionVisible(normalized)).toBe(true);
  });

  it("hides the main heading after its last visible subheading is hidden", () => {
    const oneHidden = updateSubheadingVisibility(experience(), "first", false);
    const allHidden = updateSubheadingVisibility(oneHidden, "second", false);

    expect(isSectionVisible(oneHidden)).toBe(true);
    expect(allHidden.visible).toBe(false);
    expect(isSectionVisible(allHidden)).toBe(false);
  });

  it("restores the main heading when any subheading is shown", () => {
    const hidden = updateSubheadingVisibility(
      updateSubheadingVisibility(experience(), "first", false),
      "second",
      false,
    );
    const restored = updateSubheadingVisibility(hidden, "second", true);

    expect(restored.visible).toBe(true);
    expect(isSectionVisible(restored)).toBe(true);
  });

  it("uses summary visibility as the Summary section's single subheading", () => {
    const summary: ResumeContentSection = {
      id: "summary-section",
      type: "summary",
      visible: true,
    };
    const hidden = updateSubheadingVisibility(summary, "summary", false);

    expect(isSectionVisible(hidden)).toBe(false);
    expect(isSectionVisible(updateSubheadingVisibility(hidden, "summary", true))).toBe(true);
  });
});

describe("Content subheading ordering", () => {
  it("moves the dragged subheading without changing another section", () => {
    const other = experience();
    const reordered = reorderSectionSubheadings(experience(), "second", "first");

    expect(reordered.items?.map((item) => item.id)).toEqual(["second", "first"]);
    expect(other.items?.map((item) => item.id)).toEqual(["first", "second"]);
  });

  it("reorders skill groups with the same subheading rule", () => {
    const skills: ResumeContentSection = {
      id: "skills",
      type: "skills",
      visible: true,
      skills: [{ id: "core" }, { id: "tools" }],
    };

    expect(
      reorderSectionSubheadings(skills, "tools", "core").skills?.map((group) => group.id),
    ).toEqual(["tools", "core"]);
  });
});

describe("JSON backup validation & collision-free IDs (F-15)", () => {
  it("rejects primitives, arrays, and empty/unrelated objects", () => {
    expect(isValidResumeJson(null)).toBe(false);
    expect(isValidResumeJson("hello")).toBe(false);
    expect(isValidResumeJson(123)).toBe(false);
    expect(isValidResumeJson([])).toBe(false);
    expect(isValidResumeJson({})).toBe(false);
    expect(isValidResumeJson({ foo: "bar" })).toBe(false);
    expect(isValidResumeJson({ personal: "invalid" })).toBe(false);
  });

  it("accepts valid Resume Typeset JSON backup objects", () => {
    expect(isValidResumeJson({ personal: { fullName: "Alex" }, sections: [] })).toBe(true);
    expect(isValidResumeJson({ sections: [] })).toBe(true);
    expect(isValidResumeJson({ customize: { colors: { primary: "#000" } } })).toBe(true);
  });

  it("generates unique IDs even when called rapidly in the same millisecond", () => {
    const ids = new Set(Array.from({ length: 50 }, () => createUniqueId("item")));
    expect(ids.size).toBe(50);
    for (const id of ids) {
      expect(id.startsWith("item-")).toBe(true);
    }
  });
});
