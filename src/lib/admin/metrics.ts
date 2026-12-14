import "server-only";

import { adminOne, adminQuery, isAdminDatabaseConfigured } from "@/lib/db/admin";

/** Postgres returns timestamptz columns as Date objects, so normalise before use. */
function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return new Date(0).toISOString();
}

export type AdminPlatformStats = {
  available: boolean;
  reason?: string;
  profiles: number;
  developers: number;
  clients: number;
  workspaces: number;
  forms: number;
  activeForms: number;
  submissions: number;
  submissionsLast7Days: number;
  invitations: number;
  pendingInvitations: number;
  subscriptions: { plan: string; status: string; count: number }[];
  paidSubscriptionCount: number;
  paidWorkspaceCount: number;
  notificationCounts?: { usersWithNotifications: number; unread: number; total: number };
  emailJobCounts?: { queued: number; sent: number; failed: number };
};

const EMPTY_STATS: AdminPlatformStats = {
  available: false,
  profiles: 0,
  developers: 0,
  clients: 0,
  workspaces: 0,
  forms: 0,
  activeForms: 0,
  submissions: 0,
  submissionsLast7Days: 0,
  invitations: 0,
  pendingInvitations: 0,
  subscriptions: [],
  paidSubscriptionCount: 0,
  paidWorkspaceCount: 0,
};

/**
 * Real counts. Anything unreadable is reported as unavailable, never as zero, so an
 * empty dashboard cannot look like an empty product.
 */
export async function getPlatformStats(): Promise<AdminPlatformStats> {
  if (!isAdminDatabaseConfigured()) {
    return { ...EMPTY_STATS, reason: "The database is not configured on this deployment." };
  }

  try {
    const row = await adminOne<{
      profiles: string;
      developers: string;
      clients: string;
      workspaces: string;
      forms: string;
      active_forms: string;
      submissions: string;
      recent_submissions: string;
      invitations: string;
      pending_invitations: string;
    }>(`
      select
        (select count(*) from public.profiles)::text as profiles,
        (select count(*) from public.account_roles where role = 'developer')::text as developers,
        (select count(*) from public.account_roles where role = 'client')::text as clients,
        (select count(*) from public.workspaces)::text as workspaces,
        (select count(*) from public.forms)::text as forms,
        (select count(*) from public.forms where status = 'active')::text as active_forms,
        (select count(*) from public.submissions)::text as submissions,
        (select count(*) from public.submissions where created_at > now() - interval '7 days')::text as recent_submissions,
        (select count(*) from public.client_invitations)::text as invitations,
        (select count(*) from public.client_invitations where status = 'pending')::text as pending_invitations
    `);

    const subscriptions = await adminQuery<{ plan_key: string; status: string; count: string }>(`
      select plan_key, status, count(*)::text as count
        from public.subscriptions
       group by plan_key, status
       order by count(*) desc
    `);

    const paidSubscriptionCount = subscriptions.filter((row) => row.plan_key !== "free").length;
    const paidWorkspaceCount = await adminQuery<{ count: string }>(`
      select count(distinct workspace_id)::text as count
        from public.subscriptions
       where plan_key <> 'free' and status = 'active'
    `).then((rows) => Number(rows[0]?.count ?? 0));

    return {
      available: true,
      profiles: Number(row?.profiles ?? 0),
      developers: Number(row?.developers ?? 0),
      clients: Number(row?.clients ?? 0),
      workspaces: Number(row?.workspaces ?? 0),
      forms: Number(row?.forms ?? 0),
      activeForms: Number(row?.active_forms ?? 0),
      submissions: Number(row?.submissions ?? 0),
      submissionsLast7Days: Number(row?.recent_submissions ?? 0),
      invitations: Number(row?.invitations ?? 0),
      pendingInvitations: Number(row?.pending_invitations ?? 0),
      subscriptions: subscriptions.map((row) => ({
        plan: row.plan_key,
        status: row.status,
        count: Number(row.count),
      })),
      paidSubscriptionCount,
      paidWorkspaceCount,
    };
  } catch (error) {
    return {
      ...EMPTY_STATS,
      reason: error instanceof Error ? error.message : "The database could not be read.",
    };
  }
}

export type AdminUserRow = {
  id: string;
  displayName: string;
  roles: string[];
  createdAt: string | null;
  plan: string;
  formCount: number;
};

export async function listRecentUsers(limit = 25): Promise<AdminUserRow[]> {
  if (!isAdminDatabaseConfigured()) return [];
  try {
    const rows = await adminQuery<{
      id: string;
      display_name: string;
      created_at: string;
      roles: string[] | null;
      plan: string | null;
      form_count: string | null;
    }>(
      `select p.user_id as id, p.display_name, p.created_at,
              array(select r.role from public.account_roles r where r.user_id = p.user_id) as roles,
              (select s.plan_key || ' (' || s.status || ')' from public.subscriptions s
                where s.workspace_id = w.id) as plan,
              (select count(*)::text from public.forms f where f.workspace_id = w.id) as form_count
         from public.profiles p
         left join public.workspaces w on w.owner_user_id = p.user_id
        order by p.created_at desc
        limit $1`,
      [limit],
    );

    return rows.map((row) => ({
      id: row.id,
      displayName: row.display_name,
      roles: row.roles ?? [],
      createdAt: toIso(row.created_at),
      plan: row.plan ?? "no workspace",
      formCount: Number(row.form_count ?? 0),
    }));
  } catch {
    return [];
  }
}

export type AdminSubmissionRow = {
  id: string;
  formName: string;
  status: string;
  createdAt: string;
  sourceOrigin: string | null;
};

export async function listRecentSubmissions(limit = 25): Promise<AdminSubmissionRow[]> {
  if (!isAdminDatabaseConfigured()) return [];
  try {
    const rows = await adminQuery<{
      id: string;
      form_name: string | null;
      status: string;
      created_at: string;
      source_origin: string | null;
    }>(
      `select s.id, f.name as form_name, s.status, s.created_at, s.source_origin
         from public.submissions s
         left join public.forms f on f.id = s.form_id
        order by s.created_at desc
        limit $1`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      formName: row.form_name ?? "Deleted form",
      status: row.status,
      createdAt: toIso(row.created_at),
      sourceOrigin: row.source_origin,
    }));
  } catch {
    return [];
  }
}

export type AdminAuditRow = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  createdAt: string;
  metadata: Record<string, unknown>;
};

export async function listAuditLog(limit = 40): Promise<AdminAuditRow[]> {
  if (!isAdminDatabaseConfigured()) return [];
  try {
    const rows = await adminQuery<{
      id: string;
      action: string;
      target_type: string | null;
      target_id: string | null;
      metadata: Record<string, unknown>;
      created_at: string;
    }>(
      `select id, action, target_type, target_id, metadata, created_at
         from public.audit_logs order by created_at desc limit $1`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      createdAt: toIso(row.created_at),
      metadata: row.metadata ?? {},
    }));
  } catch {
    return [];
  }
}

export type AdminFormRow = {
  id: string;
  name: string;
  status: string;
  createdAt: string;
  workspaceName: string;
  ownerUserId: string;
  submissionCount: number;
  clientCount: number;
};

/** Forms with owner and counts. Names and statuses only: no submission content. */
export async function listForms(limit = 100): Promise<AdminFormRow[]> {
  if (!isAdminDatabaseConfigured()) return [];
  try {
    const rows = await adminQuery<{
      id: string;
      name: string;
      status: string;
      created_at: string;
      workspace_name: string | null;
      owner_user_id: string | null;
      submission_count: string;
      client_count: string;
    }>(
      `select f.id, f.name, f.status, f.created_at,
              w.name as workspace_name, w.owner_user_id,
              (select count(*)::text from public.submissions s where s.form_id = f.id) as submission_count,
              (select count(distinct p.client_user_id)::text from public.form_client_permissions p
                where p.form_id = f.id and p.revoked_at is null) as client_count
         from public.forms f
         left join public.workspaces w on w.id = f.workspace_id
        order by f.created_at desc
        limit $1`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      createdAt: toIso(row.created_at),
      workspaceName: row.workspace_name ?? "Unknown workspace",
      ownerUserId: row.owner_user_id ?? "unknown",
      submissionCount: Number(row.submission_count),
      clientCount: Number(row.client_count),
    }));
  } catch {
    return [];
  }
}

export type AdminClientAccessRow = {
  permissionId: string;
  formId: string;
  formName: string;
  workspaceName: string;
  grantedAt: string;
  revoked: boolean;
  clientId: string;
};

export async function listClientAccess(limit = 100): Promise<AdminClientAccessRow[]> {
  if (!isAdminDatabaseConfigured()) return [];
  try {
    const rows = await adminQuery<{
      id: string;
      form_id: string;
      form_name: string | null;
      workspace_name: string | null;
      granted_at: string;
      revoked_at: string | null;
      client_user_id: string;
    }>(
      `select p.id, p.form_id, f.name as form_name, w.name as workspace_name,
              p.granted_at, p.revoked_at, p.client_user_id
         from public.form_client_permissions p
         left join public.forms f on f.id = p.form_id
         left join public.workspaces w on w.id = f.workspace_id
        order by p.granted_at desc
        limit $1`,
      [limit],
    );
    return rows.map((row) => ({
      permissionId: row.id,
      formId: row.form_id,
      formName: row.form_name ?? "Deleted form",
      workspaceName: row.workspace_name ?? "Unknown",
      grantedAt: toIso(row.granted_at),
      revoked: Boolean(row.revoked_at),
      clientId: row.client_user_id,
    }));
  } catch {
    return [];
  }
}

/** Records an administrative action. Never stores a password, token or payload. */
export async function recordAdminAction(input: {
  action: string;
  actor?: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!isAdminDatabaseConfigured()) return;
  try {
    await adminQuery(
      `insert into public.audit_logs (action, target_type, target_id, metadata)
       values ($1, $2, $3, $4::jsonb)`,
      [
        input.action,
        input.targetType ?? null,
        input.targetId ?? null,
        JSON.stringify({ ...input.metadata, admin: input.actor ?? "unknown" }),
      ],
    );
  } catch {
    // Auditing must never break the action it is recording.
  }
}
