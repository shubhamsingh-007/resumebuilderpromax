import { describe, expect, it } from "vitest";

import {
  DEFAULT_LEFT_WIDTH,
  addPageBreak,
  applyLayoutRowOrder,
  applyTwoColumnOrder,
  buildMixBands,
  clampLeftWidth,
  moveItemToMixSlot,
  normalizeLayoutConfig,
  removePageBreak,
  resolveSectionColumn,
  sectionLayoutRows,
  sectionsStartingNewPage,
  type LayoutSection,
} from "@/lib/resume-content";
import { computeBreakPush } from "@/lib/resume-pagination";
import {
  groupByEmployer,
  resolveSectionOptions,
  splitSkillLevel,
} from "@/lib/resume-section-options";

const sections = (): LayoutSection[] => [{ id: "summary" }, { id: "work" }, { id: "skills" }];
const shown = () => true;

describe("section order and page breaks", () => {
  it("moves a dragged section to its new place", () => {
    const next = applyLayoutRowOrder(sections(), ["work", "summary", "skills"]);
    expect(next.map((section) => section.id)).toEqual(["work", "summary", "skills"]);
  });

  it("adds a page break at the bottom and lists it as its own row", () => {
    const next = addPageBreak(sections());
    expect(sectionLayoutRows(next).map((row) => row.id)).toEqual([
      "summary",
      "work",
      "skills",
      "page-break:skills",
    ]);
  });

  it("starts the section after a page break on a new page", () => {
    const dragged = applyLayoutRowOrder(addPageBreak(sections()), [
      "summary",
      "page-break:skills",
      "work",
      "skills",
    ]);
    expect(dragged.map((section) => section.pageBreakAfter)).toEqual([true, false, false]);
    expect(sectionsStartingNewPage(dragged, shown, false)).toEqual(["work"]);
  });

  it("keeps a page break where it is when the section above it is dragged away", () => {
    const withBreak = applyLayoutRowOrder(addPageBreak(sections()), [
      "summary",
      "page-break:skills",
      "work",
      "skills",
    ]);
    const moved = applyLayoutRowOrder(withBreak, [
      "work",
      "page-break:summary",
      "summary",
      "skills",
    ]);
    expect(sectionsStartingNewPage(moved, shown, false)).toEqual(["summary"]);
  });

  it("skips hidden sections and does nothing after the last section", () => {
    const list: LayoutSection[] = [
      { id: "summary", pageBreakAfter: true },
      { id: "work" },
      { id: "skills", pageBreakAfter: true },
    ];
    expect(sectionsStartingNewPage(list, (section) => section.id !== "work", false)).toEqual([
      "skills",
    ]);
  });

  it("moves only the same column in a two-column layout, and both under a full-width first section", () => {
    const list: LayoutSection[] = [
      { id: "summary", column: "main", pageBreakAfter: true },
      { id: "skills", column: "sidebar" },
      { id: "work", column: "main" },
    ];
    expect(sectionsStartingNewPage(list, shown, true)).toEqual(["work"]);
    expect(sectionsStartingNewPage(list, shown, true, true)).toEqual(["skills", "work"]);
  });

  it("removes a page break", () => {
    const list = removePageBreak(addPageBreak(sections()), "skills");
    expect(sectionLayoutRows(list)).toHaveLength(3);
  });

  it("pushes the block after a page break to the top of the next page", () => {
    const g = { pageHeight: 1000, gap: 30, marginTop: 50, marginBottom: 50 };
    expect(computeBreakPush(400, g)).toBe(1030 + 50 - 400);
    expect(computeBreakPush(1080, g)).toBe(0);
  });
});

describe("multi-column layout config, two-column & mix helpers", () => {
  it("normalizes layout config and clamps leftWidth between 25% and 75%", () => {
    expect(normalizeLayoutConfig(undefined)).toEqual({
      columns: "one",
      headerPosition: "top",
      leftWidth: DEFAULT_LEFT_WIDTH,
    });
    expect(clampLeftWidth(10)).toBe(25);
    expect(clampLeftWidth(95)).toBe(75);
    expect(clampLeftWidth(51)).toBe(51);
  });

  it("maps legacy main/sidebar columns cleanly across one, two, and mix modes", () => {
    expect(resolveSectionColumn("sidebar", "two")).toBe("left");
    expect(resolveSectionColumn("main", "two")).toBe("right");
    expect(resolveSectionColumn("main", "mix")).toBe("full");
    expect(resolveSectionColumn("sidebar", "mix")).toBe("left");
    expect(resolveSectionColumn("right", "mix")).toBe("right");
    expect(resolveSectionColumn("left", "one")).toBe("full");
  });

  it("reorders sections across left and right columns while keeping page breaks attached", () => {
    const list: LayoutSection[] = [
      { id: "edu", column: "left" },
      { id: "skills", column: "left", pageBreakAfter: true },
      { id: "summary", column: "right" },
      { id: "work", column: "right" },
    ];
    const next = applyTwoColumnOrder(
      list,
      ["edu", "work"],
      ["summary", "page-break:skills", "skills"],
    );
    expect(next.filter((s) => s.column === "left").map((s) => s.id)).toEqual(["edu", "work"]);
    expect(
      next.filter((s) => s.column === "right").map((s) => [s.id, Boolean(s.pageBreakAfter)]),
    ).toEqual([
      ["summary", true],
      ["skills", false],
    ]);
  });

  it("groups mix sections into full-width and paired two-column bands and moves slots", () => {
    const list: LayoutSection[] = [
      { id: "summary", column: "full" },
      { id: "edu", column: "left" },
      { id: "skills", column: "right" },
      { id: "certs", column: "full" },
    ];
    const bands = buildMixBands(list);
    expect(bands).toHaveLength(3);
    expect(bands[0]).toMatchObject({ kind: "full" });
    expect(bands[1]).toMatchObject({
      kind: "pair",
      left: [{ id: "edu" }],
      right: [{ id: "skills" }],
    });
    expect(bands[2]).toMatchObject({ kind: "full" });

    const moved = moveItemToMixSlot(list, "certs", "left", 2);
    expect(moved.find((s) => s.id === "certs")?.column).toBe("left");
  });
});

describe("section customisations", () => {
  it("groups roles that follow each other at the same employer", () => {
    const groups = groupByEmployer([
      { id: "a", org: "Acme" },
      { id: "b", org: "acme " },
      { id: "c", org: "Globex" },
      { id: "d", org: "Acme" },
    ]);
    expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([
      ["a", "b"],
      ["c"],
      ["d"],
    ]);
  });

  it("keeps the earlier resume-wide skills display until a section chooses its own", () => {
    expect(resolveSectionOptions({ type: "skills" }, "pills").format).toBe("bubble");
    expect(
      resolveSectionOptions({ type: "skills", options: { format: "level", columns: 3 } }, "pills"),
    ).toMatchObject({ format: "level", columns: 3 });
  });

  it("shows the summary heading and job title first unless changed", () => {
    expect(resolveSectionOptions({ type: "summary" })).toMatchObject({
      showHeading: true,
      inHeader: false,
    });
    expect(resolveSectionOptions({ type: "experience" })).toMatchObject({
      order: "title-first",
      groupPromotions: false,
    });
  });

  it("reads a level written after a skill", () => {
    expect(splitSkillLevel("English (Native)")).toEqual({ name: "English", level: "Native" });
    expect(splitSkillLevel("Python - Advanced")).toEqual({ name: "Python", level: "Advanced" });
    expect(splitSkillLevel("SQL")).toEqual({ name: "SQL", level: "" });
  });
});
