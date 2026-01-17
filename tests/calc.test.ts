import { describe, expect, it } from "vitest";
import { DEFAULT_INPUT, calculateMetrics } from "../src/lib/calc";

describe("calculateMetrics", () => {
  it("calculates metrics for default values", () => {
    const result = calculateMetrics(DEFAULT_INPUT);

    expect(result.gross_rent_annual).toBe(720000);
    expect(result.vacancy_loss).toBeCloseTo(57600, 2);
    expect(result.net_operating_income).toBeCloseTo(554400, 2);
  });

  it("returns null payback when NOI is non-positive", () => {
    const input = {
      ...DEFAULT_INPUT,
      monthly_rent_gross: 0
    };
    const result = calculateMetrics(input);

    expect(result.net_operating_income).toBeLessThanOrEqual(0);
    expect(result.payback_years).toBeNull();
  });
});
