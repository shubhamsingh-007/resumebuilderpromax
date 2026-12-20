import { describe, expect, it } from "vitest";
import {
  clampAndSnap,
  formatSliderNumber,
  inferPrecision,
} from "@/components/ui/pill-slider";

describe("PillSlider helpers", () => {
  it("clamps out-of-range values and snaps to the step grid", () => {
    expect(clampAndSnap(6, 8, 13, 0.5)).toBe(8);
    expect(clampAndSnap(18, 8, 13, 0.5)).toBe(13);
    expect(clampAndSnap(10.3, 8, 13, 0.5)).toBe(10.5);
    expect(clampAndSnap(10.2, 8, 13, 0.5)).toBe(10);
    expect(clampAndSnap(1.23, 1.05, 1.7, 0.05)).toBe(1.25);
    expect(clampAndSnap(15, 8, 26, 2)).toBe(16);
  });

  it("handles NaN safely by clamping to min", () => {
    expect(clampAndSnap(Number.NaN, 8, 13, 0.5)).toBe(8);
  });

  it("infers decimal precision from step values", () => {
    expect(inferPrecision(1)).toBe(0);
    expect(inferPrecision(2)).toBe(0);
    expect(inferPrecision(0.5)).toBe(1);
    expect(inferPrecision(0.05)).toBe(2);
  });

  it("formats numbers consistently with optional plus prefix and precision", () => {
    expect(formatSliderNumber(10, { step: 0.5 })).toBe("10");
    expect(formatSliderNumber(10.5, { step: 0.5 })).toBe("10.5");
    expect(formatSliderNumber(1.5, { step: 0.5, showPlusPrefix: true })).toBe("+1.5");
    expect(formatSliderNumber(0, { step: 0.5, showPlusPrefix: true })).toBe("+0");
    expect(formatSliderNumber(1.2, { step: 0.05, precision: 2 })).toBe("1.20");
    expect(formatSliderNumber(1.25, { step: 0.05, precision: 2 })).toBe("1.25");
  });
});
