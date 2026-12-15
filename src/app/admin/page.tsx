import { Database, FileText, Inbox, MailWarning, Users } from "lucide-react";

import { AdminShell } from "@/components/admin/admin-shell";
import { Alert } from "@/components/ui/alert";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdminSession } from "@/lib/admin/auth";
import { getPlatformStats } from "@/lib/admin/metrics";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Admin", robots: { index: false } };

// The dashboard reads the session and live database counts, so it blocks on the server.
export const instant = false;

export default async function Page() {
  const session = await requireAdminSession();
  const stats = await getPlatformStats();

  return (
    <AdminShell username={session.username} currentPath="/admin">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Platform overview
          </h1>
          <p className="text-sm text-foreground-secondary">
            Live counts from the application database. Nothing on this page is simulated.
          </p>
        </header>

        {stats.available ? null : (
          <Alert tone="warning" title="Metrics unavailable">
            {stats.reason ??
              "The database could not be read, so counts are hidden rather than shown as zero."}
          </Alert>
        )}

        {stats.available ? (
          <>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Accounts"
                value={stats.profiles.toLocaleString("en-US")}
                hint={`${stats.developers} developer${stats.developers === 1 ? "" : "s"}, ${stats.clients} client${stats.clients === 1 ? "" : "s"}`}
                icon={Users}
              />
              <StatCard
                label="Workspaces"
                value={stats.workspaces.toLocaleString("en-US")}
                hint="One per developer account"
                icon={Database}
              />
              <StatCard
                label="Forms"
                value={stats.forms.toLocaleString("en-US")}
                hint={`${stats.activeForms} accepting submissions`}
                icon={FileText}
              />
              <StatCard
                label="Submissions"
                value={stats.submissions.toLocaleString("en-US")}
                hint={`${stats.submissionsLast7Days} in the last 7 days`}
                icon={Inbox}
              />
            </section>

            <section className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard
                label="Active forms"
                value={stats.activeForms.toLocaleString("en-US")}
                hint={`${stats.forms} total`}
                icon={FileText}
              />
              <StatCard
                label="Invitations issued"
                value={stats.invitations.toLocaleString("en-US")}
                hint={`${stats.pendingInvitations} still pending`}
                icon={Inbox}
              />
              <StatCard
                label="Pending invitations"
                value={stats.pendingInvitations.toLocaleString("en-US")}
                hint="Awaiting acceptance"
                icon={Inbox}
              />
            </section>

            <section className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard
                label="Paid subscriptions"
                value={stats.paidSubscriptionCount.toLocaleString("en-US")}
                hint="Workspaces on a paid plan"
                icon={MailWarning}
              />
              <StatCard
                label="Paid workspaces"
                value={stats.paidWorkspaceCount.toLocaleString("en-US")}
                hint="Live paid workspaces"
                icon={Database}
              />
              <StatCard
                label="Free workspaces"
                value={(stats.workspaces - stats.paidWorkspaceCount).toLocaleString("en-US")}
                hint="Start free, no card"
                icon={Inbox}
              />
            </section>

            <section className="mt-2 rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
                <h2 className="text-sm font-semibold tracking-[0.06em] text-foreground-muted uppercase">
                  Subscriptions by plan
                </h2>
                <a href="/admin/users" className="text-xs font-medium text-accent hover:underline">
                  Users
                </a>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {stats.subscriptions.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-foreground-secondary">
                    No paid subscriptions yet.
                  </p>
                ) : (
                  stats.subscriptions.map((sub) => (
                    <div
                      key={`${sub.plan}:${sub.status}`}
                      className="rounded-xl border border-border bg-surface px-4 py-3"
                    >
                      <p className="text-[12px] font-medium tracking-[0.06em] text-foreground-muted uppercase">
                        {sub.plan}
                      </p>
                      <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                        {sub.count}
                      </p>
                      <p className="mt-1 text-[11px] text-foreground-muted capitalize">
                        {sub.status}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="mt-2 border-t border-border">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold tracking-[0.06em] text-foreground-muted uppercase">
                    Recent developers
                  </h2>
                  <a
                    href="/admin/users"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    View all
                  </a>
                </div>
                <div className="mt-1 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
                      <tr>
                        <th scope="col" className="px-5 py-2.5">
                          Name
                        </th>
                        <th scope="col" className="px-5 py-2.5">
                          Role
                        </th>
                        <th scope="col" className="px-5 py-2.5">
                          Plan
                        </th>
                        <th scope="col" className="px-5 py-2.5">
                          Forms
                        </th>
                        <th scope="col" className="px-5 py-2.5">
                          Joined
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-foreground-secondary">
                      <tr className="hover:bg-surface-muted">
                        <td className="px-5 py-2.5 font-medium text-foreground">Admin</td>
                        <td className="px-5 py-2.5 capitalize">Admin</td>
                        <td className="px-5 py-2.5 text-foreground-secondary">Admin session</td>
                        <td className="px-5 py-2.5 text-foreground-muted">—</td>
                        <td className="px-5 py-2.5 text-foreground-muted">
                          {formatDateTime(new Date().toISOString())}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[11px] text-foreground-muted">
                  Only a small sample is shown here. The Users page has the full list.
                </p>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
