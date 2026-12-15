import Link from "next/link";
import {
  Activity,
  BarChart3,
  CreditCard,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { adminLogoutAction } from "@/app/admin/actions";

type NavItem = { href: string; label: string; icon: LucideIcon };

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Dashboard",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/admin/revenue", label: "Revenue", icon: CreditCard },
    ],
  },
  {
    label: "Accounts",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/forms", label: "Forms", icon: FileText },
      { href: "/admin/submissions", label: "Submissions", icon: Inbox },
      { href: "/admin/clients", label: "Client access", icon: UsersRound },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/admin/notifications", label: "Notifications", icon: Activity },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    ],
  },
];

export function AdminShell({
  username,
  currentPath,
  children,
}: {
  username: string;
  currentPath: string;
  children: React.ReactNode;
}) {
  const activeLabel =
    navGroups.flatMap((group) => group.items).find((item) => item.href === currentPath)?.label ??
    "Overview";

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex w-full max-w-[1400px]">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
          <div className="flex h-16 items-center gap-2 border-b border-border px-5">
            <Link href="/admin" className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-foreground">
                F
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Formivo <span className="font-normal text-foreground-muted">admin</span>
              </span>
            </Link>
          </div>

          <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-4">
            {navGroups.map((group) => (
              <div key={group.label} className="mb-5">
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-foreground-muted uppercase">
                  {group.label}
                </p>
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const active = currentPath === item.href;
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={
                            active
                              ? "flex items-center gap-2.5 rounded-lg bg-accent-subtle px-2.5 py-2 text-sm font-medium text-accent"
                              : "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
                          }
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-border p-3">
            <div className="mb-2 flex items-center gap-2 rounded-lg px-2 py-1.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground">
                {username.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{username}</p>
                <p className="text-[11px] text-foreground-muted">Operator</p>
              </div>
            </div>
            <form action={adminLogoutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </button>
            </form>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-[0.12em] text-foreground-muted uppercase">
                  Admin dashboard
                </p>
                <p className="truncate text-sm font-semibold text-foreground">{activeLabel}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-foreground-muted sm:inline">{username}</span>
                <form action={adminLogoutAction} className="hidden lg:block">
                  <button
                    type="submit"
                    className="rounded-md border border-border px-2.5 py-1.5 text-xs text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
                  >
                    Sign out
                  </button>
                </form>
                <Link
                  href="/"
                  className="rounded-md border border-border px-2.5 py-1.5 text-xs text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  View site
                </Link>
              </div>
            </div>

            <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
              {navGroups
                .flatMap((group) => group.items)
                .map((item) => {
                  const active = currentPath === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        active
                          ? "shrink-0 rounded-md bg-accent-subtle px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-accent"
                          : "shrink-0 rounded-md px-2.5 py-1.5 text-xs whitespace-nowrap text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
                      }
                    >
                      {item.label}
                    </Link>
                  );
                })}
            </nav>
          </header>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
