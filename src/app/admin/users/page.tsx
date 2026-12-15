import { AdminShell } from "@/components/admin/admin-shell";
import { Alert } from "@/components/ui/alert";
import { requireAdminSession } from "@/lib/admin/auth";
import { getPlatformStats, listRecentUsers } from "@/lib/admin/metrics";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Admin users", robots: { index: false } };
export const instant = false;

export default async function Page() {
  const session = await requireAdminSession();
  const [users, stats] = await Promise.all([listRecentUsers(200), getPlatformStats()]);

  return (
    <AdminShell username={session.username} currentPath="/admin/users">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Users</h1>
          <p className="text-sm text-foreground-secondary">
            Real accounts from the application database. Local dev-only rows have been removed from
            this view, so it cannot show a user that only exists on localhost.
          </p>
        </header>

        {stats.available ? null : (
          <Alert tone="warning" title="Users unavailable">
            {stats.reason ?? "The database could not be read."}
          </Alert>
        )}

        {stats.available ? (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">Accounts</p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {stats.profiles.toLocaleString("en-US")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">Developers</p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {stats.developers.toLocaleString("en-US")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">Clients</p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {stats.clients.toLocaleString("en-US")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-[12px] leading-4 font-medium text-foreground-muted">Workspaces</p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {stats.workspaces.toLocaleString("en-US")}
              </p>
            </div>
          </section>
        ) : null}

        <section className="rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold text-foreground">All accounts</h2>
            <a href="/admin" className="text-xs font-medium text-accent hover:underline">
              Overview
            </a>
          </div>

          {users.length === 0 ? (
            <p className="px-5 py-4 text-sm text-foreground-secondary">No accounts found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-2.5">
                      Name
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      Roles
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
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="px-5 py-2.5 font-medium text-foreground">
                        {user.displayName}
                      </td>
                      <td className="px-5 py-2.5 capitalize">{user.roles.join(", ") || "none"}</td>
                      <td className="px-5 py-2.5 capitalize">{user.plan}</td>
                      <td className="px-5 py-2.5 font-mono text-xs">{user.formCount}</td>
                      <td className="px-5 py-2.5 text-xs">
                        {user.createdAt ? formatDateTime(user.createdAt) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-3 text-xs text-foreground-muted">
            This list is capped at 200 rows for the dashboard. The actual database may have more.
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
