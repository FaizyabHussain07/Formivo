import "server-only";

import { createPolar, webhooks } from "@polar-sh/sdk/2026-10";

import { getIntegrationStatus } from "@/lib/env/integrations";
import { getServerEnv } from "@/lib/env/server";
import { AppError } from "@/lib/errors";
import { requireAdminClient } from "@/lib/supabase/admin";

import {
  isBillingInterval,
  isPlanKey,
  isPaidPlan,
  type BillingInterval,
  type PlanKey,
} from "./plans";

/**
 * Polar billing integration (Merchant of Record).
 *
 * Trust model:
 *   - The browser never decides a plan. The server creates a checkout session for one
 *     product and the authenticated Supabase user, then redirects to Polar.
 *   - Entitlements only change when a signed Polar webhook arrives and is applied here.
 *   - Sandbox and production are separate API hosts selected by POLAR_SERVER, so a
 *     sandbox token can never create a live charge.
 */

export type PolarEnvironment = "sandbox" | "production";

export type BillingConfig = {
  configured: boolean;
  missing: string[];
  environment: PolarEnvironment;
  /** Yearly products are optional so an existing monthly-only deployment keeps working. */
  yearlyConfigured: boolean;
  missingYearly: string[];
};

/** Live is the default. Sandbox must be selected explicitly for tests. */
export function getPolarEnvironment(): PolarEnvironment {
  return getServerEnv().POLAR_SERVER === "sandbox" ? "sandbox" : "production";
}

export function getBillingConfig(): BillingConfig {
  const env = getServerEnv();
  const status = getIntegrationStatus(env, "polar");
  const yearlyVars = [
    env.POLAR_PRODUCT_LITE_YEARLY,
    env.POLAR_PRODUCT_PRO_YEARLY,
    env.POLAR_PRODUCT_AGENCY_YEARLY,
  ];
  const missingYearly = [
    !env.POLAR_PRODUCT_LITE_YEARLY && "POLAR_PRODUCT_LITE_YEARLY",
    !env.POLAR_PRODUCT_PRO_YEARLY && "POLAR_PRODUCT_PRO_YEARLY",
    !env.POLAR_PRODUCT_AGENCY_YEARLY && "POLAR_PRODUCT_AGENCY_YEARLY",
  ].filter((value): value is string => Boolean(value));

  return {
    configured: status.configured,
    missing: status.missing,
    environment: getPolarEnvironment(),
    yearlyConfigured: yearlyVars.every(Boolean),
    missingYearly,
  };
}

/** Product that represents a plan for one billing interval. Free never has one. */
export function productIdFor(
  plan: PlanKey,
  interval: BillingInterval = "month",
): string | undefined {
  const env = getServerEnv();
  if (plan === "light") {
    return interval === "year" ? env.POLAR_PRODUCT_LITE_YEARLY : env.POLAR_PRODUCT_LITE;
  }
  if (plan === "pro") {
    return interval === "year" ? env.POLAR_PRODUCT_PRO_YEARLY : env.POLAR_PRODUCT_PRO;
  }
  if (plan === "agency") {
    return interval === "year" ? env.POLAR_PRODUCT_AGENCY_YEARLY : env.POLAR_PRODUCT_AGENCY;
  }
  return undefined;
}

/** Monthly product for a plan. Kept for callers that predate annual billing. */
export function productIdForPlan(plan: PlanKey): string | undefined {
  return productIdFor(plan, "month");
}

/** Maps a Polar product id back to a plan and interval. Unknown products return null. */
export function planIntervalForProductId(
  productId: string | null | undefined,
): { plan: PlanKey; interval: BillingInterval } | null {
  if (!productId) return null;
  const env = getServerEnv();
  if (env.POLAR_PRODUCT_LITE === productId) return { plan: "light", interval: "month" };
  if (env.POLAR_PRODUCT_PRO === productId) return { plan: "pro", interval: "month" };
  if (env.POLAR_PRODUCT_AGENCY === productId) return { plan: "agency", interval: "month" };
  if (env.POLAR_PRODUCT_LITE_YEARLY === productId) return { plan: "light", interval: "year" };
  if (env.POLAR_PRODUCT_PRO_YEARLY === productId) return { plan: "pro", interval: "year" };
  if (env.POLAR_PRODUCT_AGENCY_YEARLY === productId) return { plan: "agency", interval: "year" };
  return null;
}

/** Maps a Polar product id back to a plan. Unknown products return null. */
export function planForProductId(productId: string | null | undefined): PlanKey | null {
  return planIntervalForProductId(productId)?.plan ?? null;
}

/** Yearly checkout needs all three yearly product ids; monthly does not. */
export function yearlyCheckoutAvailable(): boolean {
  const config = getBillingConfig();
  return config.configured && config.yearlyConfigured;
}

let cachedClient: { key: string; client: ReturnType<typeof createPolar> } | undefined;

function polarClient(): ReturnType<typeof createPolar> {
  const env = getServerEnv();
  if (!env.POLAR_ACCESS_TOKEN) {
    throw new AppError("NOT_CONFIGURED", "Billing is not configured on this deployment.");
  }

  const environment = getPolarEnvironment();
  const key = `${environment}:${env.POLAR_ACCESS_TOKEN}`;
  if (cachedClient?.key !== key) {
    cachedClient = {
      key,
      client: createPolar({ accessToken: env.POLAR_ACCESS_TOKEN, environment }),
    };
  }
  return cachedClient.client;
}

export type CheckoutSession = {
  id: string;
  url: string;
  plan: PlanKey;
  interval: BillingInterval;
  environment: PolarEnvironment;
};

/**
 * Creates a Polar checkout for one product, bound server-side to the authenticated
 * user's id as the external customer id. The returned URL is the only thing the
 * browser receives; no token, product or price choice comes from the client.
 *
 * Yearly prices already include the two free months. No coupon or trial is attached,
 * so the amount charged is exactly the listed price.
 */
export async function createCheckoutSession(input: {
  workspaceId: string;
  userId: string;
  email: string;
  plan: PlanKey;
  interval?: BillingInterval;
  appUrl: string;
}): Promise<CheckoutSession> {
  if (!isPaidPlan(input.plan)) {
    throw new AppError("INVALID_REQUEST", "This plan does not require checkout.");
  }

  const interval: BillingInterval = isBillingInterval(input.interval) ? input.interval : "month";
  const config = getBillingConfig();
  if (interval === "year" && !config.yearlyConfigured) {
    throw new AppError("NOT_CONFIGURED", "Yearly billing is not configured on this deployment.");
  }

  const productId = productIdFor(input.plan, interval);
  if (!config.configured || !productId) {
    throw new AppError("NOT_CONFIGURED", "Billing is not configured on this deployment.");
  }

  const checkout = await polarClient().checkouts.create({
    products: [productId],
    success_url: `${input.appUrl}/billing?checkout=success`,
    return_url: `${input.appUrl}/billing`,
    external_customer_id: input.userId,
    customer_email: input.email || undefined,
    metadata: { workspace_id: input.workspaceId, plan: input.plan, interval },
    allow_trial: false,
  });

  return {
    id: checkout.id,
    url: checkout.url,
    plan: input.plan,
    interval,
    environment: config.environment,
  };
}

/**
 * Changes the product on an existing subscription. Switching interval and plan both go
 * through the same subscription, prorated, so nobody ends up paying twice.
 * Entitlements are still applied only by the resulting webhook, never by this call.
 */
export async function updateSubscriptionPlan(input: {
  subscriptionId: string;
  plan: PlanKey;
  interval?: BillingInterval;
}): Promise<void> {
  if (!isPaidPlan(input.plan)) {
    throw new AppError("INVALID_REQUEST", "Cancelling is done from the customer portal.");
  }

  const interval: BillingInterval = isBillingInterval(input.interval) ? input.interval : "month";
  const config = getBillingConfig();
  if (interval === "year" && !config.yearlyConfigured) {
    throw new AppError("NOT_CONFIGURED", "Yearly billing is not configured on this deployment.");
  }

  const productId = productIdFor(input.plan, interval);
  if (!config.configured || !productId) {
    throw new AppError("NOT_CONFIGURED", "Billing is not configured on this deployment.");
  }

  await polarClient().subscriptions.update(input.subscriptionId, {
    product_id: productId,
    proration_behavior: "prorate",
  });
}

/**
 * Authenticated customer portal session for the signed-in user. Polar resolves the
 * customer from the external id (the Supabase user id) set at checkout, so one user
 * can never open another customer's portal.
 */
export async function getCustomerPortalUrl(input: {
  externalCustomerId: string;
  appUrl: string;
}): Promise<string | null> {
  if (!getBillingConfig().configured || !input.externalCustomerId) return null;

  try {
    const session = await polarClient().customerSessions.create({
      external_customer_id: input.externalCustomerId,
      return_url: `${input.appUrl}/billing`,
    });
    const url = session.customer_portal_url;
    return url.startsWith("https://") ? url : null;
  } catch {
    return null;
  }
}

type PolarSubscriptionPayload = {
  id?: string;
  status?: string;
  customer_id?: string;
  product_id?: string;
  current_period_start?: string;
  current_period_end?: string;
  cancel_at_period_end?: boolean;
  canceled_at?: string | null;
  ended_at?: string | null;
  recurring_interval?: string | null;
  /** Provider-side update timestamp; used to drop out-of-order deliveries. */
  modified_at?: string | null;
  prices?: { id?: string }[];
  metadata?: Record<string, unknown> | null;
  customer?: { external_id?: string | null } | null;
};

const POLAR_STATUS: Record<string, string> = {
  active: "active",
  trialing: "on_trial",
  past_due: "past_due",
  // An unpaid subscription has run out of retries, so it keeps no Pro access.
  unpaid: "expired",
  canceled: "cancelled",
  paused: "paused",
  incomplete: "expired",
  incomplete_expired: "expired",
};

/** Events that can change or confirm subscription state. */
const HANDLED_EVENTS = new Set([
  "subscription.created",
  "subscription.updated",
  "subscription.active",
  "subscription.cycled",
  "subscription.canceled",
  "subscription.revoked",
  "subscription.past_due",
  "subscription.paused",
  "subscription.resumed",
  "subscription.uncanceled",
  "subscription.migrated",
  "order.paid",
]);

export type WebhookResult = { handled: boolean; duplicate: boolean; reason?: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function resolveWorkspace(input: {
  externalCustomerId: string | null;
  metadataWorkspaceId: string | null;
  subscriptionId: string | null;
}): Promise<{ workspaceId: string; userId: string | null } | null> {
  const admin = requireAdminClient();

  if (input.externalCustomerId && UUID_PATTERN.test(input.externalCustomerId)) {
    const query = admin
      .from("workspaces")
      .select("id, owner_user_id")
      .eq("owner_user_id", input.externalCustomerId);
    if (input.metadataWorkspaceId && UUID_PATTERN.test(input.metadataWorkspaceId)) {
      query.eq("id", input.metadataWorkspaceId);
    }
    const { data } = await query.maybeSingle();
    // The Polar customer's external id must own the workspace that receives access.
    if (data && data.owner_user_id === input.externalCustomerId) {
      return { workspaceId: data.id, userId: data.owner_user_id };
    }
    return null;
  }

  if (input.metadataWorkspaceId && UUID_PATTERN.test(input.metadataWorkspaceId)) {
    const { data } = await admin
      .from("workspaces")
      .select("id, owner_user_id")
      .eq("id", input.metadataWorkspaceId)
      .maybeSingle();
    if (data) return { workspaceId: data.id, userId: data.owner_user_id };
  }

  if (input.subscriptionId) {
    const { data } = await admin
      .from("subscriptions")
      .select("workspace_id, user_id")
      .eq("provider_subscription_id", input.subscriptionId)
      .maybeSingle();
    if (data?.workspace_id) {
      return { workspaceId: data.workspace_id, userId: data.user_id ?? null };
    }
  }

  return null;
}

async function currentPlanForWorkspace(workspaceId: string): Promise<PlanKey> {
  const admin = requireAdminClient();
  const { data } = await admin
    .from("subscriptions")
    .select("plan_key")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  return isPlanKey(data?.plan_key ?? "") ? ((data?.plan_key ?? "free") as PlanKey) : "free";
}

/**
 * True when a delivery describes a state older than the one already stored.
 * Missing or unparseable timestamps are not treated as stale, so they fall through
 * to the normal merge instead of being dropped.
 */
export function isStaleSubscriptionEvent(
  incomingModifiedAt: string | null | undefined,
  storedModifiedAt: string | null | undefined,
): boolean {
  if (!incomingModifiedAt || !storedModifiedAt) return false;
  const incoming = Date.parse(incomingModifiedAt);
  const stored = Date.parse(storedModifiedAt);
  return Number.isFinite(incoming) && Number.isFinite(stored) && incoming < stored;
}

/**
 * Verifies, deduplicates and applies a Polar webhook.
 *
 * The signature is checked against the raw body with Polar's Standard Webhooks helper
 * before the payload is parsed. A successful checkout redirect never grants a plan; only
 * a verified event does. Deliveries are deduplicated by `webhook-id`, and a delivery that
 * was recorded but whose processing failed is retried instead of being dropped.
 */
export async function processPolarWebhook(input: {
  rawBody: string;
  headers: Record<string, string>;
}): Promise<WebhookResult> {
  const env = getServerEnv();
  const secret = env.POLAR_WEBHOOK_SECRET;
  if (!secret) throw new AppError("NOT_CONFIGURED", "Billing webhooks are not configured.");

  let event: Awaited<ReturnType<typeof webhooks.validateEvent>>;
  try {
    event = await webhooks.validateEvent(input.rawBody, input.headers, secret);
  } catch {
    throw new AppError("WEBHOOK_INVALID");
  }

  const eventType = event.type;
  if (!HANDLED_EVENTS.has(eventType)) {
    return { handled: false, duplicate: false, reason: "unhandled_event" };
  }

  const data = (event.data ?? {}) as PolarSubscriptionPayload;
  const eventId =
    input.headers["webhook-id"] ||
    `${eventType}:${data.id ?? "unknown"}:${String(event.timestamp ?? "")}`;

  const admin = requireAdminClient();

  const { error: eventError } = await admin.from("webhook_events").insert({
    provider: "polar",
    provider_event_id: eventId,
    event_type: eventType,
    payload_hash: null,
    processed_at: null,
  });

  if (eventError) {
    if (eventError.code !== "23505") {
      throw new AppError("INTERNAL_ERROR", eventError.message);
    }
    // Already recorded: finish it only if a previous attempt did not complete.
    const { data: existing } = await admin
      .from("webhook_events")
      .select("processed_at")
      .eq("provider", "polar")
      .eq("provider_event_id", eventId)
      .maybeSingle();
    if (existing?.processed_at) return { handled: true, duplicate: true };
  }

  const markProcessed = async () => {
    await admin
      .from("webhook_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("provider", "polar")
      .eq("provider_event_id", eventId);
  };

  // Orders are recorded for audit only. Access follows the subscription.
  if (eventType.startsWith("order.")) {
    const workspace = await resolveWorkspace({
      externalCustomerId: data.customer?.external_id ?? null,
      metadataWorkspaceId: null,
      subscriptionId: null,
    });
    if (workspace) {
      await admin.from("audit_logs").insert({
        workspace_id: workspace.workspaceId,
        action: "billing.order_paid",
        target_type: "order",
        target_id: data.id ?? null,
        metadata: { event: eventType },
      });
    }
    await markProcessed();
    return { handled: true, duplicate: false };
  }

  const subscriptionId = data.id ?? null;
  if (!subscriptionId) return { handled: false, duplicate: false, reason: "unknown_subscription" };

  const workspace = await resolveWorkspace({
    externalCustomerId: data.customer?.external_id ?? null,
    metadataWorkspaceId:
      typeof data.metadata?.workspace_id === "string" ? data.metadata.workspace_id : null,
    subscriptionId,
  });
  if (!workspace) {
    await markProcessed();
    return { handled: false, duplicate: false, reason: "unknown_workspace" };
  }

  // A subscription id must never move between workspaces.
  const { data: owner } = await admin
    .from("subscriptions")
    .select(
      "workspace_id, plan_key, billing_interval, provider_customer_id, current_period_start, current_period_end, cancel_at_period_end, canceled_at, ended_at, provider_updated_at",
    )
    .eq("provider_subscription_id", subscriptionId)
    .maybeSingle();
  if (owner?.workspace_id && owner.workspace_id !== workspace.workspaceId) {
    await markProcessed();
    return { handled: false, duplicate: false, reason: "subscription_conflict" };
  }

  // Polar can deliver events out of order. A delivery describing an older state than
  // the one already stored must not overwrite newer access, so it is acknowledged and
  // ignored. Events without a timestamp fall through to the normal merge.
  const eventModifiedAt = typeof data.modified_at === "string" ? data.modified_at : null;
  if (isStaleSubscriptionEvent(eventModifiedAt, owner?.provider_updated_at)) {
    await markProcessed();
    return { handled: false, duplicate: false, reason: "stale_event" };
  }

  const productId = data.product_id ?? null;
  const mapped = planIntervalForProductId(productId);
  const existingPlan = isPlanKey(owner?.plan_key ?? "") ? (owner?.plan_key as PlanKey) : null;
  const planKey =
    mapped?.plan ?? existingPlan ?? (await currentPlanForWorkspace(workspace.workspaceId));

  const revoked = eventType === "subscription.revoked" || Boolean(data.ended_at);
  const status = revoked ? "expired" : (POLAR_STATUS[data.status ?? "active"] ?? "expired");
  const stillEntitled = status === "active" || status === "on_trial" || status === "past_due";

  // Partial payloads exist: several subscription events omit cancellation or period
  // fields. An event that says nothing about them must not erase what is already stored.
  const interval: BillingInterval | null = isBillingInterval(data.recurring_interval)
    ? data.recurring_interval
    : (mapped?.interval ??
      (isBillingInterval(owner?.billing_interval)
        ? (owner?.billing_interval as BillingInterval)
        : null));

  const row = {
    workspace_id: workspace.workspaceId,
    user_id: workspace.userId,
    plan_key: planKey,
    status,
    provider: "polar",
    provider_customer_id: data.customer_id ?? owner?.provider_customer_id ?? null,
    provider_subscription_id: subscriptionId,
    provider_product_id: productId,
    price_id: data.prices?.[0]?.id ?? null,
    billing_interval: interval,
    scheduled_change_action: data.cancel_at_period_end ? "cancel" : null,
    cancel_at_period_end: revoked
      ? false
      : (data.cancel_at_period_end ?? owner?.cancel_at_period_end ?? false),
    canceled_at: data.canceled_at ?? owner?.canceled_at ?? null,
    ended_at: revoked
      ? (data.ended_at ?? new Date().toISOString())
      : stillEntitled
        ? null
        : (data.ended_at ?? owner?.ended_at ?? null),
    current_period_start:
      data.current_period_start ?? owner?.current_period_start ?? new Date().toISOString(),
    current_period_end: data.current_period_end ?? owner?.current_period_end ?? null,
    provider_updated_at: eventModifiedAt ?? owner?.provider_updated_at ?? null,
  };

  const { error: upsertError } = await admin
    .from("subscriptions")
    .upsert(row, { onConflict: "workspace_id" });
  if (upsertError) throw new AppError("INTERNAL_ERROR", upsertError.message);

  await admin.from("audit_logs").insert({
    workspace_id: workspace.workspaceId,
    action: "billing.webhook_applied",
    target_type: "subscription",
    target_id: subscriptionId,
    metadata: { event: eventType, plan: planKey, status },
  });

  await markProcessed();
  return { handled: true, duplicate: false };
}
