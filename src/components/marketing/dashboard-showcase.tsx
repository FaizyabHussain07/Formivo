import {
  ArrowUpRight,
  Bell,
  ChartNoAxesColumn,
  ChevronDown,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";

/**
 * Marketing preview of the real Formivo workspace.
 *
 * This is a static, isolated component: it renders sample data only, it never
 * reads from the database and it cannot show a customer record. Screen readers
 * get one short description instead of a hundred decorative fragments.
 */
const nav = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Forms", icon: FolderOpen },
  { label: "Submissions", icon: Inbox },
  { label: "Leads", icon: Users },
  { label: "Analytics", icon: ChartNoAxesColumn },
  { label: "Settings", icon: Settings },
];

const stats = [
  { label: "Submissions", value: "148", change: "+12 this week", tone: "up" },
  { label: "New leads", value: "12", change: "6 need review", tone: "flat" },
  { label: "Active forms", value: "6", change: "of 10 on Pro", tone: "flat" },
  { label: "Client viewers", value: "4", change: "2 forms shared", tone: "flat" },
] as const;

const trend = [18, 26, 22, 34, 30, 45, 40, 52, 47, 61, 55, 68, 63, 74];

const submissions = [
  {
    name: "Jordan Alvarez",
    email: "jordan@northside.co",
    form: "Contact",
    status: "New",
    tone: "accent",
    when: "2m ago",
  },
  {
    name: "Priya Raman",
    email: "priya@ramanlegal.com",
    form: "Quote request",
    status: "Contacted",
    tone: "warning",
    when: "1h ago",
  },
  {
    name: "Tomas Lind",
    email: "tomas@lindstudio.se",
    form: "Newsletter",
    status: "Qualified",
    tone: "accent",
    when: "3h ago",
  },
  {
    name: "Maya Chen",
    email: "maya@chenworks.io",
    form: "Contact",
    status: "Converted",
    tone: "success",
    when: "5h ago",
  },
] as const;

const forms = [
  { name: "Contact", count: 62, share: 100 },
  { name: "Quote request", count: 41, share: 66 },
  { name: "Newsletter", count: 27, share: 44 },
] as const;

const activity = [
  { text: "Jordan Alvarez submitted Contact", when: "2m" },
  { text: "Priya Raman moved to Contacted", when: "1h" },
  { text: "Client access granted on Quote request", when: "3h" },
] as const;

function trendPoints(): string {
  const max = Math.max(...trend);
  const step = 100 / (trend.length - 1);
  return trend.map((value, index) => `${index * step},${100 - (value / max) * 88}`).join(" ");
}

export function DashboardShowcase({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <div className="preview-frame overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/70 px-3.5 py-2.5">
          <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span className="size-2 rounded-full bg-border-strong" />
            <span className="size-2 rounded-full bg-border-strong" />
            <span className="size-2 rounded-full bg-border-strong" />
          </div>
          <p className="min-w-0 truncate rounded-md border border-border bg-surface px-3 py-0.5 font-mono text-[10px] text-foreground-muted">
            formivo.faizyab.me/dashboard
          </p>
          <Badge tone="neutral" className="shrink-0">
            Sample data
          </Badge>
        </div>

        <div aria-hidden="true" className="grid bg-background sm:grid-cols-[10.5rem_1fr]">
          <aside className="hidden flex-col gap-4 border-r border-border bg-surface/60 p-3 sm:flex">
            <div className="flex items-center gap-2 px-1">
              <span className="flex size-6 items-center justify-center rounded-md bg-brand-mint text-[10px] font-bold text-brand-ink">
                F
              </span>
              <span className="text-[12px] font-semibold tracking-tight text-foreground">
                Formivo
              </span>
            </div>

            <nav className="flex flex-col gap-0.5">
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <span
                    key={item.label}
                    className={
                      item.active
                        ? "flex items-center gap-2 rounded-md bg-accent-subtle px-2 py-1.5 text-[11px] font-medium text-accent-hover"
                        : "flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] text-foreground-secondary"
                    }
                  >
                    <Icon className="size-3.5" />
                    {item.label}
                  </span>
                );
              })}
            </nav>

            <div className="mt-auto rounded-lg border border-border bg-surface p-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-semibold tracking-[0.1em] text-foreground-muted uppercase">
                  Pro plan
                </p>
                <span className="font-mono text-[8.5px] text-foreground-muted">37%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full w-[37%] rounded-full bg-accent" />
              </div>
              <p className="mt-1.5 font-mono text-[8.5px] text-foreground-muted">740 / 2,000</p>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/40 px-3.5 py-3 sm:px-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-semibold tracking-tight text-foreground">
                    Welcome back, Alex
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-1.5 py-0.5 text-[8.5px] font-medium text-success">
                    <span className="live-dot" />
                    Live
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[9px] text-foreground-muted">
                  Northside Studio · 6 forms · 148 submissions this month
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="hidden h-6 items-center gap-1.5 rounded-md border border-border bg-surface px-2 text-[9.5px] text-foreground-muted sm:inline-flex">
                  <Search className="size-3" />
                  Search
                </span>
                <span className="flex size-6 items-center justify-center rounded-md border border-border bg-surface">
                  <Bell className="size-3 text-foreground-muted" />
                </span>
                <span className="inline-flex h-6 items-center gap-1 rounded-md bg-accent px-2 text-[9.5px] font-medium text-accent-foreground">
                  <Plus className="size-2.5" />
                  New form
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label} className="flex min-w-0 flex-col gap-1 bg-background p-3">
                  <p className="truncate text-[8.5px] font-semibold tracking-[0.08em] text-foreground-muted uppercase">
                    {stat.label}
                  </p>
                  <p className="text-xl leading-none font-semibold tracking-[-0.03em] text-foreground">
                    {stat.value}
                  </p>
                  <p
                    className={
                      stat.tone === "up"
                        ? "flex items-center gap-0.5 truncate text-[8.5px] text-success"
                        : "truncate text-[8.5px] text-foreground-muted"
                    }
                  >
                    {stat.tone === "up" ? <ArrowUpRight className="size-2.5" /> : null}
                    {stat.change}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[1.35fr_1fr]">
              <div className="flex min-w-0 flex-col gap-3">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[9.5px] font-semibold tracking-[0.08em] text-foreground-muted uppercase">
                      Submissions · last 14 days
                    </p>
                    <span className="inline-flex items-center gap-1 font-mono text-[9px] text-success">
                      <ArrowUpRight className="size-2.5" />
                      24%
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="mt-2 h-24 w-full text-accent"
                    role="img"
                    aria-label="Submission trend rising over fourteen days, sample data"
                  >
                    <defs>
                      <linearGradient id="showcase-trend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polygon
                      points={`0,100 ${trendPoints()} 100,100`}
                      fill="url(#showcase-trend)"
                    />
                    <polyline
                      points={trendPoints()}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  <div className="mt-1 flex justify-between font-mono text-[8px] text-foreground-muted">
                    <span>Dec 1</span>
                    <span>Dec 7</span>
                    <span>Dec 14</span>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-surface">
                  <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                    <p className="text-[9.5px] font-semibold tracking-[0.08em] text-foreground-muted uppercase">
                      Recent submissions
                    </p>
                    <span className="inline-flex items-center gap-1 text-[9px] text-foreground-muted">
                      View all
                      <ArrowUpRight className="size-2.5" />
                    </span>
                  </div>
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border font-mono text-[8px] tracking-[0.08em] text-foreground-muted uppercase">
                        <th scope="col" className="px-3 py-1.5 font-medium">
                          Lead
                        </th>
                        <th scope="col" className="hidden px-3 py-1.5 font-medium sm:table-cell">
                          Form
                        </th>
                        <th scope="col" className="px-3 py-1.5 font-medium">
                          Status
                        </th>
                        <th
                          scope="col"
                          className="hidden px-3 py-1.5 text-right font-medium md:table-cell"
                        >
                          When
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {submissions.map((submission) => (
                        <tr key={submission.email}>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[9px] font-semibold text-foreground-secondary">
                                {submission.name.charAt(0)}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate text-[10.5px] font-medium text-foreground">
                                  {submission.name}
                                </span>
                                <span className="block truncate text-[9px] text-foreground-muted">
                                  {submission.email}
                                </span>
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-3 py-2 text-[9.5px] text-foreground-secondary sm:table-cell">
                            {submission.form}
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              tone={submission.tone as "accent" | "warning" | "success" | "neutral"}
                            >
                              {submission.status}
                            </Badge>
                          </td>
                          <td className="hidden px-3 py-2 text-right font-mono text-[9px] text-foreground-muted md:table-cell">
                            {submission.when}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <p className="text-[9.5px] font-semibold tracking-[0.08em] text-foreground-muted uppercase">
                    Recent forms
                  </p>
                  <ul className="mt-2 flex flex-col gap-2">
                    {forms.map((form) => (
                      <li key={form.name} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5 text-[10px] text-foreground-secondary">
                            <FolderOpen className="size-3 shrink-0 text-foreground-muted" />
                            <span className="truncate">{form.name}</span>
                          </span>
                          <span className="font-mono text-[9px] text-foreground-muted">
                            {form.count}
                          </span>
                        </div>
                        <div className="h-1 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-accent/70"
                            style={{ width: `${form.share}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex-1 rounded-xl border border-border bg-surface p-3">
                  <p className="flex items-center justify-between text-[9.5px] font-semibold tracking-[0.08em] text-foreground-muted uppercase">
                    Lead activity
                    <ChevronDown className="size-3" />
                  </p>
                  <ul className="mt-2 flex flex-col gap-2.5">
                    {activity.map((item) => (
                      <li key={item.text} className="flex items-start gap-2">
                        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-accent" />
                        <span className="min-w-0 flex-1 text-[9.5px] leading-4 text-foreground-secondary">
                          {item.text}
                        </span>
                        <span className="shrink-0 font-mono text-[8.5px] text-foreground-muted">
                          {item.when}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-border bg-surface-muted/50 p-3">
                  <p className="text-[9.5px] leading-4 text-foreground-muted">
                    Client view is read-only and limited to the forms you share.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <figcaption className="sr-only">
        A preview of the Formivo dashboard using illustration data: sidebar navigation, workspace
        statistics, a fourteen-day submission trend, recent submissions with lead statuses, active
        forms and lead activity.
      </figcaption>
    </figure>
  );
}
