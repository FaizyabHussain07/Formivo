import { Activity, Inbox, TrendingUp, Users } from "lucide-react";

import { AdminShell } from "@/components/admin/admin-shell";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdminSession } from "@/lib/admin/auth";
import {
  getPlatformStats,
  listRecentSubmissions,
  type AdminSubmissionRow,
} from "@/lib/admin/metrics";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Admin analytics", robots: { index: false } };
export const instant = false;

const MAX_HISTORY_DAYS = 30;

function dailyBuckets(
  rows: AdminSubmissionRow[],
  days = MAX_HISTORY_DAYS,
): { date: string; count: number }[] {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - days + 1);

  const map = new Map<string, number>();
  for (let i = 0; i < days; i += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + i);
    map.set(date.toISOString().slice(0, 10), 0);
  }

  for (const row of rows) {
    if (typeof row.createdAt !== "string") continue;
    const key = row.createdAt.slice(0, 10);
    if (map.has(key)) map.set(key, map.get(key)! + 1);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }));
}

function trendChange(rows: AdminSubmissionRow[]): {
  current: number;
  previous: number;
  change: number;
} {
  const byDay = dailyBuckets(rows, MAX_HISTORY_DAYS);
  const recent = byDay.slice(-7).reduce((sum, day) => sum + day.count, 0);
  const previous = byDay.slice(-14, -7).reduce((sum, day) => sum + day.count, 0);
  const change = previous === 0 ? 0 : Math.round(((recent - previous) / previous) * 100);
  return { current: recent, previous, change };
}

export default async function Page() {
  const session = await requireAdminSession();
  const [stats, submissions] = await Promise.all([
    getPlatformStats(),
    listRecentSubmissions(MAX_HISTORY_DAYS),
  ]);
  const trend = trendChange(submissions);

  return (
    <AdminShell username={session.username} currentPath="/admin/analytics">
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Analytics"
          title="Platform activity"
          description="Live counts and recent submission activity from the application database. Nothing here is simulated, and no submission content is read."
        />

        {stats.available ? null : (
          <Alert tone="warning" title="Analytics unavailable">
            {stats.reason ?? "The database could not be read."}
          </Alert>
        )}

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                Submissions / day
              </p>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-accent">
                <TrendingUp className="size-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[26px] leading-8 font-semibold tracking-tight text-foreground tabular-nums">
              {trend.current}
            </p>
            <p className="mt-1 text-[11px] text-foreground-muted">Last 7 days vs previous 7 days</p>
            <p
              className={
                trend.change === 0
                  ? "mt-1 text-[11px] text-foreground-muted"
                  : `mt-1 text-[11px] ${trend.change > 0 ? "text-accent" : "text-error"}`
              }
            >
              {trend.change === 0 ? "No change" : `${trend.change > 0 ? "+" : ""}${trend.change}%`}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                Recent submissions
              </p>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-muted text-foreground-muted">
                <Inbox className="size-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[26px] leading-8 font-semibold tracking-tight text-foreground tabular-nums">
              {submissions.length}
            </p>
            <p className="mt-1 text-[11px] text-foreground-muted">Last {MAX_HISTORY_DAYS} days</p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                Active forms
              </p>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-muted text-foreground-muted">
                <Activity className="size-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[26px] leading-8 font-semibold tracking-tight text-foreground tabular-nums">
              {stats.activeForms}
            </p>
            <p className="mt-1 text-[11px] text-foreground-muted">Out of {stats.forms} forms</p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">Accounts</p>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-muted text-foreground-muted">
                <Users className="size-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[26px] leading-8 font-semibold tracking-tight text-foreground tabular-nums">
              {stats.profiles}
            </p>
            <p className="mt-1 text-[11px] text-foreground-muted">
              {stats.developers} developer{stats.developers === 1 ? "" : "s"}, {stats.clients}{" "}
              client{stats.clients === 1 ? "" : "s"}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-foreground">Submission volume</h2>
            <span className="text-[11px] text-foreground-muted">
              Daily count, last {MAX_HISTORY_DAYS} days
            </span>
          </div>

          <div className="mt-4 flex h-[180px] items-end gap-1">
            {(() => {
              const buckets = dailyBuckets(submissions);
              const max = Math.max(1, ...buckets.map((d) => d.count));
              return buckets.map((day, index) => {
                const height =
                  day.count === 0 ? 2 : Math.max(4, Math.round((day.count / max) * 100));
                return (
                  <div
                    key={day.date}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                    title={`${day.date}: ${day.count}`}
                  >
                    <div
                      className="w-full max-w-[32px] rounded-t bg-accent"
                      style={{ height: `${height}%` }}
                    />
                    <span className="mt-1 flex h-7 items-center justify-center text-[10px] whitespace-nowrap text-foreground-muted tabular-nums">
                      {index % 5 === 0 || index === buckets.length - 1 ? day.date.slice(5) : ""}
                    </span>
                  </div>
                );
              });
            })()}
          </div>

          <p className="mt-3 text-xs text-foreground-muted">
            This chart is built from the last {MAX_HISTORY_DAYS} days of stored submissions. Empty
            days are shown as empty, not as zero-filled guesses.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-foreground">Recent submissions</h2>
            <a
              href="/admin/submissions"
              className="text-xs font-medium text-accent hover:underline"
            >
              All recent
            </a>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
                <tr>
                  <th scope="col" className="px-5 py-2.5">
                    Form
                  </th>
                  <th scope="col" className="px-5 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-2.5">
                    Origin
                  </th>
                  <th scope="col" className="px-5 py-2.5">
                    Received
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-foreground-secondary">
                {submissions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-4">
                      No submissions recorded yet.
                    </td>
                  </tr>
                ) : (
                  submissions.slice(0, 15).map((submission) => (
                    <tr key={submission.id}>
                      <td className="px-5 py-2.5 font-medium text-foreground">
                        {submission.formName}
                      </td>
                      <td className="px-5 py-2.5 capitalize">{submission.status}</td>
                      <td className="px-5 py-2.5 font-mono text-[11px] text-foreground-muted">
                        {submission.sourceOrigin ?? "not sent"}
                      </td>
                      <td className="px-5 py-2.5 text-xs">
                        {formatDateTime(submission.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs text-foreground-muted">
            Only metadata is shown here. Submission contents stay with the workspace that owns them.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-foreground">Plan and billing status</h2>
            <span className="text-[11px] text-foreground-muted">From subscriptions</span>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            <p className="text-[12px] font-medium tracking-[0.06em] text-foreground-muted uppercase">
              Subscriptions by plan
            </p>
            {stats.subscriptions.length === 0 ? (
              <p className="text-sm text-foreground-secondary">
                No paid subscriptions yet. Every workspace starts on Free.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {stats.subscriptions.map((row) => (
                  <div
                    key={`${row.plan}:${row.status}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3"
                  >
                    <span className="font-medium text-foreground capitalize">{row.plan}</span>
                    <span className="text-xs text-foreground-secondary">{row.status}</span>
                    <span className="font-mono text-xs text-foreground">{row.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
