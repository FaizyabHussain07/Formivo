import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import { ANALYTICS_RANGE_LABELS, ANALYTICS_RANGES, type AnalyticsResult } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { LEAD_STATUS_LABELS, LEAD_STATUSES } from "@/lib/submissions/queries";

export function AnalyticsView({
  analytics,
  basePath,
  rangeHref,
}: {
  analytics: AnalyticsResult;
  basePath: string;
  rangeHref: (days: number) => string;
}) {
  const maxDaily = Math.max(1, ...analytics.daily.map((day) => day.count));
  const converted = analytics.byStatus.converted;
  const longestRange = ANALYTICS_RANGES[ANALYTICS_RANGES.length - 1] ?? 30;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div
          className="inline-flex w-fit gap-0.5 rounded border border-border bg-background p-0.5"
          role="group"
          aria-label="Date range"
        >
          {ANALYTICS_RANGES.filter((days) => days <= analytics.maxRangeDays).map((days) => (
            <Link
              key={days}
              href={rangeHref(days)}
              className={
                analytics.rangeDays === days
                  ? "rounded-sm bg-surface-muted px-3 py-1 text-[12px] font-medium text-foreground"
                  : "rounded-sm px-3 py-1 text-[12px] text-foreground-muted transition-colors hover:text-foreground"
              }
            >
              {ANALYTICS_RANGE_LABELS[days]}
            </Link>
          ))}
        </div>
        {analytics.maxRangeDays < longestRange ? (
          <p className="text-xs text-foreground-muted">
            {analytics.planName} includes up to{" "}
            {ANALYTICS_RANGE_LABELS[analytics.maxRangeDays as keyof typeof ANALYTICS_RANGE_LABELS]}{" "}
            of history.{" "}
            <Link href="/pricing" className="text-accent hover:underline">
              Compare plans
            </Link>
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Submissions"
          value={analytics.total.toLocaleString("en-US")}
          hint={`Last ${ANALYTICS_RANGE_LABELS[analytics.rangeDays]}`}
        />
        <StatCard
          label="New"
          value={analytics.byStatus.new.toLocaleString("en-US")}
          hint="Waiting for review"
        />
        <StatCard
          label="Qualified"
          value={analytics.byStatus.qualified.toLocaleString("en-US")}
          hint="Marked qualified"
        />
        <StatCard
          label="Converted"
          value={converted.toLocaleString("en-US")}
          hint="Closed as a customer"
        />
      </div>

      <section
        aria-labelledby="volume-heading"
        className="rounded-lg border border-border bg-surface p-5"
      >
        <div className="flex flex-col gap-1">
          <h2 id="volume-heading" className="text-[15px] leading-6 font-semibold text-foreground">
            Submission volume
          </h2>
          <p className="text-[13px] text-foreground-muted">
            {formatDate(analytics.start)} – {formatDate(analytics.end)}
          </p>
        </div>
        {analytics.total === 0 ? (
          <p className="mt-6 text-sm text-foreground-muted">
            No submissions in this period yet. Daily volume appears here as leads arrive.
          </p>
        ) : (
          <div
            className="mt-5 flex h-40 items-stretch gap-1 overflow-hidden"
            role="img"
            aria-label={`Daily submissions chart, highest day ${maxDaily}`}
          >
            {analytics.daily.map((day) => (
              <div
                key={day.date}
                className="group relative flex min-w-1 flex-1 flex-col justify-end"
                title={`${day.date}: ${day.count}`}
              >
                <div
                  className="w-full rounded-t-[3px] bg-accent transition-colors group-hover:bg-brand-mint"
                  style={{
                    height: `${Math.max(day.count === 0 ? 1 : 4, (day.count / maxDaily) * 100)}%`,
                  }}
                />
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex justify-between text-xs text-foreground-muted">
          <span>{analytics.daily[0]?.date}</span>
          <span>{analytics.daily.at(-1)?.date}</span>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="status-heading"
          className="rounded-lg border border-border bg-surface p-5"
        >
          <h2 id="status-heading" className="text-[15px] leading-6 font-semibold text-foreground">
            Lead status
          </h2>
          {analytics.total === 0 ? (
            <p className="mt-4 text-sm text-foreground-muted">No submissions in this period.</p>
          ) : (
            <dl className="mt-4 flex flex-col gap-3">
              {LEAD_STATUSES.map((status) => {
                const count = analytics.byStatus[status];
                const pct = analytics.total === 0 ? 0 : Math.round((count / analytics.total) * 100);
                return (
                  <div key={status} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-sm text-foreground-secondary">
                        {LEAD_STATUS_LABELS[status]}
                      </dt>
                      <dd className="text-sm font-medium text-foreground">
                        {count}{" "}
                        <span className="text-xs font-normal text-foreground-muted">({pct}%)</span>
                      </dd>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </dl>
          )}
        </section>

        <section
          aria-labelledby="forms-heading"
          className="rounded-lg border border-border bg-surface p-5"
        >
          <h2 id="forms-heading" className="text-[15px] leading-6 font-semibold text-foreground">
            Forms
          </h2>
          {analytics.byForm.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No forms yet"
                description="Create a form to start collecting leads."
              />
            </div>
          ) : (
            <div className="mt-4">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Form</TableHeaderCell>
                    <TableHeaderCell className="text-right">Submissions</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {analytics.byForm.map((form) => (
                    <TableRow key={form.formId}>
                      <TableCell>
                        <Link
                          href={`${basePath}/${form.formId}`}
                          className="text-accent hover:underline"
                        >
                          {form.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right">{form.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
