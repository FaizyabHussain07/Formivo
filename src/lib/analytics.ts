import "server-only";

import { getWorkspaceEntitlements } from "@/lib/billing/entitlements";
import type { PlanKey } from "@/lib/billing/plans";
import { AppError } from "@/lib/errors";
import { requireAdminClient } from "@/lib/supabase/admin";

import { LEAD_STATUSES, isLeadStatus, type LeadStatus } from "./submissions/queries";

/**
 * Selectable history windows. A workspace only sees the options its plan includes:
 * free 30 days, Lite 90 days, Pro 1 year, Agency 2 years. Retention is never shortened;
 * this only limits how far back the analytics query reads.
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
  /** Longest window the workspace plan allows. */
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

/**
 * A requested range is lowered to the plan's maximum, never raised. The caller cannot
 * read more history by editing the query string, because this runs on the server.
 */
export function clampAnalyticsRange(range: AnalyticsRange, maxDays: number): AnalyticsRange {
  if (range <= maxDays) return range;
  const allowed = ANALYTICS_RANGES.filter((days) => days <= maxDays);
  return allowed.at(-1) ?? ANALYTICS_RANGES[0];
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Long windows are bucketed so the chart never renders hundreds of bars. */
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
  const admin = requireAdminClient();
  const entitlements = await getWorkspaceEntitlements(input.workspaceId);
  const maxRangeDays = entitlements.plan.analyticsDays;
  const rangeDays = clampAnalyticsRange(input.rangeDays ?? 30, maxRangeDays);

  const { data: forms, error: formsError } = await admin
    .from("forms")
    .select("id, name")
    .eq("workspace_id", input.workspaceId);
  if (formsError) throw new AppError("INTERNAL_ERROR", formsError.message);

  const names = new Map((forms ?? []).map((form) => [form.id, form.name]));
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

  if (formIds.length === 0) {
    return {
      ...base,
      total: 0,
      byStatus: Object.fromEntries(LEAD_STATUSES.map((status) => [status, 0])) as Record<
        LeadStatus,
        number
      >,
      daily: buckets.map((date) => ({ date, count: 0 })),
      byForm: [],
    };
  }

  const { data, error } = await admin
    .from("submissions")
    .select("form_id, status, created_at")
    .in("form_id", formIds)
    .gte("created_at", start.toISOString());
  if (error) throw new AppError("INTERNAL_ERROR", error.message);

  const byStatus = Object.fromEntries(LEAD_STATUSES.map((status) => [status, 0])) as Record<
    LeadStatus,
    number
  >;
  const firstDay = start.getTime();
  const bucketCounts = new Array<number>(buckets.length).fill(0);
  const formCounts = new Map<string, number>();

  for (const row of data ?? []) {
    if (isLeadStatus(row.status)) byStatus[row.status] += 1;
    const day = Date.parse(`${row.created_at.slice(0, 10)}T00:00:00.000Z`);
    const bucket = Math.floor((day - firstDay) / 86_400_000 / bucketDays);
    if (bucket >= 0 && bucket < bucketCounts.length) bucketCounts[bucket]! += 1;
    formCounts.set(row.form_id, (formCounts.get(row.form_id) ?? 0) + 1);
  }

  return {
    ...base,
    total: data?.length ?? 0,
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
