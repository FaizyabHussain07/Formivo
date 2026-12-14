import "server-only";

import { tenantQuery, withTenant } from "@/lib/db/tenant";

export type NotificationRow = {
  id: string;
  kind: "submission" | "invitation" | "billing" | "system";
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

/** Newest first. Always scoped to the signed-in user by RLS. */
export async function listNotifications(userId: string, limit = 50): Promise<NotificationRow[]> {
  return tenantQuery<NotificationRow>(
    userId,
    `select id, kind, title, body, href, read_at, created_at
       from public.notifications
      where user_id = $1
      order by created_at desc
      limit $2`,
    [userId, Math.min(Math.max(limit, 1), 100)],
  );
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const rows = await tenantQuery<{ count: string }>(
    userId,
    `select count(*)::text as count
       from public.notifications
      where user_id = $1 and read_at is null`,
    [userId],
  );
  return Number(rows[0]?.count ?? 0);
}

/** The user id is taken from the session by the caller; the WHERE clause is belt and braces. */
export async function markNotificationRead(userId: string, id: string): Promise<void> {
  await withTenant(userId, async (client) => {
    await client.query(
      `update public.notifications
          set read_at = coalesce(read_at, now())
        where id = $1 and user_id = $2`,
      [id, userId],
    );
  });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await withTenant(userId, async (client) => {
    await client.query(
      `update public.notifications
          set read_at = now()
        where user_id = $1 and read_at is null`,
      [userId],
    );
  });
}

export type NotificationPreferences = {
  emailNewSubmission: boolean;
  emailInvitation: boolean;
  pushEnabled: boolean;
  marketingOptIn: boolean;
};

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const rows = await tenantQuery<{
    email_new_submission: boolean;
    email_invitation: boolean;
    push_enabled: boolean;
    marketing_opt_in: boolean;
  }>(
    userId,
    `select email_new_submission, email_invitation, push_enabled, marketing_opt_in
       from public.notification_preferences
      where user_id = $1`,
    [userId],
  );
  const row = rows[0];
  return {
    emailNewSubmission: row?.email_new_submission ?? true,
    emailInvitation: row?.email_invitation ?? true,
    pushEnabled: row?.push_enabled ?? false,
    marketingOptIn: row?.marketing_opt_in ?? false,
  };
}

export async function saveNotificationPreferences(
  userId: string,
  input: NotificationPreferences,
): Promise<void> {
  await withTenant(userId, async (client) => {
    await client.query(
      `insert into public.notification_preferences (
         user_id, email_new_submission, email_invitation, push_enabled, marketing_opt_in,
         marketing_opt_in_at, marketing_opt_out_at, updated_at)
       values ($1, $2, $3, $4, $5,
               case when $5 then now() else null end,
               case when $5 then null else now() end,
               now())
       on conflict (user_id) do update set
         email_new_submission = excluded.email_new_submission,
         email_invitation = excluded.email_invitation,
         push_enabled = excluded.push_enabled,
         marketing_opt_in = excluded.marketing_opt_in,
         marketing_opt_in_at = case
           when excluded.marketing_opt_in and not public.notification_preferences.marketing_opt_in
             then now()
           else public.notification_preferences.marketing_opt_in_at
         end,
         marketing_opt_out_at = case
           when not excluded.marketing_opt_in and public.notification_preferences.marketing_opt_in
             then now()
           else public.notification_preferences.marketing_opt_out_at
         end,
         updated_at = now()`,
      [
        userId,
        input.emailNewSubmission,
        input.emailInvitation,
        input.pushEnabled,
        input.marketingOptIn,
      ],
    );
  });
}

export type FormNotificationSetting = {
  formId: string;
  formName: string;
  emailEnabled: boolean;
};

export async function listFormNotificationSettings(
  userId: string,
): Promise<FormNotificationSetting[]> {
  const rows = await tenantQuery<{
    form_id: string;
    name: string;
    email_enabled: boolean | null;
  }>(
    userId,
    `select f.id as form_id, f.name, s.email_enabled
       from public.forms f
       join public.workspaces w on w.id = f.workspace_id
       left join public.form_notification_settings s
         on s.form_id = f.id and s.user_id = $1
      where w.owner_user_id = $1 or exists (
        select 1 from public.workspace_members m
         where m.workspace_id = w.id and m.user_id = $1
      )
      order by f.created_at desc`,
    [userId],
  );
  return rows.map((row) => ({
    formId: row.form_id,
    formName: row.name,
    emailEnabled: row.email_enabled ?? true,
  }));
}

export async function saveFormNotificationSetting(
  userId: string,
  formId: string,
  emailEnabled: boolean,
): Promise<void> {
  await withTenant(userId, async (client) => {
    await client.query(
      `insert into public.form_notification_settings (user_id, form_id, email_enabled, updated_at)
       values ($1, $2, $3, now())
       on conflict (user_id, form_id) do update set
         email_enabled = excluded.email_enabled,
         updated_at = now()`,
      [userId, formId, emailEnabled],
    );
  });
}
