import { AdminShell } from "@/components/admin/admin-shell";
import { Alert } from "@/components/ui/alert";
import { requireAdminSession } from "@/lib/admin/auth";
import { getPlatformStats, listRecentSubmissions } from "@/lib/admin/metrics";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Admin submissions", robots: { index: false } };
export const instant = false;

export default async function Page() {
  const session = await requireAdminSession();
  const [submissions, stats] = await Promise.all([listRecentSubmissions(75), getPlatformStats()]);

  return (
    <AdminShell username={session.username} currentPath="/admin/submissions">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Submissions</h1>
          <p className="text-sm text-foreground-secondary">
            Volume and health only. Submission contents stay with the workspace that owns them, so
            this view shows metadata rather than private lead data.
          </p>
        </header>

        {stats.available ? null : (
          <Alert tone="warning" title="Metrics unavailable">
            {stats.reason ?? "The database could not be read."}
          </Alert>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-[12px] leading-4 font-medium text-foreground-muted">
              Submissions / day
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {stats.submissionsLast7Days === 0 ? "-" : Math.round(stats.submissionsLast7Days / 7)}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">7-day average</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-[12px] leading-4 font-medium text-foreground-muted">
              Total submissions
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {stats.submissions.toLocaleString("en-US")}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">Across all workspaces</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-[12px] leading-4 font-medium text-foreground-muted">Active forms</p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {stats.activeForms.toLocaleString("en-US")}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">Out of {stats.forms} forms</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-[12px] leading-4 font-medium text-foreground-muted">
              Pending invitations
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {stats.pendingInvitations.toLocaleString("en-US")}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">Awaiting acceptance</p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-foreground">Recent submissions</h2>
            <a href="/admin/analytics" className="text-xs font-medium text-accent hover:underline">
              Analytics
            </a>
          </div>

          {submissions.length === 0 ? (
            <p className="px-5 py-6 text-sm text-foreground-secondary">
              No submissions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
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
                  {submissions.map((submission) => (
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
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-3 text-xs text-foreground-muted">
            The table shows the latest {Math.min(submissions.length, 75)} rows. Empty masked
            submissions are shown as{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px]">
              not sent
            </code>
            because the origin honoring step failed or was not attempted.
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
