import { describe, expect, it } from "vitest";
import { computePush, countPages } from "@/lib/resume-pagination";

const g = { pageHeight: 1000, gap: 30, marginTop: 50, marginBottom: 50 };

describe("resume pagination", () => {
  it("leaves a block that fits on the first page where it is", () => {
    expect(computePush(800, 950, g)).toBe(0);
  });

  it("moves a block that passes the first page to the top of the second page, after the gap", () => {
    // second sheet starts at 1030, its content at 1080
    expect(computePush(900, 980, g)).toBe(180);
  });

  it("moves a block that passes the second page to the third page", () => {
    expect(computePush(1950, 2000, g)).toBe(2 * 1030 + 50 - 1950);
  });

  it("does not move a block that is taller than a whole page", () => {
    expect(computePush(100, 1200, g)).toBe(0);
  });

  it("counts one sheet per page of content", () => {
    expect(countPages(0, g)).toBe(1);
    expect(countPages(950, g)).toBe(1);
    expect(countPages(1100, g)).toBe(2);
    expect(countPages(2030, g)).toBe(2);
    expect(countPages(2100, g)).toBe(3);
  });
});
