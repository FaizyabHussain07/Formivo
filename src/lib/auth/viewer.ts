import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { isGoogleAccount } from "@/lib/auth/server";
import { readAuthSession } from "@/lib/auth/session";
import { markProviderVerified } from "@/lib/auth/verification";
import { getWorkspaceEntitlements, type WorkspaceEntitlements } from "@/lib/billing/entitlements";
import type { PlanDefinition, PlanKey } from "@/lib/billing/plans";
import { withoutContext, withTenant } from "@/lib/db/tenant";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
};

export type DeveloperContext = {
  kind: "developer";
  user: SessionUser;
  workspace: {
    id: string;
    name: string;
    slug: string | null;
    tourCompletedAt: string | null;
    createdAt: string;
  };
  entitlements: WorkspaceEntitlements;
  planKey: PlanKey;
  plan: PlanDefinition;
};

export type ClientForm = {
  permissionId: string;
  formId: string;
  name: string;
  description: string | null;
  status: string;
  grantedAt: string;
};

export type ClientContext = {
  kind: "client";
  user: SessionUser;
  forms: ClientForm[];
};

type AuthSessionUser = {
  id: string;
  email: string;
  name?: string | null;
  emailVerified?: boolean;
};

/**
 * The signed-in user, or null. `auth.getSession()` verifies the signed session
 * cookie against the Managed Auth server. It is the only identity source the
 * server trusts: never read the user id from a request body or a client cookie.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // The session read is request-scoped, so the render must be dynamic.
  await connection();

  let sessionUser: AuthSessionUser | null = null;
  try {
    const data = await readAuthSession();
    sessionUser = (data?.user as unknown as AuthSessionUser | null | undefined) ?? null;
  } catch {
    return null;
  }
  if (!sessionUser?.id) return null;

  const email = sessionUser.email ?? "";
  const displayName = sessionUser.name?.trim() || email.split("@")[0] || "Developer";

  // Verification is our own record, so it is read from the database, not trusted
  // from a mutable client claim.
  let verified = await withoutContext(async (client) => {
    const { rows } = await client.query<{ verified: boolean }>(
      "select public.is_email_verified($1) as verified",
      [sessionUser.id],
    );
    return rows[0]?.verified ?? false;
  });

  // A Google account is already proven by the provider. Record that once so a
  // returning Google user never sees the email-code screen.
  if (!verified && (await isGoogleAccount())) {
    await markProviderVerified(sessionUser.id);
    verified = true;
  }

  return { id: sessionUser.id, email, displayName, emailVerified: verified };
});

/**
 * Idempotent bootstrap: profile, role, workspace, owner membership and a free
 * subscription. Runs entirely in the database, so a half-created account cannot
 * happen. Safe on every sign-in.
 */
export async function ensureDeveloperAccount(user: {
  id: string;
  email: string;
  name?: string | null;
}): Promise<void> {
  await withTenant(user.id, async (client) => {
    await client.query("select public.bootstrap_developer($1, $2, $3)", [
      user.id,
      user.email,
      user.name ?? "",
    ]);
  });
}

export async function ensureClientAccount(user: {
  id: string;
  email: string;
  name?: string | null;
}): Promise<void> {
  await withoutContext(async (client) => {
    await client.query("select public.bootstrap_client($1, $2, $3)", [
      user.id,
      user.email,
      user.name ?? "",
    ]);
  });
}

/**
 * One entry point for every authentication path. Existing roles are preserved: a
 * client is never upgraded into a developer, and a developer never loses their
 * workspace. A brand-new account becomes a developer unless it arrived through a
 * client invitation.
 */
export async function ensureAccountForSession(
  user: { id: string; email: string; name?: string | null },
  next = "",
): Promise<void> {
  const roles = await withTenant(user.id, async (client) => {
    const { rows } = await client.query<{ role: string }>(
      "select role from public.account_roles where user_id = $1",
      [user.id],
    );
    return rows.map((row) => row.role);
  });

  if (roles.includes("developer")) {
    await ensureDeveloperAccount(user);
    return;
  }
  if (roles.includes("client")) {
    await ensureClientAccount(user);
    return;
  }

  const invited =
    next.startsWith("/invite/") ||
    (await withoutContext(async (client) => {
      const { rows } = await client.query<{ invited: boolean }>(
        "select public.has_pending_invitation($1) as invited",
        [user.email],
      );
      return rows[0]?.invited ?? false;
    }));

  if (invited) await ensureClientAccount(user);
  else await ensureDeveloperAccount(user);
}

type WorkspaceRow = {
  id: string;
  name: string;
  slug: string | null;
  tour_completed_at: string | null;
  created_at: string;
};

export const getDeveloperContext = cache(async (): Promise<DeveloperContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  // One connection and transaction for both the role check and the workspace.
  const access = await withTenant(
    user.id,
    async (client): Promise<{ isDeveloper: boolean; workspace: WorkspaceRow | null }> => {
      const roleResult = await client.query(
        "select 1 from public.account_roles where user_id = $1 and role = 'developer'",
        [user.id],
      );
      if (roleResult.rows.length === 0) return { isDeveloper: false, workspace: null };

      const workspaceResult = await client.query<WorkspaceRow>(
        "select id, name, slug, tour_completed_at, created_at from public.workspaces where owner_user_id = $1",
        [user.id],
      );
      return { isDeveloper: true, workspace: workspaceResult.rows[0] ?? null };
    },
  );
  if (!access.isDeveloper) return null;
  const workspace = access.workspace;

  if (!workspace) {
    // Self-heal an account whose bootstrap step was interrupted.
    await ensureDeveloperAccount({ id: user.id, email: user.email, name: user.displayName });
    return getDeveloperContext();
  }

  const entitlements = await getWorkspaceEntitlements(workspace.id);

  return {
    kind: "developer",
    user,
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      tourCompletedAt: workspace.tour_completed_at,
      createdAt: workspace.created_at,
    },
    entitlements,
    planKey: entitlements.planKey,
    plan: entitlements.plan,
  };
});

export const getClientContext = cache(async (): Promise<ClientContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  const rows = await withTenant(user.id, async (client) => {
    const { rows } = await client.query<{
      permission_id: string;
      form_id: string;
      name: string;
      description: string | null;
      status: string;
      granted_at: string;
      has_client_role: boolean;
    }>(
      `select p.id as permission_id, f.id as form_id, f.name, f.description, f.status,
              p.granted_at,
              exists (select 1 from public.account_roles r
                       where r.user_id = $1 and r.role = 'client') as has_client_role
         from public.form_client_permissions p
         join public.forms f on f.id = p.form_id
        where p.client_user_id = $1 and p.revoked_at is null
        order by p.granted_at desc`,
      [user.id],
    );
    return rows;
  });

  const hasClientRole = rows.some((row) => row.has_client_role);
  if (!hasClientRole && rows.length === 0) return null;

  return {
    kind: "client",
    user,
    forms: rows.map((row) => ({
      permissionId: row.permission_id,
      formId: row.form_id,
      name: row.name,
      description: row.description,
      status: row.status,
      grantedAt: row.granted_at,
    })),
  };
});

export function isEmailVerified(user: SessionUser | null): boolean {
  return Boolean(user?.emailVerified);
}

export async function requireDeveloper(): Promise<DeveloperContext> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerified) {
    redirect(`/verify?email=${encodeURIComponent(user.email)}&next=/dashboard`);
  }
  const developer = await getDeveloperContext();
  if (!developer) {
    const client = await getClientContext();
    redirect(client ? "/client" : "/login");
  }
  return developer;
}

export async function requireClient(): Promise<ClientContext> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerified) {
    redirect(`/verify?email=${encodeURIComponent(user.email)}&next=/client`);
  }
  const client = await getClientContext();
  if (!client) {
    const developer = await getDeveloperContext();
    redirect(developer ? "/dashboard" : "/login");
  }
  return client;
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerified) {
    redirect(`/verify?email=${encodeURIComponent(user.email)}`);
  }
  return user;
}

/** A client may read only the forms explicitly shared with them. */
export async function requireClientForm(formId: string): Promise<{
  user: SessionUser;
  client: ClientContext;
  form: ClientForm;
}> {
  const client = await requireClient();
  const form = client.forms.find((candidate) => candidate.formId === formId);
  if (!form) redirect("/client");
  return { user: client.user, client, form };
}
