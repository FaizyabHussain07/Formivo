import { describe, expect, it } from "vitest";

import {
  ANNUAL_DISCOUNT_PERCENT,
  PLANS,
  formatMoney,
  isBillingInterval,
  priceFor,
  yearlyMonthlyEquivalent,
  yearlySaving,
} from "./plans";

describe("yearly pricing", () => {
  it("charges the documented yearly prices", () => {
    expect(PLANS.light.priceYearly).toBe(90);
    expect(PLANS.pro.priceYearly).toBe(190);
    expect(PLANS.agency.priceYearly).toBe(490);
  });

  it("computes the two-months-free saving", () => {
    expect(yearlySaving("light")).toBe(18);
    expect(yearlySaving("pro")).toBe(38);
    expect(yearlySaving("agency")).toBe(98);
    expect(yearlySaving("free")).toBe(0);
  });

  it("expresses the yearly price as a monthly rate", () => {
    expect(yearlyMonthlyEquivalent("light")).toBe(7.5);
    expect(yearlyMonthlyEquivalent("pro")).toBe(15.83);
    expect(yearlyMonthlyEquivalent("agency")).toBe(40.83);
  });

  it("selects the price for the interval", () => {
    expect(priceFor("pro", "month")).toBe(19);
    expect(priceFor("pro", "year")).toBe(190);
  });

  it("keeps a two-month discount of 16.67 percent", () => {
    expect(ANNUAL_DISCOUNT_PERCENT).toBe(16.67);
    for (const key of ["light", "pro", "agency"] as const) {
      const ratio = yearlySaving(key) / (PLANS[key].priceMonthly * 12);
      expect(Math.round(ratio * 10000) / 100).toBe(16.67);
    }
  });

  it("formats money without trailing zeros", () => {
    expect(formatMoney(90)).toBe("$90");
    expect(formatMoney(7.5)).toBe("$7.50");
  });

  it("recognises only the two intervals", () => {
    expect(isBillingInterval("month")).toBe(true);
    expect(isBillingInterval("year")).toBe(true);
    expect(isBillingInterval("week")).toBe(false);
  });
});
