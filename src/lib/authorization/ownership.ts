import "server-only";

import { withTenant } from "@/lib/db/tenant";

/**
 * Server-side ownership and access checks (PRD §8, §19).
 *
 * These run inside a tenant transaction, so RLS enforces the same rule a second
 * time. Ownership is always derived from the trusted chain
 * (user -> workspace -> form), never from a client-supplied value.
 */
export class AuthorizationError extends Error {
  readonly code: "FORBIDDEN" | "NOT_FOUND";

  constructor(code: "FORBIDDEN" | "NOT_FOUND", message: string) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
  }
}

export type OwnedWorkspace = {
  id: string;
  owner_user_id: string;
  name: string;
  slug: string | null;
  tour_completed_at: string | null;
  created_at: string;
  updated_at: string;
};

/** The single workspace owned by a user (MVP: one workspace per developer). */
export async function getOwnedWorkspace(userId: string): Promise<OwnedWorkspace | null> {
  if (!userId) return null;
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<OwnedWorkspace>(
      "select * from public.workspaces where owner_user_id = $1",
      [userId],
    );
    return rows;
  });
  return rows[0] ?? null;
}

export async function getOwnedWorkspaceWithSubscription(
  userId: string,
): Promise<{ workspace: OwnedWorkspace; subscription: Record<string, unknown> | null } | null> {
  if (!userId) return null;
  const workspace = await getOwnedWorkspace(userId);
  if (!workspace) return null;

  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query(
      "select * from public.subscriptions where workspace_id = $1",
      [workspace.id],
    );
    return rows;
  });
  return { workspace, subscription: rows[0] ?? null };
}

/** Resolves the workspace that owns a form, or null when the form does not exist. */
export async function getFormWorkspaceId(formId: string, userId: string): Promise<string | null> {
  if (!formId || !userId) return null;
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{ workspace_id: string }>(
      "select workspace_id from public.forms where id = $1",
      [formId],
    );
    return rows;
  });
  return rows[0]?.workspace_id ?? null;
}

/**
 * Asserts the user owns the workspace behind the form, then returns the form.
 * Throws AuthorizationError rather than revealing whether the form exists.
 */
export async function requireOwnedForm(
  formId: string,
  userId: string,
): Promise<Record<string, unknown>> {
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query(
      "select * from public.forms where id = $1 and workspace_id in (select id from public.workspaces where owner_user_id = $2)",
      [formId, userId],
    );
    return rows;
  });
  if (!rows[0]) throw new AuthorizationError("NOT_FOUND", "Form not found");
  return rows[0];
}

/** Whether the user holds an ACTIVE client permission for the form. */
export async function hasActiveClientPermission(
  formId: string,
  userId: string,
): Promise<boolean> {
  if (!formId || !userId) return false;
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query(
      "select 1 from public.form_client_permissions where form_id = $1 and client_user_id = $2 and revoked_at is null",
      [formId, userId],
    );
    return rows;
  });
  return rows.length > 0;
}

/** Form access for the portal: owner, or a live client permission. */
export async function canViewForm(formId: string, userId: string): Promise<boolean> {
  if (!formId || !userId) return false;
  const owned = await withTenant(userId, async (client) => {
    const { rows } = await client.query(
      `select 1 from public.forms f
         join public.workspaces w on w.id = f.workspace_id
        where f.id = $1 and w.owner_user_id = $2`,
      [formId, userId],
    );
    return rows;
  });
  if (owned.length > 0) return true;
  return hasActiveClientPermission(formId, userId);
}
