import { describe, expect, it, vi } from "vitest";

// `entitlements.ts` is server-only; only the pure window helper is exercised here.
vi.mock("server-only", () => ({}));

import { usageWindowFor } from "./entitlements";
import { currentUsageWindow } from "./plans";

const now = new Date("2026-11-28T10:00:00.000Z");

describe("usage window", () => {
  it("keeps the provider's cycle for a monthly subscription", () => {
    const window = usageWindowFor(
      {
        current_period_start: "2026-11-14T09:00:00.000Z",
        current_period_end: "2026-12-14T09:00:00.000Z",
      },
      now,
    );
    expect(window.start.toISOString()).toBe("2026-11-14T09:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-12-14T09:00:00.000Z");
  });

  it("resets a yearly subscription every calendar month", () => {
    const window = usageWindowFor(
      {
        current_period_start: "2026-03-01T00:00:00.000Z",
        current_period_end: "2027-03-01T00:00:00.000Z",
      },
      now,
    );
    expect(window).toEqual(currentUsageWindow(now));
  });

  it("falls back to the calendar month when the stored period has elapsed", () => {
    const window = usageWindowFor(
      {
        current_period_start: "2026-09-14T00:00:00.000Z",
        current_period_end: "2026-10-14T00:00:00.000Z",
      },
      now,
    );
    expect(window).toEqual(currentUsageWindow(now));
  });

  it("falls back to the calendar month without a subscription", () => {
    expect(usageWindowFor(null, now)).toEqual(currentUsageWindow(now));
  });
});
