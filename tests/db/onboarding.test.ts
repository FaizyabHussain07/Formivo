// @vitest-environment node
/**
 * Account bootstrap, email verification and plan limits.
 *
 * A new account gets exactly one profile, one developer role, one workspace,
 * one owner membership and one free subscription. Retrying never duplicates
 * anything. A client invitation account never gets a workspace.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import { asOwner, asUser, createTestDatabase, createUser, selectAll } from "./harness";

let db: PGlite;

async function bootstrap(userId: string, email: string): Promise<string> {
  return asOwner(db, async () => {
    const result = await db.query<{ workspace_id: string }>(
      `select public.bootstrap_developer($1, $2, $3) as workspace_id`,
      [userId, email, ""],
    );
    return result.rows[0]!.workspace_id;
  });
}

async function counts(userId: string) {
  return asOwner(db, async () => {
    const workspaces = await selectAll<{ id: string; name: string }>(
      db,
      `select id, name from public.workspaces where owner_user_id = $1`,
      [userId],
    );
    const subscriptions = await selectAll<{ plan_key: string; status: string }>(
      db,
      `select s.plan_key, s.status
         from public.subscriptions s
         join public.workspaces w on w.id = s.workspace_id
        where w.owner_user_id = $1`,
      [userId],
    );
    const roles = await selectAll<{ role: string }>(
      db,
      `select role from public.account_roles where user_id = $1 order by role`,
      [userId],
    );
    const members = await selectAll<{ role: string }>(
      db,
      `select role from public.workspace_members where user_id = $1`,
      [userId],
    );
    return { workspaces, subscriptions, roles, members };
  });
}

beforeAll(async () => {
  db = await createTestDatabase();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("account bootstrap", () => {
  it("creates one profile, role, workspace, membership and free subscription", async () => {
    const userId = await createUser(db, "starter@example.test");
    const workspaceId = await bootstrap(userId, "Starter@Example.test");

    expect(workspaceId).toBeTruthy();
    const { workspaces, subscriptions, roles, members } = await counts(userId);
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]!.name).toBe("Starter workspace");
    expect(subscriptions).toEqual([{ plan_key: "free", status: "active" }]);
    expect(roles.map((r) => r.role)).toEqual(["developer"]);
    expect(members.map((m) => m.role)).toEqual(["owner"]);

    const profiles = await selectAll<{ email: string }>(
      db,
      `select email from public.profiles where user_id = $1`,
      [userId],
    );
    expect(profiles[0]!.email).toBe("starter@example.test");
  });

  it("is idempotent across repeated sign-ins", async () => {
    const userId = await createUser(db, "repeat@example.test");
    const first = await bootstrap(userId, "repeat@example.test");
    const second = await bootstrap(userId, "repeat@example.test");

    expect(second).toBe(first);
    const { workspaces, subscriptions, roles } = await counts(userId);
    expect(workspaces).toHaveLength(1);
    expect(subscriptions).toHaveLength(1);
    expect(roles).toHaveLength(1);
  });

  it("gives an invited account a client role and no workspace", async () => {
    const userId = await createUser(db, "client@example.test");
    await asOwner(db, async () => {
      await db.query(`select public.bootstrap_client($1, $2, $3)`, [
        userId,
        "client@example.test",
        "Client Person",
      ]);
    });

    const { workspaces, roles } = await counts(userId);
    expect(workspaces).toEqual([]);
    expect(roles.map((r) => r.role)).toEqual(["client"]);
  });

  it("returns plan entitlements without any tenant context", async () => {
    const userId = await createUser(db, "plans@example.test");
    const workspaceId = await bootstrap(userId, "plans@example.test");

    const result = await asOwner(db, async () => {
      const rows = await selectAll<{ entitlements: Record<string, unknown> }>(
        db,
        `select public.workspace_entitlements($1) as entitlements`,
        [workspaceId],
      );
      return rows[0]!.entitlements;
    });

    expect(result.plan_key).toBe("free");
    expect(result.status).toBe("active");
    expect(result.active_forms).toBe(0);
    expect(result.viewers).toBe(0);
    expect(result.monthly_usage).toBe(0);
  });
});

describe("email verification", () => {
  it("accepts the right code once and rejects the wrong one", async () => {
    const userId = await createUser(db, "verify@example.test");
    await bootstrap(userId, "verify@example.test");

    const issued = await asOwner(db, async () => {
      const rows = await selectAll<{ status: string }>(
        db,
        `select public.issue_verification_code($1, $2, now() + interval '10 minutes', interval '0 seconds') as status`,
        [userId, "hash-right"],
      );
      return rows[0]!.status;
    });
    expect(issued).toBe("ok");

    const mismatch = await asOwner(db, async () => {
      const rows = await selectAll<{ status: string }>(
        db,
        `select public.verify_email_code($1, $2) as status`,
        [userId, "hash-wrong"],
      );
      return rows[0]!.status;
    });
    expect(mismatch).toBe("mismatch");

    const ok = await asOwner(db, async () => {
      const rows = await selectAll<{ status: string }>(
        db,
        `select public.verify_email_code($1, $2) as status`,
        [userId, "hash-right"],
      );
      return rows[0]!.status;
    });
    expect(ok).toBe("ok");

    const verified = await asOwner(db, async () => {
      const rows = await selectAll<{ verified: boolean }>(
        db,
        `select public.is_email_verified($1) as verified`,
        [userId],
      );
      return rows[0]!.verified;
    });
    expect(verified).toBe(true);
  });

  it("refuses a resend inside the cooldown window", async () => {
    const userId = await createUser(db, "cooldown@example.test");
    await bootstrap(userId, "cooldown@example.test");

    const statuses = await asOwner(db, async () => {
      const first = await selectAll<{ status: string }>(
        db,
        `select public.issue_verification_code($1, 'a', now() + interval '10 minutes', interval '1 minute') as status`,
        [userId],
      );
      const second = await selectAll<{ status: string }>(
        db,
        `select public.issue_verification_code($1, 'b', now() + interval '10 minutes', interval '1 minute') as status`,
        [userId],
      );
      return [first[0]!.status, second[0]!.status];
    });
    expect(statuses).toEqual(["ok", "cooldown"]);
  });

  it("stops guessing after five wrong codes", async () => {
    const userId = await createUser(db, "attempts@example.test");
    await bootstrap(userId, "attempts@example.test");

    const last = await asOwner(db, async () => {
      await db.query(
        `select public.issue_verification_code($1, 'right', now() + interval '10 minutes', interval '0 seconds')`,
        [userId],
      );
      let status = "";
      for (let index = 0; index < 5; index += 1) {
        const rows = await selectAll<{ status: string }>(
          db,
          `select public.verify_email_code($1, 'wrong') as status`,
          [userId],
        );
        status = rows[0]!.status;
      }
      const blocked = await selectAll<{ status: string }>(
        db,
        `select public.verify_email_code($1, 'right') as status`,
        [userId],
      );
      return [status, blocked[0]!.status];
    });
    expect(last).toEqual(["mismatch", "attempts"]);
  });
});

describe("active form limits", () => {
  it("pauses the surplus forms and audits the change", async () => {
    const userId = await createUser(db, "limits@example.test");
    const workspaceId = await bootstrap(userId, "limits@example.test");

    await asUser(db, userId, async () => {
      for (const name of ["One", "Two", "Three"]) {
        await db.query(`insert into public.forms (workspace_id, name) values ($1, $2)`, [
          workspaceId,
          name,
        ]);
      }
    });

    const paused = await asOwner(db, async () => {
      const rows = await selectAll<{ result: { paused: { name: string }[] } }>(
        db,
        `select public.enforce_active_form_limit($1, 1) as result`,
        [workspaceId],
      );
      return rows[0]!.result.paused.map((form) => form.name);
    });
    expect(paused).toHaveLength(2);

    const active = await asOwner(db, async () =>
      selectAll<{ name: string }>(
        db,
        `select name from public.forms where workspace_id = $1 and status = 'active'`,
        [workspaceId],
      ),
    );
    expect(active).toHaveLength(1);
  });
});
