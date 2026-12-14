import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Copy,
  FileText,
  Inbox,
  Mail,
  Plus,
  Search,
  Sparkles,
  Terminal,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import Link from "next/link";

import { PlanLimitNotice } from "@/components/billing/plan-limit-notice";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import { LeadStatusBadge } from "@/components/submissions/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { UsageBar } from "@/components/ui/stat-card";
import type { LimitEnforcement } from "@/lib/billing/form-limit";
import { formatRelative, submissionSummary } from "@/lib/format";
import { formSubmissionEndpoint, type FormWithCounts } from "@/lib/forms/service";
import type { SubmissionActivityPoint, SubmissionRow } from "@/lib/submissions/queries";

type OverviewDeveloper = {
  user: { displayName: string };
  workspace: { name: string };
  plan: { name: string; forms: number; monthlyLeads: number; viewers: number };
  entitlements: { monthlyUsage: number; viewerCount: number; activeFormCount: number };
};

type OverviewStats = {
  total: number;
  newCount: number;
  thisMonth: number;
  latest: SubmissionRow[];
  activity: SubmissionActivityPoint[];
};

export type OverviewViewProps = {
  developer: OverviewDeveloper;
  forms: FormWithCounts[];
  stats: OverviewStats;
  appUrl: string;
  limit: LimitEnforcement;
  showTour: boolean;
};

const CARD =
  "rounded-xl border border-border bg-surface transition-colors hover:border-border-strong/70";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function OverviewView({
  developer,
  forms,
  stats,
  appUrl,
  limit,
  showTour,
}: OverviewViewProps) {
  const entitlements = developer.entitlements;
  const topForms = [...forms].sort((a, b) => b.submissionCount - a.submissionCount).slice(0, 3);
  const peakForms = Math.max(1, ...topForms.map((form) => form.submissionCount));
  const usageRatio =
    developer.plan.monthlyLeads <= 0
      ? 0
      : Math.round((entitlements.monthlyUsage / developer.plan.monthlyLeads) * 100);
  const firstName = developer.user.displayName.split(" ")[0] || developer.user.displayName;
  const firstNameForm = forms[0];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl leading-tight font-semibold tracking-[-0.4px] text-foreground">
              {greeting()}, {firstName}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground-muted">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-mint" />
              Live workspace
            </span>
          </div>
          <p className="text-sm text-foreground-muted">
            {developer.workspace.name} · {developer.plan.name} plan · here is what is happening with
            your forms.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <form action="/submissions" method="get" className="relative">
            <label htmlFor="overview-search" className="sr-only">
              Search submissions
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-foreground-muted"
              aria-hidden="true"
            />
            <input
              id="overview-search"
              name="q"
              type="search"
              placeholder="Search leads…"
              className="h-9 w-40 rounded-lg border border-border bg-surface pr-2.5 pl-8 text-[12.5px] text-foreground placeholder:text-foreground-muted focus-visible:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring sm:w-52"
            />
          </form>
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground-secondary transition-colors hover:border-border-strong hover:text-foreground"
          >
            <Bell className="size-4" aria-hidden="true" />
          </Link>
          <ButtonLink href="/forms" variant="secondary">
            Manage forms
          </ButtonLink>
          <ButtonLink href="/forms/new">
            <Plus aria-hidden="true" />
            Create form
          </ButtonLink>
        </div>
      </section>

      <PlanLimitNotice enforcement={limit} />

      {forms.length === 0 ? (
        <section className={`${CARD} p-6`}>
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-subtle px-3 py-1 text-xs font-medium text-brand-mint">
            <Sparkles className="size-3.5" aria-hidden="true" />
            First run
          </span>
          <h2 className="mt-3 text-lg font-semibold tracking-[-0.2px] text-foreground">
            Get your first submission in under five minutes
          </h2>
          <p className="mt-1 max-w-xl text-sm text-foreground-secondary">
            Formivo works with the form you already have. There is no builder to learn and no API
            key to manage.
          </p>
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              "Create a form and copy its public endpoint.",
              "Point your existing form, or a server route, at the endpoint.",
              "Review leads here, and invite your client read-only access.",
            ].map((step, index) => (
              <li
                key={step}
                className="flex flex-col gap-2 rounded border border-border bg-background p-3"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-accent-subtle font-mono text-[11px] font-semibold text-brand-mint">
                  {index + 1}
                </span>
                <p className="text-[13px] leading-5 text-foreground-secondary">{step}</p>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink href="/forms/new">
              Create your first form
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href="/docs" variant="secondary">
              Read the docs
            </ButtonLink>
          </div>
        </section>
      ) : null}

      <section
        aria-label="Key metrics"
        data-tour="stats"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label="Total submissions"
          value={stats.total.toLocaleString("en-US")}
          icon={Inbox}
          note="All time"
        />
        <KpiCard
          label="New leads"
          value={stats.newCount.toLocaleString("en-US")}
          icon={Mail}
          iconTone="mint"
          note="Waiting for review"
          noteTone="info"
        />
        <KpiCard
          label="Active forms"
          value={entitlements.activeFormCount.toLocaleString("en-US")}
          icon={FileText}
          note={`of ${developer.plan.forms} allowed`}
        />
        <KpiCard
          label="This month"
          value={stats.thisMonth.toLocaleString("en-US")}
          icon={TrendingUp}
          note={`of ${developer.plan.monthlyLeads.toLocaleString("en-US")} monthly`}
        />
      </section>

      {entitlements.monthlyUsage >= developer.plan.monthlyLeads ? (
        <Alert tone="error" title="Monthly submission limit reached">
          New submissions are being rejected for the rest of this billing month. Upgrade on the
          billing page to keep receiving leads.
        </Alert>
      ) : null}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${CARD} flex flex-col gap-4 p-5 lg:col-span-2`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-[15px] leading-6 font-semibold text-foreground">
                Submission activity
              </h2>
              <p className="text-[13px] leading-5 text-foreground-muted">
                Daily submissions across all active endpoints (14 days)
              </p>
            </div>
            <span className="rounded border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-foreground-muted tabular-nums">
              {stats.activity.reduce((sum, point) => sum + point.count, 0).toLocaleString("en-US")}{" "}
              in 14d
            </span>
          </div>
          <ActivityChart points={stats.activity} />
        </div>

        <div className="flex flex-col gap-4">
          <div className={`${CARD} flex flex-col gap-3 p-4`}>
            <h2 className="text-[15px] leading-6 font-semibold text-foreground">Quick actions</h2>
            <div className="flex flex-col gap-2">
              <QuickAction
                href={firstNameForm ? `/forms/${firstNameForm.id}/integration` : "/forms"}
                icon={Copy}
                label="Copy endpoint URL"
              />
              <QuickAction href="/clients" icon={UserPlus} label="Invite client viewer" />
              <QuickAction
                href="/docs/quickstart"
                icon={Terminal}
                label="HTML & React quickstart"
              />
            </div>
          </div>

          <div className={`${CARD} flex flex-col gap-3 p-4`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] leading-6 font-semibold text-foreground">Plan usage</h2>
              <Link
                href="/billing"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-mint hover:underline"
              >
                Manage <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <UsageBar
              used={entitlements.monthlyUsage}
              limit={developer.plan.monthlyLeads}
              label={`${developer.plan.name} submissions`}
            />
            <p className="text-[11px] text-foreground-muted tabular-nums">
              {usageRatio}% of this billing month used
            </p>
          </div>

          <div className={`${CARD} flex flex-1 flex-col gap-3 p-4`} data-tour="forms">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] leading-6 font-semibold text-foreground">
                Top performing forms
              </h2>
              <Link
                href="/forms"
                className="text-[12px] font-medium text-brand-mint hover:underline"
              >
                View all
              </Link>
            </div>
            {topForms.length === 0 ? (
              <p className="text-[13px] text-foreground-muted">No forms yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {topForms.map((form, index) => (
                  <li
                    key={form.id}
                    data-tour={index === 0 ? "starter-form" : undefined}
                    className="flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/forms/${form.id}`}
                        className="truncate text-[13px] text-foreground transition-colors hover:text-brand-mint"
                      >
                        {form.name}
                      </Link>
                      <span className="shrink-0 text-[12px] text-foreground-muted tabular-nums">
                        {form.submissionCount.toLocaleString("en-US")}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                      <div
                        className={
                          index === 0
                            ? "h-full rounded-full bg-brand-mint"
                            : "h-full rounded-full bg-accent"
                        }
                        style={{
                          width: `${Math.max(4, Math.round((form.submissionCount / peakForms) * 100))}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {firstNameForm ? (
              <p
                data-tour="endpoint"
                className="mt-auto truncate border-t border-border pt-2 font-mono text-[11px] text-foreground-muted"
              >
                {formSubmissionEndpoint(appUrl, firstNameForm.id).replace(/^https?:\/\//, "")}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${CARD} flex flex-col overflow-hidden lg:col-span-2`} data-tour="leads">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="text-[15px] leading-6 font-semibold text-foreground">
              Recent submissions
            </h2>
            <Link
              href="/submissions"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-mint hover:underline"
            >
              Open inbox <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          {stats.latest.length === 0 ? (
            <div className="flex flex-col items-start gap-2 p-6">
              <Inbox className="size-5 text-foreground-muted" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No submissions yet</p>
              <p className="max-w-md text-[13px] text-foreground-secondary">
                Send a test submission from a form&apos;s integration tab to see the full flow, or
                connect your website form.
              </p>
              {forms.length > 0 ? (
                <ButtonLink href="/forms" size="sm" className="mt-1">
                  Open your forms
                </ButtonLink>
              ) : null}
            </div>
          ) : (
            <RecentTable items={stats.latest} />
          )}
        </div>

        <div className={`${CARD} flex flex-col gap-3 p-4`} data-tour="clients">
          <h2 className="text-[15px] leading-6 font-semibold text-foreground">Recent activity</h2>
          {stats.latest.length === 0 ? (
            <p className="text-[13px] text-foreground-muted">
              Activity appears here when your endpoints start receiving submissions.
            </p>
          ) : (
            <ol className="flex flex-col gap-4">
              {stats.latest.map((submission, index) => {
                const summary = submissionSummary(submission.data);
                return (
                  <li key={submission.id} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={
                        index === 0
                          ? "mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-mint"
                          : "mt-1.5 size-1.5 shrink-0 rounded-full bg-border-strong"
                      }
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-[13px] leading-5 text-foreground">
                        New submission on <span className="font-medium">{submission.formName}</span>
                      </p>
                      <span className="text-[12px] text-foreground-muted tabular-nums">
                        {formatRelative(submission.createdAt)} ·{" "}
                        <span className="font-mono">201 Created</span>
                        {summary.name ? ` · ${summary.name}` : ""}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3 text-[12px] text-foreground-muted">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-mint" />
              {entitlements.viewerCount} of {developer.plan.viewers} client viewers
            </span>
            <Link href="/clients" className="font-medium text-brand-mint hover:underline">
              Manage
            </Link>
          </div>
        </div>
      </section>

      {showTour ? <WelcomeTour start /> : null}
    </div>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  note,
  noteTone = "muted",
  iconTone = "muted",
}: {
  label: string;
  value: string;
  icon: typeof Inbox;
  note: string;
  noteTone?: "muted" | "info" | "success";
  iconTone?: "muted" | "mint";
}) {
  const noteClass =
    noteTone === "info"
      ? "bg-surface-muted text-foreground-secondary"
      : noteTone === "success"
        ? "bg-accent-subtle text-brand-mint"
        : "bg-surface-muted text-foreground-muted";

  return (
    <div className={`${CARD} flex h-full flex-col justify-between gap-4 p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[12px] leading-4 font-medium tracking-[0.02em] text-foreground-muted">
          {label}
        </h2>
        <span
          className={
            iconTone === "mint"
              ? "flex size-8 items-center justify-center rounded-lg border border-brand-mint/25 bg-accent-subtle text-brand-mint"
              : "flex size-8 items-center justify-center rounded-lg border border-border bg-surface-muted text-accent"
          }
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[26px] leading-8 font-semibold tracking-[-0.03em] text-foreground tabular-nums">
          {value}
        </span>
        <span
          className={`w-fit shrink-0 rounded-full px-2 py-0.5 text-[11px] leading-4 font-medium tabular-nums ${noteClass}`}
        >
          {note}
        </span>
      </div>
    </div>
  );
}

function ActivityChart({ points }: { points: { date: string; count: number }[] }) {
  const max = Math.max(1, ...points.map((point) => point.count));
  const total = points.reduce((sum, point) => sum + point.count, 0);

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-foreground-muted tabular-nums">
        <span>Peak {max.toLocaleString("en-US")} / day</span>
        <span>Daily total</span>
      </div>
      <div
        role="img"
        aria-label={`Submission activity for the last 14 days, ${total} submissions in total, peak ${max} in one day.`}
        className="flex min-h-40 flex-1 items-end gap-1.5 border-b border-border pb-1"
      >
        {points.map((point, index) => {
          const height = point.count === 0 ? 2 : Math.max(5, Math.round((point.count / max) * 100));
          const isToday = index === points.length - 1;
          return (
            <div key={point.date} className="flex h-full flex-1 items-end">
              <div
                title={`${point.date} · ${point.count} ${point.count === 1 ? "submission" : "submissions"}`}
                style={{ height: `${height}%` }}
                className={
                  isToday
                    ? "w-full rounded-t-[3px] bg-brand-mint transition-colors"
                    : "w-full rounded-t-[3px] bg-accent transition-colors hover:bg-brand-mint"
                }
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[11px] text-foreground-muted tabular-nums">
        {[0, 4, 8, 12, 13].map((index) => {
          const point = points[index];
          if (!point) return null;
          const label =
            index === 13
              ? "Today"
              : new Date(`${point.date}T00:00:00Z`).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                });
          return (
            <span key={point.date} className={index === 13 ? "text-brand-mint" : undefined}>
              {label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof Inbox;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2.5 transition-colors hover:border-border-strong"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <Icon className="size-4 shrink-0 text-brand-mint" aria-hidden="true" />
        <span className="truncate text-[13px] font-medium text-foreground">{label}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-foreground-muted" aria-hidden="true" />
    </Link>
  );
}

function RecentTable({ items }: { items: SubmissionRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="border-b border-border bg-surface-muted/60">
          <tr>
            <th scope="col" className="px-4 py-2.5 text-[11px] font-medium text-foreground-muted">
              Contact
            </th>
            <th
              scope="col"
              className="hidden px-4 py-2.5 text-[11px] font-medium text-foreground-muted sm:table-cell"
            >
              Form
            </th>
            <th scope="col" className="px-4 py-2.5 text-[11px] font-medium text-foreground-muted">
              Status
            </th>
            <th
              scope="col"
              className="px-4 py-2.5 text-right text-[11px] font-medium text-foreground-muted"
            >
              Received
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((submission) => {
            const summary = submissionSummary(submission.data);
            return (
              <tr key={submission.id} className="transition-colors hover:bg-surface-muted/50">
                <td className="max-w-[220px] px-4 py-3">
                  <Link href={`/submissions/${submission.id}`} className="flex flex-col gap-0.5">
                    <span className="truncate text-[13px] font-medium text-foreground">
                      {summary.name ?? summary.email ?? "Unnamed submission"}
                    </span>
                    {summary.name && summary.email ? (
                      <span className="truncate text-[12px] text-foreground-muted">
                        {summary.email}
                      </span>
                    ) : null}
                  </Link>
                </td>
                <td className="hidden max-w-[160px] px-4 py-3 sm:table-cell">
                  <span className="block truncate text-[13px] text-foreground-secondary">
                    {submission.formName}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <LeadStatusBadge status={submission.status} />
                </td>
                <td className="px-4 py-3 text-right text-[12px] whitespace-nowrap text-foreground-muted tabular-nums">
                  <time dateTime={submission.createdAt}>
                    {formatRelative(submission.createdAt)}
                  </time>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
