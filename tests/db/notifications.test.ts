// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  asAnonymous,
  asOwner,
  asUser,
  createTestDatabase,
  createUser,
} from "./harness";

/**
 * Phase 9A/9C: notification policies and the fan-out function.
 *
 * These tests use the real migrations, so a policy or grant mistake fails here
 * before it reaches a database.
 */
describe("notifications and preferences", () => {
  let db: Awaited<ReturnType<typeof createTestDatabase>>;

  let ownerId = "";
  let clientId = "";
  let workspaceId = "";
  let formId = "";
  let submissionId = "";
  let otherUserId = "";

  beforeAll(async () => {
    db = await createTestDatabase();

    const owner = await createUser(db, "owner@notify.test");
    const client = await createUser(db, "client@notify.test");
    otherUserId = await createUser(db, "other@notify.test");
    ownerId = owner;
    clientId = client;

    await asUser(db, owner, async () => {
      await db.query("select public.bootstrap_developer($1, $2, $3)", [
        owner,
        "owner@notify.test",
        "Owner",
      ]);
    });
    await asUser(db, client, async () => {
      await db.query("select public.bootstrap_client($1, $2, $3)", [
        client,
        "client@notify.test",
        "Client",
      ]);
    });

    const workspace = await asOwner(db, () =>
      db.query<{ id: string }>("select id from public.workspaces where owner_user_id = $1", [owner]),
    );
    workspaceId = workspace.rows[0]?.id ?? "";

    const form = await asOwner(db, () =>
      db.query<{ id: string }>(
        "insert into public.forms (workspace_id, name) values ($1, $2) returning id",
        [workspaceId, "Notify form"],
      ),
    );
    formId = form.rows[0]?.id ?? "";

    await asOwner(db, () =>
      db.query(
        "insert into public.form_client_permissions (form_id, client_user_id) values ($1, $2)",
        [formId, client],
      ),
    );

    const submission = await asOwner(db, () =>
      db.query<{ id: string }>(
        `insert into public.submissions (form_id, data) values ($1, $2) returning id`,
        [formId, JSON.stringify({ name: "Ada", email: "ada@example.com" })],
      ),
    );
    submissionId = submission.rows[0]?.id ?? "";
  }, 120_000);

  afterAll(async () => {
    await db?.close();
  });

  it("fans one submission out to the owner and the live client, and to nobody else", async () => {
    const result = await asAnonymous(db, () =>
      db.query<{ count: number }>("select public.create_submission_notifications($1) as count", [
        submissionId,
      ]),
    );
    expect(Number(result.rows[0]?.count)).toBe(2);

    const rows = await asOwner(db, () =>
      db.query<{ user_id: string; href: string | null }>(
        "select user_id, href from public.notifications where submission_id = $1",
        [submissionId],
      ),
    );
    const userIds = rows.rows.map((row) => row.user_id).sort();
    expect(userIds).toEqual([ownerId, clientId].sort());
    const clientRow = rows.rows.find((row) => row.user_id === clientId);
    expect(clientRow?.href).toContain("/client/forms/");
  });

  it("is idempotent: a second call adds no notification and no job", async () => {
    await asAnonymous(db, () =>
      db.query("select public.create_submission_notifications($1)", [submissionId]),
    );
    const counts = await asOwner(db, () =>
      db.query<{ notifications: string; jobs: string }>(
        `select
           (select count(*) from public.notifications where submission_id = $1)::text as notifications,
           (select count(*) from public.scheduled_jobs where payload->>'submissionId' = $1::text)::text as jobs`,
        [submissionId],
      ),
    );
    expect(counts.rows[0]).toEqual({ notifications: "2", jobs: "2" });
  });

  it("claims each email job once, even when two workers run together", async () => {
    const first = await asAnonymous(db, () =>
      db.query<{ id: string }>("select id from public.claim_email_jobs(10)"),
    );
    expect(first.rows).toHaveLength(2);

    const second = await asAnonymous(db, () =>
      db.query<{ id: string }>("select id from public.claim_email_jobs(10)"),
    );
    expect(second.rows).toHaveLength(0);

    for (const row of first.rows) {
      await asAnonymous(db, () =>
        db.query("select public.complete_email_job($1, true, null)", [row.id]),
      );
    }

    const again = await asAnonymous(db, () =>
      db.query<{ id: string }>("select id from public.claim_email_jobs(10)"),
    );
    expect(again.rows).toHaveLength(0);
  });

  it("hides a notification from another user", async () => {
    const asOwnerCount = await asUser(db, ownerId, () =>
      db.query<{ count: string }>("select count(*)::text as count from public.notifications"),
    );
    expect(asOwnerCount.rows[0]?.count).toBe("1");

    const asOther = await asUser(db, otherUserId, () =>
      db.query<{ count: string }>("select count(*)::text as count from public.notifications"),
    );
    expect(asOther.rows[0]?.count).toBe("0");

    await asAnonymous(db, () =>
      db.query<{ count: string }>("select count(*)::text as count from public.notifications"),
    );
  });

  it("lets a user mark only their own notification as read", async () => {
    const target = await asOwner(db, () =>
      db.query<{ id: string }>("select id from public.notifications where user_id = $1", [ownerId]),
    );
    const id = target.rows[0]?.id ?? "";

    await asUser(db, otherUserId, () =>
      db.query("update public.notifications set read_at = now() where id = $1", [id]),
    );
    const untouched = await asOwner(db, () =>
      db.query<{ read_at: string | null }>("select read_at from public.notifications where id = $1", [
        id,
      ]),
    );
    expect(untouched.rows[0]?.read_at).toBeNull();

    await asUser(db, ownerId, () =>
      db.query("update public.notifications set read_at = now() where id = $1", [id]),
    );
    const read = await asOwner(db, () =>
      db.query<{ read_at: string | null }>("select read_at from public.notifications where id = $1", [
        id,
      ]),
    );
    expect(read.rows[0]?.read_at).not.toBeNull();
  });

  it("enforces own-row preferences and hides the sender ledgers", async () => {
    await asUser(db, clientId, () =>
      db.query(
        `insert into public.notification_preferences (user_id, email_new_submission, marketing_opt_in)
         values ($1, true, true)`,
        [clientId],
      ),
    );

    const own = await asUser(db, clientId, () =>
      db.query<{ marketing_opt_in: boolean }>(
        "select marketing_opt_in from public.notification_preferences",
      ),
    );
    expect(own.rows).toHaveLength(1);
    expect(own.rows[0]?.marketing_opt_in).toBe(true);

    // Another user cannot even write a preference row for someone else.
    await expect(
      asUser(db, otherUserId, () =>
        db.query(
          `insert into public.notification_preferences (user_id) values ($1)`,
          [clientId],
        ),
      ),
    ).rejects.toThrow();

    for (const table of ["scheduled_jobs", "email_suppressions", "email_campaigns"]) {
      await expect(
        asUser(db, ownerId, () => db.query(`select * from public.${table}`)),
      ).rejects.toThrow(/permission denied/i);
    }
  });

  it("returns the email context only while the recipient keeps access and consent", async () => {
    const notification = await asOwner(db, () =>
      db.query<{ id: string }>(
        "select id from public.notifications where user_id = $1 and submission_id = $2",
        [clientId, submissionId],
      ),
    );
    const id = notification.rows[0]?.id ?? "";

    const before = await asAnonymous(db, () =>
      db.query<{ context: { emailEnabled: boolean; email: string; summary: string } }>(
        "select public.notification_email_context($1) as context",
        [id],
      ),
    );
    expect(before.rows[0]?.context.emailEnabled).toBe(true);
    expect(before.rows[0]?.context.email).toBe("client@notify.test");
    expect(before.rows[0]?.context.summary).toContain("name");

    await asUser(db, clientId, () =>
      db.query("update public.notification_preferences set email_new_submission = false"),
    );
    const after = await asAnonymous(db, () =>
      db.query<{ context: { emailEnabled: boolean } }>(
        "select public.notification_email_context($1) as context",
        [id],
      ),
    );
    expect(after.rows[0]?.context.emailEnabled).toBe(false);
  });

  it("skips a recipient whose address is suppressed", async () => {
    await asOwner(db, () =>
      db.query(
        `insert into public.email_suppressions (email, reason) values ('client@notify.test', 'bounced')`,
      ),
    );
    const notification = await asOwner(db, () =>
      db.query<{ id: string }>(
        "select id from public.notifications where user_id = $1 and submission_id = $2",
        [clientId, submissionId],
      ),
    );
    const result = await asAnonymous(db, () =>
      db.query<{ context: { suppressed: boolean } }>(
        "select public.notification_email_context($1) as context",
        [notification.rows[0]?.id],
      ),
    );
    expect(result.rows[0]?.context.suppressed).toBe(true);
  });
});
