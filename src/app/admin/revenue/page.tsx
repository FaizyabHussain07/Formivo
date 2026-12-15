import { Activity, CreditCard, TrendingUp, Users } from "lucide-react";

import { AdminShell } from "@/components/admin/admin-shell";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdminSession } from "@/lib/admin/auth";
import { getPlatformStats } from "@/lib/admin/metrics";

export const metadata = { title: "Admin revenue", robots: { index: false } };
export const instant = false;

export default async function Page() {
  const session = await requireAdminSession();
  const stats = await getPlatformStats();

  return (
    <AdminShell username={session.username} currentPath="/admin/revenue">
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Revenue"
          title="Paid growth and revenue metrics"
          description="Paid subscribers, active paid workspaces, and plan-level breakdowns read from the subscription table. Nothing here is estimated or simulated."
        />

        {stats.available ? null : (
          <Alert tone="warning" title="Revenue data unavailable">
            {stats.reason ?? "The database could not be read."}
          </Alert>
        )}

        {stats.available ? (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Paid subscriptions"
              value={stats.paidSubscriptionCount.toLocaleString("en-US")}
              hint="Workspaces on a paid plan"
              icon={CreditCard}
            />
            <StatCard
              label="Paid workspaces"
              value={stats.paidWorkspaceCount.toLocaleString("en-US")}
              hint="Live paid workspaces"
              icon={Users}
            />
            <StatCard
              label="Free workspaces"
              value={(stats.workspaces - stats.paidWorkspaceCount).toLocaleString("en-US")}
              hint="Start free, no card"
              icon={Activity}
            />
            <StatCard
              label="Total workspaces"
              value={stats.workspaces.toLocaleString("en-US")}
              hint="All workspaces"
              icon={TrendingUp}
            />
          </section>
        ) : null}

        {stats.available ? (
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Subscriptions by plan</h2>
              <a href="/admin" className="text-xs font-medium text-accent hover:underline">
                Overview
              </a>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {stats.subscriptions.length === 0 ? (
                <p className="px-5 py-4 text-sm text-foreground-secondary">
                  No subscription rows yet. Every workspace starts on Free.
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
                    {sub.plan !== "free" ? (
                      <p className="mt-1 text-[11px] text-accent">Paid workspace</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-foreground-muted">Free tier</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}

        {stats.available ? (
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Paid growth</h2>
              <a
                href="/admin/analytics"
                className="text-xs font-medium text-accent hover:underline"
              >
                Analytics
              </a>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Paid workspaces
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.paidWorkspaceCount}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">
                  Active paid workspaces tracked in the subscription table.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Free workspaces
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.workspaces - stats.paidWorkspaceCount}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">
                  Workspaces still on the Free plan.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Paid upsell surface
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.paidSubscriptionCount}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">
                  Workspaces on a paid plan across all statuses.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Total workspaces
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.workspaces}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">
                  All workspaces in the system.
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {stats.available ? (
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Metric health</h2>
              <a
                href="/admin/analytics"
                className="text-xs font-medium text-accent hover:underline"
              >
                Analytics
              </a>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Submissions
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.submissions.toLocaleString("en-US")}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">
                  {stats.submissionsLast7Days} in the last 7 days
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Active forms
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.activeForms}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">Out of {stats.forms} forms</p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[12px] leading-4 font-medium text-foreground-muted">
                  Pending invitations
                </p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {stats.pendingInvitations}
                </p>
                <p className="mt-1 text-[11px] text-foreground-muted">Awaiting client acceptance</p>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </AdminShell>
  );
}
