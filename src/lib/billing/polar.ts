import "server-only";

import { createPolar, webhooks } from "@polar-sh/sdk/2026-10";

import { getIntegrationStatus } from "@/lib/env/integrations";
import { getServerEnv } from "@/lib/env/server";
import { AppError } from "@/lib/errors";
import { requireAdminClient } from "@/lib/supabase/admin";

import { isPlanKey, isPaidPlan, type PlanKey } from "./plans";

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
};

/** Live is the default. Sandbox must be selected explicitly for tests. */
export function getPolarEnvironment(): PolarEnvironment {
  return getServerEnv().POLAR_SERVER === "sandbox" ? "sandbox" : "production";
}

export function getBillingConfig(): BillingConfig {
  const env = getServerEnv();
  const status = getIntegrationStatus(env, "polar");
  return {
    configured: status.configured,
    missing: status.missing,
    environment: getPolarEnvironment(),
  };
}

/** Product that represents a plan. Free never has one. */
export function productIdForPlan(plan: PlanKey): string | undefined {
  const env = getServerEnv();
  if (plan === "light") return env.POLAR_PRODUCT_LITE;
  if (plan === "pro") return env.POLAR_PRODUCT_PRO;
  if (plan === "agency") return env.POLAR_PRODUCT_AGENCY;
  return undefined;
}

/** Maps a Polar product id back to a plan. Unknown products return null. */
export function planForProductId(productId: string | null | undefined): PlanKey | null {
  if (!productId) return null;
  const env = getServerEnv();
  if (env.POLAR_PRODUCT_LITE === productId) return "light";
  if (env.POLAR_PRODUCT_PRO === productId) return "pro";
  if (env.POLAR_PRODUCT_AGENCY === productId) return "agency";
  return null;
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
  environment: PolarEnvironment;
};

/**
 * Creates a Polar checkout for one product, bound server-side to the authenticated
 * user's id as the external customer id. The returned URL is the only thing the
 * browser receives; no token or product choice comes from the client.
 */
export async function createCheckoutSession(input: {
  workspaceId: string;
  userId: string;
  email: string;
  plan: PlanKey;
  appUrl: string;
}): Promise<CheckoutSession> {
  if (!isPaidPlan(input.plan)) {
    throw new AppError("INVALID_REQUEST", "This plan does not require checkout.");
  }

  const config = getBillingConfig();
  const productId = productIdForPlan(input.plan);
  if (!config.configured || !productId) {
    throw new AppError("NOT_CONFIGURED", "Billing is not configured on this deployment.");
  }

  const checkout = await polarClient().checkouts.create({
    products: [productId],
    success_url: `${input.appUrl}/billing?checkout=success`,
    return_url: `${input.appUrl}/billing`,
    external_customer_id: input.userId,
    customer_email: input.email || undefined,
    metadata: { workspace_id: input.workspaceId, plan: input.plan },
    // Products are sold as plain monthly subscriptions. A trial is never offered.
    allow_trial: false,
  });

  return {
    id: checkout.id,
    url: checkout.url,
    plan: input.plan,
    environment: config.environment,
  };
}

/**
 * Changes the product on an existing subscription. Entitlements are still applied only
 * by the resulting webhook, never by this call.
 */
export async function updateSubscriptionPlan(input: {
  subscriptionId: string;
  plan: PlanKey;
}): Promise<void> {
  if (!isPaidPlan(input.plan)) {
    throw new AppError("INVALID_REQUEST", "Cancelling is done from the customer portal.");
  }

  const productId = productIdForPlan(input.plan);
  if (!getBillingConfig().configured || !productId) {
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
    .select("workspace_id")
    .eq("provider_subscription_id", subscriptionId)
    .maybeSingle();
  if (owner?.workspace_id && owner.workspace_id !== workspace.workspaceId) {
    await markProcessed();
    return { handled: false, duplicate: false, reason: "subscription_conflict" };
  }

  const productId = data.product_id ?? null;
  const planKey =
    planForProductId(productId) ?? (await currentPlanForWorkspace(workspace.workspaceId));

  const revoked = eventType === "subscription.revoked" || Boolean(data.ended_at);
  const status = revoked ? "expired" : (POLAR_STATUS[data.status ?? "active"] ?? "expired");

  const row = {
    workspace_id: workspace.workspaceId,
    user_id: workspace.userId,
    plan_key: planKey,
    status,
    provider: "polar",
    provider_customer_id: data.customer_id ?? null,
    provider_subscription_id: subscriptionId,
    provider_product_id: productId,
    price_id: data.prices?.[0]?.id ?? null,
    billing_interval: data.recurring_interval ?? null,
    scheduled_change_action: data.cancel_at_period_end ? "cancel" : null,
    cancel_at_period_end: revoked ? false : Boolean(data.cancel_at_period_end),
    canceled_at: data.canceled_at ?? null,
    ended_at: data.ended_at ?? null,
    current_period_start: data.current_period_start ?? new Date().toISOString(),
    current_period_end: data.current_period_end ?? null,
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
