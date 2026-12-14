import { describe, expect, it, vi } from "vitest";

// `analytics.ts` is server-only; the range helpers are pure.
vi.mock("server-only", () => ({}));
// The module reaches the database and the auth SDK only through these imports.
vi.mock("@/lib/auth/session", () => ({ requireUserId: vi.fn() }));
vi.mock("@/lib/db/tenant", () => ({ withTenant: vi.fn() }));

import { ANALYTICS_RANGES, clampAnalyticsRange, parseAnalyticsRange } from "./analytics";
import { PLANS } from "./billing/plans";

describe("analytics ranges", () => {
  it("parses only the offered ranges and defaults to 30 days", () => {
    expect(parseAnalyticsRange("7")).toBe(7);
    expect(parseAnalyticsRange("90")).toBe(90);
    expect(parseAnalyticsRange("365")).toBe(365);
    expect(parseAnalyticsRange("730")).toBe(730);
    expect(parseAnalyticsRange("1000")).toBe(30);
    expect(parseAnalyticsRange(null)).toBe(30);
  });

  it("lowers a request to the plan maximum instead of raising it", () => {
    expect(clampAnalyticsRange(365, PLANS.free.analyticsDays)).toBe(30);
    expect(clampAnalyticsRange(30, PLANS.light.analyticsDays)).toBe(30);
    expect(clampAnalyticsRange(365, PLANS.light.analyticsDays)).toBe(90);
    expect(clampAnalyticsRange(730, PLANS.pro.analyticsDays)).toBe(365);
    expect(clampAnalyticsRange(730, PLANS.agency.analyticsDays)).toBe(730);
  });

  it("gives every plan at least the free window and paid plans a longer one", () => {
    expect(PLANS.free.analyticsDays).toBe(30);
    expect(PLANS.light.analyticsDays).toBeGreaterThan(PLANS.free.analyticsDays);
    expect(PLANS.pro.analyticsDays).toBeGreaterThan(PLANS.light.analyticsDays);
    expect(PLANS.agency.analyticsDays).toBeGreaterThan(PLANS.pro.analyticsDays);
    expect(PLANS.agency.analyticsDays).toBe(ANALYTICS_RANGES[ANALYTICS_RANGES.length - 1]);
  });
});
