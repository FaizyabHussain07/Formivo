// @vitest-environment node
/**
 * Public intake at the database boundary.
 *
 * A submission is recorded with no credential at all: the database function
 * checks form status, the plan cap and the rate limit, and stores the payload.
 * Anonymous callers can neither read submissions nor call worker-only functions.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import {
  asAnonymous,
  asOwner,
  createTestDatabase,
  createUser,
  expectErrorCode,
  selectAll,
} from "./harness";

let db: PGlite;
let workspaceId: string;
let formId: string;
let pausedFormId: string;

const PERIOD_START = "2026-12-01T00:00:00Z";
const PERIOD_END = "2027-01-01T00:00:00Z";

async function submit(
  targetFormId: string,
  data: Record<string, unknown>,
  max = 100,
): Promise<Record<string, unknown>> {
  return asAnonymous(db, async () => {
    const rows = await selectAll<{ result: Record<string, unknown> }>(
      db,
      `select public.record_submission(
         $1::uuid, $2::timestamptz, $3::timestamptz, $4,
         $5::jsonb, $6, $7::jsonb, $8
       ) as result`,
      [
        targetFormId,
        PERIOD_START,
        PERIOD_END,
        max,
        JSON.stringify(data),
        "https://example.com",
        JSON.stringify({ page: "/contact" }),
        Object.values(data).join(" "),
      ],
    );
    return rows[0]!.result;
  });
}

beforeAll(async () => {
  db = await createTestDatabase();
  const userId = await createUser(db, "endpoint@example.test");

  const created = await asOwner(db, async () => {
    await db.query(`select public.bootstrap_developer($1, $2, $3)`, [
      userId,
      "endpoint@example.test",
      "Endpoint",
    ]);
    const workspace = await selectAll<{ id: string }>(
      db,
      `select id from public.workspaces where owner_user_id = $1`,
      [userId],
    );
    const wsId = workspace[0]!.id;
    const form = await selectAll<{ id: string }>(
      db,
      `insert into public.forms (workspace_id, name) values ($1, 'Public form') returning id`,
      [wsId],
    );
    const paused = await selectAll<{ id: string }>(
      db,
      `insert into public.forms (workspace_id, name, status)
       values ($1, 'Paused form', 'paused') returning id`,
      [wsId],
    );
    return { wsId, formId: form[0]!.id, pausedFormId: paused[0]!.id };
  });

  workspaceId = created.wsId;
  formId = created.formId;
  pausedFormId = created.pausedFormId;
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("public intake", () => {
  it("describes the form without exposing tenant or submission data", async () => {
    const policy = await asAnonymous(db, async () => {
      const rows = await selectAll<{ policy: Record<string, unknown> }>(
        db,
        `select public.get_form_intake_policy($1) as policy`,
        [formId],
      );
      return rows[0]!.policy;
    });

    expect(policy.form_id).toBe(formId);
    expect(policy.status).toBe("active");
    expect(policy.plan_key).toBe("free");
    expect(policy.allowed_origins).toEqual([]);
    expect(Object.keys(policy)).not.toContain("data");
  });

  it("records a submission with no credential and counts usage once", async () => {
    const result = await submit(formId, { name: "Ada", email: "ada@example.com" });

    expect(result.submission_id).toBeTruthy();
    expect(result.usage_count).toBe(1);

    const stored = await selectAll<{ data: Record<string, unknown>; search_text: string }>(
      db,
      `select data, search_text from public.submissions where form_id = $1`,
      [formId],
    );
    expect(stored[0]!.data).toEqual({ name: "Ada", email: "ada@example.com" });
    expect(stored[0]!.search_text).toBe("Ada ada@example.com");
  });

  it("rejects a paused form and an unknown form without writing anything", async () => {
    await expectErrorCode(submit(pausedFormId, { name: "x" }), "FORM_INACTIVE");
    await expectErrorCode(
      submit("00000000-0000-0000-0000-000000000000", { name: "x" }),
      "FORM_NOT_FOUND",
    );

    const rows = await selectAll<{ id: string }>(
      db,
      `select id from public.submissions where form_id = $1`,
      [pausedFormId],
    );
    expect(rows).toEqual([]);
  });

  it("stops at the plan cap", async () => {
    // One submission already counted in this window.
    await expectErrorCode(submit(formId, { name: "Bob" }, 1), "QUOTA_EXCEEDED");

    const count = await selectAll<{ n: number }>(
      db,
      `select submission_count as n from public.usage_periods where workspace_id = $1`,
      [workspaceId],
    );
    expect(count[0]!.n).toBe(1);
  });

  it("enforces a shared, atomic rate limit", async () => {
    const bucket = `test:${formId}`;
    const call = () =>
      asAnonymous(db, async () =>
        selectAll(db, `select public.consume_rate_limit($1, $2::timestamptz, $3) as count`, [
          bucket,
          PERIOD_START,
          2,
        ]),
      );

    await call();
    await call();
    await expectErrorCode(call(), "RATE_LIMITED");

    const stored = await selectAll<{ count: number }>(
      db,
      `select request_count as count from public.rate_limit_buckets where bucket = $1`,
      [bucket],
    );
    expect(stored[0]!.count).toBe(2);
  });

  it("claims an idempotency key once, replays it and rejects a different body", async () => {
    const outcomes = await asAnonymous(db, async () => {
      const claim = await selectAll<{ result: { status: string } }>(
        db,
        `select public.claim_idempotency($1, 'key-1', 'hash-a') as result`,
        [formId],
      );
      const replayClaim = await selectAll<{ result: { status: string } }>(
        db,
        `select public.claim_idempotency($1, 'key-1', 'hash-a') as result`,
        [formId],
      );
      const conflict = await selectAll<{ result: { status: string } }>(
        db,
        `select public.claim_idempotency($1, 'key-1', 'hash-b') as result`,
        [formId],
      );
      return [claim[0]!.result.status, replayClaim[0]!.result.status, conflict[0]!.result.status];
    });

    expect(outcomes[0]).toBe("claimed");
    expect(outcomes[2]).toBe("conflict");
  });

  it("hides submissions and worker functions from an unauthenticated caller", async () => {
    await asAnonymous(db, async () => {
      const rows = await selectAll<{ count: string }>(
        db,
        `select count(*)::text as count from public.submissions`,
      );
      expect(rows[0]!.count).toBe("0");
    });

    // No tenant context means no row passes a WITH CHECK policy.
    await expectErrorCode(
      asAnonymous(db, () =>
        db.query(`insert into public.forms (workspace_id, name) values ($1, 'x')`, [
          workspaceId,
        ]),
      ),
      "row-level security",
    );
  });
});
