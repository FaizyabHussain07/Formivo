import { createHmac } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

// `polar.ts` is server-only. The webhook signature helper it wraps is pure, so the test
// exercises the real SDK verification without a database or network.
vi.mock("server-only", () => ({}));

const SECRET = `whsec_${Buffer.from("formivo-test-secret").toString("base64")}`;

async function sign(body: string, id = "msg_test_1", timestamp = Math.floor(Date.now() / 1000)) {
  const key = Buffer.from(SECRET.replace(/^whsec_/, ""), "base64");
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
  return {
    "webhook-id": id,
    "webhook-timestamp": String(timestamp),
    "webhook-signature": `v1,${signature}`,
  };
}

const payload = JSON.stringify({
  type: "subscription.created",
  timestamp: new Date().toISOString(),
  data: { id: "sub_1", status: "active" },
});

describe("Polar webhook verification", () => {
  it("accepts a correctly signed delivery", async () => {
    const { webhooks } = await import("@polar-sh/sdk/2026-10");
    const event = await webhooks.validateEvent(payload, await sign(payload), SECRET);
    expect(event.type).toBe("subscription.created");
  });

  it("rejects a body changed after signing", async () => {
    const { webhooks } = await import("@polar-sh/sdk/2026-10");
    const headers = await sign(payload);
    await expect(webhooks.validateEvent(`${payload} `, headers, SECRET)).rejects.toBeTruthy();
  });

  it("rejects a signature made with another secret", async () => {
    const { webhooks } = await import("@polar-sh/sdk/2026-10");
    const key = Buffer.from("another-secret").toString("base64");
    const id = "msg_test_2";
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", key)
      .update(`${id}.${timestamp}.${payload}`)
      .digest("base64");
    await expect(
      webhooks.validateEvent(
        payload,
        {
          "webhook-id": id,
          "webhook-timestamp": String(timestamp),
          "webhook-signature": `v1,${signature}`,
        },
        SECRET,
      ),
    ).rejects.toBeTruthy();
  });

  it("rejects a missing signature", async () => {
    const { webhooks } = await import("@polar-sh/sdk/2026-10");
    await expect(
      webhooks.validateEvent(
        payload,
        { "webhook-id": "", "webhook-timestamp": "", "webhook-signature": "" },
        SECRET,
      ),
    ).rejects.toBeTruthy();
  });
});

describe("out-of-order webhook deliveries", () => {
  it("ignores a delivery older than the stored subscription state", async () => {
    const { isStaleSubscriptionEvent } = await import("./polar");
    expect(isStaleSubscriptionEvent("2026-11-01T00:00:00Z", "2026-11-10T00:00:00Z")).toBe(true);
  });

  it("accepts newer or equally recent deliveries", async () => {
    const { isStaleSubscriptionEvent } = await import("./polar");
    expect(isStaleSubscriptionEvent("2026-11-10T00:00:01Z", "2026-11-10T00:00:00Z")).toBe(false);
    expect(isStaleSubscriptionEvent("2026-11-10T00:00:00Z", "2026-11-10T00:00:00Z")).toBe(false);
  });

  it("falls through when either side has no usable timestamp", async () => {
    const { isStaleSubscriptionEvent } = await import("./polar");
    expect(isStaleSubscriptionEvent(null, "2026-11-10T00:00:00Z")).toBe(false);
    expect(isStaleSubscriptionEvent("2026-11-01T00:00:00Z", null)).toBe(false);
    expect(isStaleSubscriptionEvent("not-a-date", "2026-11-10T00:00:00Z")).toBe(false);
  });
});

describe("plan configuration", () => {
  it("keeps Free without export and without checkout", async () => {
    const { PLANS, isPaidPlan } = await import("./plans");
    expect(PLANS.free.canExportSubmissions).toBe(false);
    expect(isPaidPlan("free")).toBe(false);
    expect(isPaidPlan("light")).toBe(true);
  });

  it("falls back to Free for unknown plan keys and product ids", async () => {
    const { planFor } = await import("./plans");
    const { planForProductId } = await import("./polar");
    expect(planFor("enterprise").key).toBe("free");
    expect(planForProductId("00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(planForProductId(undefined)).toBeNull();
  });
});
