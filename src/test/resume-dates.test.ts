import { describe, expect, it } from "vitest";

import {
  DATE_FORMAT_OPTIONS,
  DEFAULT_DATE_FORMAT,
  formatDateRange,
  formatSingleDate,
  type DateFormatId,
} from "@/lib/resume-dates";

describe("formatSingleDate", () => {
  const cases: Array<[DateFormatId, string]> = [
    ["MMMM YYYY", "September 2023"],
    ["MMM YYYY", "Sep 2023"],
    ["MMM, YYYY", "Sep, 2023"],
    ["MMM 'YY", "Sep '23"],
    ["MM/YYYY", "09/2023"],
    ["MM/YY", "09/23"],
    ["MM.YYYY", "09.2023"],
    ["MM-YYYY", "09-2023"],
    ["YYYY-MM", "2023-09"],
    ["YYYY/MM", "2023/09"],
    ["DD MMM YYYY", "01 Sep 2023"],
    ["MMM DD, YYYY", "Sep 01, 2023"],
    ["DD/MM/YYYY", "01/09/2023"],
    ["MM/DD/YYYY", "09/01/2023"],
    ["YYYY", "2023"],
  ];

  it.each(cases)("formats YYYY-MM with %s as %s", (format, expected) => {
    expect(formatSingleDate("2023-09", format)).toBe(expected);
  });

  it("uses the provided day for full YYYY-MM-DD inputs on day-bearing formats", () => {
    expect(formatSingleDate("2023-09-15", "DD MMM YYYY")).toBe("15 Sep 2023");
    expect(formatSingleDate("2023-09-15", "MMM DD, YYYY")).toBe("Sep 15, 2023");
    expect(formatSingleDate("2023-09-15", "DD/MM/YYYY")).toBe("15/09/2023");
    expect(formatSingleDate("2023-09-15", "MM/DD/YYYY")).toBe("09/15/2023");
  });

  it("returns the year when only a year is provided", () => {
    expect(formatSingleDate("2023", "MMMM YYYY")).toBe("2023");
    expect(formatSingleDate("2023", "MM.YYYY")).toBe("2023");
  });

  it("handles empty inputs and falls back to the default format for unknown keys", () => {
    expect(formatSingleDate("")).toBe("");
    expect(formatSingleDate(undefined)).toBe("");
    expect(formatSingleDate("2023-09")).toBe("Sep 2023");
    expect(formatSingleDate("2023-09", "UNKNOWN")).toBe("Sep 2023");
  });
});

describe("formatDateRange", () => {
  it("formats start and end dates with the chosen format", () => {
    expect(formatDateRange("2021-01", "2023-09", false, "MMMM YYYY")).toBe(
      "January 2021 – September 2023",
    );
    expect(formatDateRange("2021-01", "2023-09", false, "MM.YYYY")).toBe("01.2021 – 09.2023");
    expect(formatDateRange("2021-01", "2023-09", false, "MMM 'YY")).toBe("Jan '21 – Sep '23");
  });

  it("renders Present when present is true", () => {
    expect(formatDateRange("2022-04", "", true, "YYYY-MM")).toBe("2022-04 – Present");
  });

  it("handles single-sided and empty ranges", () => {
    expect(formatDateRange("2022-04", "", false, "MM/YY")).toBe("04/22");
    expect(formatDateRange("", "2023-09", false, "YYYY")).toBe("2023");
    expect(formatDateRange("", "", false, DEFAULT_DATE_FORMAT)).toBe("");
  });
});

describe("DATE_FORMAT_OPTIONS", () => {
  it("preserves all legacy format values and generates labels with examples", () => {
    const values = DATE_FORMAT_OPTIONS.map((option) => option.value);
    expect(values).toContain("MMM YYYY");
    expect(values).toContain("DD MMM YYYY");
    expect(values).toContain("MM/YYYY");
    expect(values).toContain("YYYY");
    expect(new Set(values).size).toBe(values.length);

    for (const option of DATE_FORMAT_OPTIONS) {
      expect(option.label).toBe(`${option.value} (${option.example})`);
    }
  });
});
