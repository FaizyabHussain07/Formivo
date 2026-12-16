import "server-only";

import { cache } from "react";

import { AppError } from "@/lib/errors";
import { withoutContext } from "@/lib/db/tenant";

import { currentUsageWindow, planFor, type PlanDefinition, type PlanKey } from "./plans";

export type WorkspaceEntitlements = {
  planKey: PlanKey;
  plan: PlanDefinition;
  subscriptionStatus: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  canceledAt: string | null;
  billingInterval: string | null;
  providerSubscriptionId: string | null;
  providerCustomerId: string | null;
  providerProductId: string | null;
  priceId: string | null;
  activeFormCount: number;
  viewerCount: number;
  monthlyUsage: number;
  usageWindowStart: Date;
  usageWindowEnd: Date;
  canCreateForm: boolean;
  canAddViewer: boolean;
  canAcceptSubmission: boolean;
  canExportSubmissions: boolean;
};

const ENTITLED_STATUSES = new Set(["active", "on_trial", "past_due"]);

type SubscriptionState = {
  plan_key?: string;
  status?: string;
  cancel_at_period_end?: boolean;
  current_period_start?: string | null;
  current_period_end?: string | null;
  canceled_at?: string | null;
  ended_at?: string | null;
  billing_interval?: string | null;
  provider_subscription_id?: string | null;
  provider_customer_id?: string | null;
  provider_product_id?: string | null;
  price_id?: string | null;
};

function isEntitled(subscription: SubscriptionState | null, now: Date): boolean {
  if (!subscription) return false;
  if (subscription.ended_at) return false;
  if (ENTITLED_STATUSES.has(subscription.status ?? "")) return true;
  if (subscription.status !== "cancelled") return false;
  const end = subscription.current_period_end ? new Date(subscription.current_period_end) : null;
  return end !== null && !Number.isNaN(end.getTime()) && end > now;
}

const MAX_MONTHLY_WINDOW_MS = 35 * 24 * 60 * 60 * 1000;

export function usageWindowFor(
  period: { current_period_start?: string | null; current_period_end?: string | null } | null,
  now = new Date(),
) {
  if (period?.current_period_start && period?.current_period_end) {
    const start = new Date(period.current_period_start);
    const end = new Date(period.current_period_end);
    if (
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime()) &&
      end > start &&
      start <= now &&
      now < end &&
      end.getTime() - start.getTime() <= MAX_MONTHLY_WINDOW_MS
    ) {
      return { start, end };
    }
  }
  return currentUsageWindow(now);
}

/**
 * Single source of truth for plan limits. Every server-side gate calls this.
 * Reads through `workspace_entitlements`, which returns counts and plan fields
 * only, never tenant content.
 */
export const getWorkspaceEntitlements = cache(async function getWorkspaceEntitlements(
  workspaceId: string,
): Promise<WorkspaceEntitlements> {
  const now = new Date();

  const data = await withoutContext(async (client) => {
    const { rows } = await client.query<{ entitlements: Record<string, unknown> }>(
      "select public.workspace_entitlements($1) as entitlements",
      [workspaceId],
    );
    return rows[0]?.entitlements ?? null;
  });

  if (!data) throw new AppError("WORKSPACE_NOT_FOUND");

  const subscription: SubscriptionState = {
    plan_key: String(data.plan_key ?? "free"),
    status: String(data.status ?? "active"),
    cancel_at_period_end: Boolean(data.cancel_at_period_end),
    current_period_start: (data.current_period_start as string | null) ?? null,
    current_period_end: (data.current_period_end as string | null) ?? null,
    canceled_at: (data.canceled_at as string | null) ?? null,
    ended_at: (data.ended_at as string | null) ?? null,
    billing_interval: (data.billing_interval as string | null) ?? null,
    provider_subscription_id: (data.provider_subscription_id as string | null) ?? null,
    provider_customer_id: (data.provider_customer_id as string | null) ?? null,
    provider_product_id: (data.provider_product_id as string | null) ?? null,
    price_id: (data.price_id as string | null) ?? null,
  };

  const entitled = isEntitled(subscription, now);
  const planKey: PlanKey = entitled ? planFor(subscription.plan_key).key : "free";
  const plan = planFor(planKey);
  const window = usageWindowFor(entitled ? subscription : null, now);

  const activeFormCount = Number(data.active_forms ?? 0);
  const viewerCount = Number(data.viewers ?? 0);
  const monthlyUsage = Number(data.monthly_usage ?? 0);

  return {
    planKey,
    plan,
    subscriptionStatus: subscription.status ?? "active",
    cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
    currentPeriodStart: subscription.current_period_start ?? null,
    currentPeriodEnd: subscription.current_period_end ?? null,
    canceledAt: subscription.canceled_at ?? null,
    billingInterval: subscription.billing_interval ?? null,
    providerSubscriptionId: subscription.provider_subscription_id ?? null,
    providerCustomerId: subscription.provider_customer_id ?? null,
    providerProductId: subscription.provider_product_id ?? null,
    priceId: subscription.price_id ?? null,
    activeFormCount,
    viewerCount,
    monthlyUsage,
    usageWindowStart: window.start,
    usageWindowEnd: window.end,
    canCreateForm: activeFormCount < plan.forms,
    canAddViewer: viewerCount < plan.viewers,
    canAcceptSubmission: monthlyUsage < plan.monthlyLeads,
    canExportSubmissions: plan.canExportSubmissions,
  };
});

export async function assertCanCreateForm(workspaceId: string): Promise<WorkspaceEntitlements> {
  const entitlements = await getWorkspaceEntitlements(workspaceId);
  if (!entitlements.canCreateForm) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      `Your ${entitlements.plan.name} plan allows ${entitlements.plan.forms} active forms. Pause a form or upgrade to create another.`,
    );
  }
  return entitlements;
}

export async function assertCanAddViewer(workspaceId: string): Promise<WorkspaceEntitlements> {
  const entitlements = await getWorkspaceEntitlements(workspaceId);
  if (!entitlements.canAddViewer) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      `Your ${entitlements.plan.name} plan allows ${entitlements.plan.viewers} client viewers. Remove an existing viewer or upgrade to invite another.`,
    );
  }
  return entitlements;
}
