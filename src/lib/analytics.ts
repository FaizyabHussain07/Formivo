import "server-only";

import { requireUserId } from "@/lib/auth/session";
import { getWorkspaceEntitlements } from "@/lib/billing/entitlements";
import type { PlanKey } from "@/lib/billing/plans";
import { withTenant } from "@/lib/db/tenant";
import { AppError } from "@/lib/errors";

import { LEAD_STATUSES, isLeadStatus, type LeadStatus } from "./submissions/queries";

/**
 * A workspace only sees the options its plan includes: free 30 days, Lite 90 days,
 * Pro 1 year, Agency 2 years. Retention is never shortened; this only limits how far
 * back the analytics query reads.
 */
export const ANALYTICS_RANGES = [7, 30, 90, 180, 365, 730] as const;

export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const ANALYTICS_RANGE_LABELS: Record<AnalyticsRange, string> = {
  7: "7 days",
  30: "30 days",
  90: "90 days",
  180: "6 months",
  365: "1 year",
  730: "2 years",
};

export type AnalyticsResult = {
  rangeDays: AnalyticsRange;
  maxRangeDays: number;
  planKey: PlanKey;
  planName: string;
  start: string;
  end: string;
  total: number;
  byStatus: Record<LeadStatus, number>;
  daily: { date: string; count: number }[];
  byForm: { formId: string; name: string; count: number }[];
};

export function parseAnalyticsRange(value: string | null | undefined): AnalyticsRange {
  const days = Number(value);
  return (ANALYTICS_RANGES as readonly number[]).includes(days) ? (days as AnalyticsRange) : 30;
}

export function clampAnalyticsRange(range: AnalyticsRange, maxDays: number): AnalyticsRange {
  if (range <= maxDays) return range;
  const allowed = ANALYTICS_RANGES.filter((days) => days <= maxDays);
  return allowed.at(-1) ?? ANALYTICS_RANGES[0]!;
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const MAX_CHART_BUCKETS = 110;

function buildBuckets(start: Date, end: Date): { dates: string[]; bucketDays: number } {
  const first = startOfUtcDay(start).getTime();
  const last = startOfUtcDay(end).getTime();
  const totalDays = Math.floor((last - first) / 86_400_000) + 1;
  const bucketDays = Math.max(1, Math.ceil(totalDays / MAX_CHART_BUCKETS));
  const dates: string[] = [];
  for (let offset = 0; offset < totalDays; offset += bucketDays) {
    dates.push(isoDate(new Date(first + offset * 86_400_000)));
  }
  return { dates, bucketDays };
}

export async function getAnalytics(input: {
  workspaceId: string;
  formId?: string;
  rangeDays?: AnalyticsRange;
}): Promise<AnalyticsResult> {
  const userId = await requireUserId();
  const entitlements = await getWorkspaceEntitlements(input.workspaceId);
  const maxRangeDays = entitlements.plan.analyticsDays;
  const rangeDays = clampAnalyticsRange(input.rangeDays ?? 30, maxRangeDays);

  const forms = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{ id: string; name: string }>(
      "select id, name from public.forms where workspace_id = $1",
      [input.workspaceId],
    );
    return rows;
  });

  const names = new Map(forms.map((form) => [form.id, form.name]));
  if (input.formId && !names.has(input.formId)) throw new AppError("FORM_NOT_FOUND");

  const formIds = input.formId ? [input.formId] : [...names.keys()];
  const end = new Date();
  const start = startOfUtcDay(new Date(end.getTime() - (rangeDays - 1) * 86_400_000));
  const { dates: buckets, bucketDays } = buildBuckets(start, end);

  const base = {
    rangeDays,
    maxRangeDays,
    planKey: entitlements.planKey,
    planName: entitlements.plan.name,
    start: start.toISOString(),
    end: end.toISOString(),
  };

  const emptyStatus = Object.fromEntries(LEAD_STATUSES.map((status) => [status, 0])) as Record<
    LeadStatus,
    number
  >;

  if (formIds.length === 0) {
    return {
      ...base,
      total: 0,
      byStatus: emptyStatus,
      daily: buckets.map((date) => ({ date, count: 0 })),
      byForm: [],
    };
  }

  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{
      form_id: string;
      status: string;
      created_at: string;
    }>(
      `select form_id, status, created_at::text as created_at
         from public.submissions
        where form_id = any($1::uuid[]) and created_at >= $2`,
      [formIds, start.toISOString()],
    );
    return rows;
  });

  const byStatus = { ...emptyStatus };
  const firstDay = start.getTime();
  const bucketCounts = new Array<number>(buckets.length).fill(0);
  const formCounts = new Map<string, number>();

  for (const row of rows) {
    if (isLeadStatus(row.status)) byStatus[row.status] += 1;
    const day = Date.parse(`${row.created_at.slice(0, 10)}T00:00:00.000Z`);
    const bucket = Math.floor((day - firstDay) / 86_400_000 / bucketDays);
    if (bucket >= 0 && bucket < bucketCounts.length) bucketCounts[bucket]! += 1;
    formCounts.set(row.form_id, (formCounts.get(row.form_id) ?? 0) + 1);
  }

  return {
    ...base,
    total: rows.length,
    byStatus,
    daily: buckets.map((date, index) => ({ date, count: bucketCounts[index] ?? 0 })),
    byForm: formIds
      .map((formId) => ({
        formId,
        name: names.get(formId) ?? "Unknown form",
        count: formCounts.get(formId) ?? 0,
      }))
      .sort((a, b) => b.count - a.count),
  };
}
