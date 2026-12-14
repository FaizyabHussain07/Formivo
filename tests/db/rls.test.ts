// @vitest-environment node
/**
 * Tenant isolation and access control.
 *
 * Every case runs against the real migrations as `formivo_app` with a tenant
 * context, so the RLS policies evaluate exactly as they do in production.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import {
  asOwner,
  asUser,
  createTestDatabase,
  createUser,
  expectErrorCode,
  selectAll,
} from "./harness";

let db: PGlite;

const users = {
  devA: { id: "", email: "deva@example.test" },
  devB: { id: "", email: "devb@example.test" },
  clientX: { id: "", email: "clientx@example.test" },
  clientY: { id: "", email: "clienty@example.test" },
};

const workspaces = { devA: "", devB: "" };
const forms = { a1: "", b1: "" };

const PERIOD_START = "2026-12-01T00:00:00Z";
const PERIOD_END = "2027-01-01T00:00:00Z";

function token(seed: string): string {
  return seed.repeat(64).slice(0, 64);
}

async function bootstrapDeveloper(userId: string, email: string): Promise<string> {
  return asOwner(db, async () => {
    const rows = await selectAll<{ workspace_id: string }>(
      db,
      `select public.bootstrap_developer($1, $2, $3) as workspace_id`,
      [userId, email, ""],
    );
    return rows[0]!.workspace_id;
  });
}

async function bootstrapClient(userId: string, email: string): Promise<void> {
  await asOwner(db, async () => {
    await db.query(`select public.bootstrap_client($1, $2, $3)`, [userId, email, ""]);
  });
}

async function insertForm(ownerId: string, workspaceId: string, name: string): Promise<string> {
  return asUser(db, ownerId, async () => {
    const rows = await selectAll<{ id: string }>(
      db,
      `insert into public.forms (workspace_id, name) values ($1, $2) returning id`,
      [workspaceId, name],
    );
    return rows[0]!.id;
  });
}

async function invite(
  ownerId: string,
  formId: string,
  email: string,
  tokenHash: string,
  expires = "now() + interval '7 days'",
): Promise<void> {
  await asUser(db, ownerId, async () => {
    await db.query(
      `insert into public.client_invitations
         (form_id, invited_email, token_hash, invited_by_user_id, expires_at)
       values ($1, $2, $3, $4, ${expires})`,
      [formId, email, tokenHash, ownerId],
    );
  });
}

async function accept(
  tokenHash: string,
  userId: string,
  email: string,
  maxViewers = 25,
): Promise<Record<string, unknown>> {
  return asOwner(db, async () => {
    const rows = await selectAll<{ result: Record<string, unknown> }>(
      db,
      `select public.accept_client_invitation($1, $2, $3, $4) as result`,
      [tokenHash, userId, email, maxViewers],
    );
    return rows[0]!.result;
  });
}

beforeAll(async () => {
  db = await createTestDatabase();

  for (const [key, user] of Object.entries(users)) {
    users[key as keyof typeof users].id = await createUser(db, user.email);
  }

  workspaces.devA = await bootstrapDeveloper(users.devA.id, users.devA.email);
  workspaces.devB = await bootstrapDeveloper(users.devB.id, users.devB.email);
  await bootstrapClient(users.clientX.id, users.clientX.email);
  await bootstrapClient(users.clientY.id, users.clientY.email);

  forms.a1 = await insertForm(users.devA.id, workspaces.devA, "Form A1");
  forms.b1 = await insertForm(users.devB.id, workspaces.devB, "Form B1");

  await asOwner(db, async () => {
    for (const formId of [forms.a1, forms.b1]) {
      await db.query(
        `select public.record_submission(
           $1::uuid, $2::timestamptz, $3::timestamptz, 100,
           '{"name":"Lead"}'::jsonb, null, '{}'::jsonb, 'Lead'
         )`,
        [formId, PERIOD_START, PERIOD_END],
      );
    }
  });

  await invite(users.devA.id, forms.a1, users.clientX.email, token("x"));
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("developer isolation", () => {
  it("sees only their own forms", async () => {
    const visible = await asUser(db, users.devA.id, async () =>
      selectAll<{ id: string }>(db, `select id from public.forms`),
    );
    expect(visible.map((row) => row.id)).toEqual([forms.a1]);
  });

  it("cannot read another developer's submissions or invitations", async () => {
    const submissions = await asUser(db, users.devA.id, async () =>
      selectAll(db, `select id from public.submissions where form_id = $1`, [forms.b1]),
    );
    expect(submissions).toEqual([]);

    const invitations = await asUser(db, users.devA.id, async () =>
      selectAll(db, `select id from public.client_invitations where form_id = $1`, [forms.b1]),
    );
    expect(invitations).toEqual([]);
  });

  it("cannot write into another developer's workspace", async () => {
    await expectErrorCode(
      asUser(db, users.devA.id, () =>
        db.query(`insert into public.forms (workspace_id, name) values ($1, 'intruder')`, [
          workspaces.devB,
        ]),
      ),
      "row-level security",
    );

    const leaked = await asOwner(db, async () =>
      selectAll(db, `select id from public.forms where name = 'intruder'`),
    );
    expect(leaked).toEqual([]);
  });

  it("cannot update another developer's submissions", async () => {
    const result = await asUser(db, users.devA.id, async () =>
      db.query(`update public.submissions set status = 'read' where form_id = $1`, [forms.b1]),
    );
    expect(result.affectedRows ?? 0).toBe(0);
  });
});

describe("client isolation", () => {
  it("sees only the form shared with them", async () => {
    await accept(token("x"), users.clientX.id, users.clientX.email);

    const visible = await asUser(db, users.clientX.id, async () =>
      selectAll<{ id: string }>(db, `select id from public.forms`),
    );
    expect(visible.map((row) => row.id)).toEqual([forms.a1]);

    const submissions = await asUser(db, users.clientX.id, async () =>
      selectAll(db, `select id from public.submissions where form_id = $1`, [forms.a1]),
    );
    expect(submissions).toHaveLength(1);

    const otherForm = await asUser(db, users.clientX.id, async () =>
      selectAll(db, `select id from public.submissions where form_id = $1`, [forms.b1]),
    );
    expect(otherForm).toEqual([]);
  });

  it("cannot read workspaces, billing, usage or invitations", async () => {
    for (const table of ["workspaces", "subscriptions", "usage_periods", "client_invitations"]) {
      const rows = await asUser(db, users.clientX.id, async () =>
        selectAll(db, `select * from public.${table}`),
      );
      expect(rows).toEqual([]);
    }
  });

  it("cannot write forms, submissions or permissions", async () => {
    await expectErrorCode(
      asUser(db, users.clientX.id, () =>
        db.query(`insert into public.forms (workspace_id, name) values ($1, 'x')`, [
          workspaces.devA,
        ]),
      ),
      "row-level security",
    );

    await expectErrorCode(
      asUser(db, users.clientX.id, () =>
        db.query(`insert into public.submissions (form_id, data) values ($1, '{}'::jsonb)`, [
          forms.a1,
        ]),
      ),
      "row-level security",
    );

    await expectErrorCode(
      asUser(db, users.clientX.id, () =>
        db.query(
          `insert into public.form_client_permissions (form_id, client_user_id)
           values ($1, $2)`,
          [forms.a1, users.clientY.id],
        ),
      ),
      "row-level security",
    );
  });

  it("cannot change submission status (read-only portal)", async () => {
    const result = await asUser(db, users.clientX.id, async () =>
      db.query(`update public.submissions set status = 'archived' where form_id = $1`, [forms.a1]),
    );
    expect(result.affectedRows ?? 0).toBe(0);

    const status = await asOwner(db, async () =>
      selectAll<{ status: string }>(
        db,
        `select status from public.submissions where form_id = $1`,
        [forms.a1],
      ),
    );
    expect(status.every((row) => row.status === "new")).toBe(true);
  });
});

describe("invitation acceptance", () => {
  it("rejects an unknown, expired or revoked token", async () => {
    await expectErrorCode(
      accept(token("z"), users.clientY.id, users.clientY.email),
      "INVITATION_NOT_FOUND",
    );

    await invite(users.devA.id, forms.a1, "expired@example.test", token("e"));
    await asOwner(db, async () => {
      await db.query(
        `update public.client_invitations
            set created_at = now() - interval '2 days', expires_at = now() - interval '1 day'
          where token_hash = $1`,
        [token("e")],
      );
    });
    const expiredUser = await createUser(db, "expired@example.test");
    await bootstrapClient(expiredUser, "expired@example.test");
    await expectErrorCode(
      accept(token("e"), expiredUser, "expired@example.test"),
      "INVITATION_EXPIRED",
    );

    await invite(users.devA.id, forms.a1, "revoked@example.test", token("r"));
    await asOwner(db, async () => {
      await db.query(
        `update public.client_invitations set status = 'revoked', revoked_at = now()
          where token_hash = $1`,
        [token("r")],
      );
    });
    const revokedUser = await createUser(db, "revoked@example.test");
    await bootstrapClient(revokedUser, "revoked@example.test");
    await expectErrorCode(
      accept(token("r"), revokedUser, "revoked@example.test"),
      "INVITATION_NOT_PENDING",
    );
  });

  it("rejects an email that does not match the invitation", async () => {
    await invite(users.devA.id, forms.a1, "somebody@example.test", token("m"));
    await expectErrorCode(
      accept(token("m"), users.clientY.id, users.clientY.email),
      "INVITATION_EMAIL_MISMATCH",
    );
  });

  it("refuses a second acceptance of the same invitation", async () => {
    await expectErrorCode(
      accept(token("x"), users.clientX.id, users.clientX.email),
      "INVITATION_NOT_PENDING",
    );
  });

  it("enforces the workspace viewer limit server-side", async () => {
    await invite(users.devA.id, forms.a1, users.clientY.email, token("l"));
    await expectErrorCode(
      accept(token("l"), users.clientY.id, users.clientY.email, 1),
      "VIEWER_LIMIT",
    );
  });

  it("grants a client role without a workspace", async () => {
    const roles = await asOwner(db, async () =>
      selectAll<{ role: string }>(
        db,
        `select role from public.account_roles where user_id = $1`,
        [users.clientX.id],
      ),
    );
    expect(roles.map((row) => row.role)).toEqual(["client"]);

    const ownWorkspace = await asOwner(db, async () =>
      selectAll(db, `select id from public.workspaces where owner_user_id = $1`, [
        users.clientX.id,
      ]),
    );
    expect(ownWorkspace).toEqual([]);
  });

  it("stops the client from reading the form after access is revoked", async () => {
    await asOwner(db, async () => {
      await db.query(
        `update public.form_client_permissions set revoked_at = now()
          where form_id = $1 and client_user_id = $2`,
        [forms.a1, users.clientX.id],
      );
    });

    const visible = await asUser(db, users.clientX.id, async () =>
      selectAll(db, `select id from public.forms`),
    );
    expect(visible).toEqual([]);
  });
});

describe("role integrity", () => {
  it("stops a client from promoting themselves", async () => {
    await expectErrorCode(
      asUser(db, users.clientX.id, () =>
        db.query(`insert into public.account_roles (user_id, role) values ($1, 'developer')`, [
          users.clientX.id,
        ]),
      ),
      "permission denied",
    );
  });

  it("stops a user from editing another user's profile", async () => {
    const result = await asUser(db, users.devA.id, async () =>
      db.query(`update public.profiles set display_name = 'hacked' where user_id = $1`, [
        users.devB.id,
      ]),
    );
    expect(result.affectedRows ?? 0).toBe(0);
  });

  it("lets a user edit their own profile", async () => {
    const result = await asUser(db, users.devA.id, async () =>
      db.query(`update public.profiles set display_name = 'Dev A' where user_id = $1`, [
        users.devA.id,
      ]),
    );
    expect(result.affectedRows ?? 1).toBe(1);
  });
});
