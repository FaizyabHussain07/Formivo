import { Inbox, Mail, Bell } from "lucide-react";

import { AdminShell } from "@/components/admin/admin-shell";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdminSession } from "@/lib/admin/auth";
import { getPlatformStats } from "@/lib/admin/metrics";
import { adminQuery } from "@/lib/db/admin";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Admin notifications", robots: { index: false } };
export const instant = false;

type EmailLogRow = {
  id: string;
  kind: string;
  recipient: string;
  provider_id: string | null;
  status: string;
  dedupe_key: string | null;
  created_at: string;
};

type EmailJobRow = {
  id: string;
  kind: string;
  payload: string;
  attempts: number;
  locked_until: string | null;
  created_at: string;
};

async function notificationCounts(): Promise<{
  usersWithNotifications: number;
  unread: number;
  total: number;
}> {
  if (!process.env.DATABASE_URL) return { usersWithNotifications: 0, unread: 0, total: 0 };
  try {
    const rows = await adminQuery<{
      users_with_notifications: string;
      unread: string;
      total: string;
    }>(`
      select
        (select count(distinct user_id)::text from public.notifications)::text as users_with_notifications,
        (select count(*)::text from public.notifications where read_at is null)::text as unread,
        (select count(*)::text from public.notifications)::text as total
    `);
    return {
      usersWithNotifications: Number(rows[0]?.users_with_notifications ?? 0),
      unread: Number(rows[0]?.unread ?? 0),
      total: Number(rows[0]?.total ?? 0),
    };
  } catch {
    return { usersWithNotifications: 0, unread: 0, total: 0 };
  }
}

async function emailJobCounts(): Promise<{ queued: number; sent: number; failed: number }> {
  if (!process.env.DATABASE_URL) return { queued: 0, sent: 0, failed: 0 };
  try {
    const rows = await adminQuery<{ queued: string; sent: string; failed: string }>(`
      select
        (select count(*)::text from public.email_jobs where status = 'queued')::text as queued,
        (select count(*)::text from public.email_log where kind = 'notification' and status = 'sent')::text as sent,
        (select count(*)::text from public.email_log where kind = 'notification' and status = 'failed')::text as failed
    `);
    return {
      queued: Number(rows[0]?.queued ?? 0),
      sent: Number(rows[0]?.sent ?? 0),
      failed: Number(rows[0]?.failed ?? 0),
    };
  } catch {
    return { queued: 0, sent: 0, failed: 0 };
  }
}

async function recentEmailJobs(limit = 15): Promise<EmailJobRow[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const rows = await adminQuery<EmailJobRow>(
      `select id, kind, payload, attempts, locked_until, created_at
         from public.email_jobs
        order by created_at desc
        limit $1`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      payload: row.payload,
      attempts: row.attempts,
      locked_until: row.locked_until,
      created_at: row.created_at,
    }));
  } catch {
    return [];
  }
}

async function recentEmailLog(limit = 15): Promise<EmailLogRow[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const rows = await adminQuery<EmailLogRow>(
      `select id, kind, recipient, provider_id, status, dedupe_key, created_at
         from public.email_log
        where kind = 'notification'
        order by created_at desc
        limit $1`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      recipient: row.recipient,
      provider_id: row.provider_id,
      status: row.status,
      dedupe_key: row.dedupe_key,
      created_at: row.created_at,
    }));
  } catch {
    return [];
  }
}

export default async function Page() {
  const session = await requireAdminSession();
  const [stats, notifCounts, jobCounts, recentJobs, recentLog] = await Promise.all([
    getPlatformStats(),
    notificationCounts(),
    emailJobCounts(),
    recentEmailJobs(15),
    recentEmailLog(15),
  ]);

  return (
    <AdminShell username={session.username} currentPath="/admin/notifications">
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Notifications"
          title="Notification and email status"
          description="In-app notifications and the notification email queue. Counts are real. No submission content is read here."
        />

        {stats.available ? null : (
          <Alert tone="warning" title="Notifications unavailable">
            {stats.reason ?? "The database could not be read."}
          </Alert>
        )}

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="In-app notifications"
            value={String(notifCounts.total)}
            hint="Across users"
            icon={Bell}
          />
          <StatCard
            label="Unread"
            value={String(notifCounts.unread)}
            hint="Still unopened"
            icon={Inbox}
          />
          <StatCard
            label="Users with notifications"
            value={String(notifCounts.usersWithNotifications)}
            hint="Affected users"
            icon={Bell}
          />
          <StatCard
            label="Email jobs queued"
            value={String(jobCounts.queued)}
            hint="Waiting to send"
            icon={Mail}
          />
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Email delivery</h2>
              <a href="/admin/audit" className="text-xs font-medium text-accent hover:underline">
                Audit log
              </a>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <div className="rounded-lg border border-border bg-surface px-4 py-3">
                <p className="text-[11px] leading-4 font-medium tracking-[0.06em] text-foreground-muted uppercase">
                  Sent
                </p>
                <p className="mt-1 text-xl font-semibold text-accent tabular-nums">
                  {jobCounts.sent}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-surface px-4 py-3">
                <p className="text-[11px] leading-4 font-medium tracking-[0.06em] text-foreground-muted uppercase">
                  Failed
                </p>
                <p className="mt-1 text-xl font-semibold text-error tabular-nums">
                  {jobCounts.failed}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-surface px-4 py-3">
                <p className="text-[11px] leading-4 font-medium tracking-[0.06em] text-foreground-muted uppercase">
                  Queued
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {jobCounts.queued}
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs text-foreground-muted">
              The email queue is processed by the cron route at{" "}
              <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px]">
                /api/cron/notifications
              </code>{" "}
              with{" "}
              <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px]">
                CRON_SECRET
              </code>
              .
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Recent email log</h2>
              <span className="text-[11px] text-foreground-muted">Notification emails only</span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-2.5">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Recipient
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Provider id
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      When
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Dedupe key
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-foreground-secondary">
                  {recentLog.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-4">
                        No notification email log yet.
                      </td>
                    </tr>
                  ) : (
                    recentLog.map((row) => (
                      <tr key={row.id}>
                        <td className="px-5 py-2.5 capitalize">{row.status}</td>
                        <td className="px-5 py-2.5 font-mono text-[11px]">{row.recipient}</td>
                        <td className="px-5 py-2.5 font-mono text-[11px] text-foreground-muted">
                          {row.provider_id ?? "—"}
                        </td>
                        <td className="px-5 py-2.5 text-xs">{formatDateTime(row.created_at)}</td>
                        <td className="max-w-[160px] truncate px-5 py-2.5 font-mono text-[11px] text-foreground-muted">
                          {row.dedupe_key ?? "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Recent email jobs</h2>
              <a
                href="/admin/analytics"
                className="text-xs font-medium text-accent hover:underline"
              >
                Analytics
              </a>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-2.5">
                      Kind
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Attempts
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Locked
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Created
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Payload
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-foreground-secondary">
                  {recentJobs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-4">
                        No email jobs yet.
                      </td>
                    </tr>
                  ) : (
                    recentJobs.map((row) => (
                      <tr key={row.id}>
                        <td className="px-5 py-2.5 font-mono text-[11px] uppercase">{row.kind}</td>
                        <td className="px-5 py-2.5 text-center">{row.attempts}</td>
                        <td className="px-5 py-2.5 text-xs text-foreground-muted">
                          {row.locked_until ? formatDateTime(row.locked_until) : "—"}
                        </td>
                        <td className="px-5 py-2.5 text-xs">{formatDateTime(row.created_at)}</td>
                        <td className="max-w-[160px] truncate px-5 py-2.5 font-mono text-[11px] text-foreground-muted">
                          {row.payload}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs text-foreground-muted">
              A job is locked while it is being sent, so two workers cannot send the same email.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">In-app notification volume</h2>
              <span className="text-[11px] text-foreground-muted">
                Latest {Math.min(recentLog.length, 15)}
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {recentLog.length === 0 ? (
                <p className="px-5 py-4 text-sm text-foreground-secondary">
                  No in-app notification rows yet.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {recentLog.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-border bg-surface px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-medium text-foreground capitalize">
                          {row.status}
                        </p>
                        <p className="text-[11px] text-foreground-muted">
                          {formatDateTime(row.created_at)}
                        </p>
                      </div>
                      <p className="mt-1 truncate text-xs text-foreground-secondary">
                        {row.recipient}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
