import { describe, expect, it } from "vitest";
import {
  DEFAULT_COLUMNS_SPLIT_WIDTHS,
  DEFAULT_ENTRY_LAYOUT,
  MAX_SPLIT_SIDE,
  MIN_SPLIT_MIDDLE,
  MIN_SPLIT_SIDE,
  adjustThreeWaySplit,
  adjustTwoWaySplit,
  entryListGlyph,
  entryTextStyleClasses,
  hasNarrowResumeColumn,
  isColumnNarrow,
  normalizeEntryLayoutConfig,
} from "@/lib/entry-layout";

describe("entry-layout", () => {
  it("normalizes missing or legacy configs with backward compatibility", () => {
    const def = normalizeEntryLayoutConfig(undefined);
    expect(def).toEqual(DEFAULT_ENTRY_LAYOUT);

    const legacyRegular = normalizeEntryLayoutConfig({ italicCompany: false });
    expect(legacyRegular.subtitleStyle).toBe("regular");
    expect(legacyRegular.italicCompany).toBe(false);

    const boldItalic = normalizeEntryLayoutConfig({ subtitleStyle: "bold-italic" });
    expect(boldItalic.subtitleStyle).toBe("bold-italic");
    expect(boldItalic.italicCompany).toBe(true);
  });

  it("clamps two-way splits within bounds", () => {
    expect(adjustTwoWaySplit(54, 1, 25, 75)).toBe(55);
    expect(adjustTwoWaySplit(75, 1, 25, 75)).toBe(75);
    expect(adjustTwoWaySplit(25, -1, 25, 75)).toBe(25);
  });

  it("adjusts three-way split widths while preserving sum === 100 and bounds", () => {
    const start = { ...DEFAULT_COLUMNS_SPLIT_WIDTHS }; // 18 / 64 / 18
    const afterLeft = adjustThreeWaySplit(start, "left");
    expect(afterLeft).toEqual({ left: 19, middle: 63, right: 18 });
    expect(afterLeft.left + afterLeft.middle + afterLeft.right).toBe(100);

    const afterRight = adjustThreeWaySplit(afterLeft, "right");
    expect(afterRight).toEqual({ left: 19, middle: 62, right: 19 });

    const afterMid1 = adjustThreeWaySplit(afterRight, "middle");
    expect(afterMid1.left + afterMid1.middle + afterMid1.right).toBe(100);
    expect(afterMid1.middle).toBe(63);

    // Respects side max & middle min
    let cur = { ...start };
    for (let i = 0; i < 40; i++) cur = adjustThreeWaySplit(cur, "left");
    expect(cur.left).toBeLessThanOrEqual(MAX_SPLIT_SIDE);
    expect(cur.middle).toBeGreaterThanOrEqual(MIN_SPLIT_MIDDLE);
    expect(cur.left + cur.middle + cur.right).toBe(100);

    // Respects side min when growing middle
    cur = { ...start };
    for (let i = 0; i < 40; i++) cur = adjustThreeWaySplit(cur, "middle");
    expect(cur.left).toBe(MIN_SPLIT_SIDE);
    expect(cur.right).toBe(MIN_SPLIT_SIDE);
    expect(cur.middle).toBe(80);
  });

  it("detects narrow columns below 60%", () => {
    expect(isColumnNarrow(59)).toBe(true);
    expect(isColumnNarrow(60)).toBe(false);
    expect(hasNarrowResumeColumn({ columns: "one", headerPosition: "top", leftWidth: 50 })).toBe(
      false,
    );
    expect(hasNarrowResumeColumn({ columns: "two", headerPosition: "top", leftWidth: 50 })).toBe(
      true,
    );
    expect(hasNarrowResumeColumn({ columns: "two", headerPosition: "right", leftWidth: 65 })).toBe(
      true,
    );
  });

  it("maps typography styles including bold-italic and list glyphs", () => {
    expect(entryTextStyleClasses("regular")).toBe("font-normal not-italic");
    expect(entryTextStyleClasses("bold")).toBe("font-bold not-italic");
    expect(entryTextStyleClasses("italic")).toBe("font-normal italic");
    expect(entryTextStyleClasses("bold-italic")).toBe("font-bold italic");
    expect(entryListGlyph("bullet")).toBe("•");
    expect(entryListGlyph("hyphen")).toBe("–");
  });
});
