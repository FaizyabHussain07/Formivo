"use server";

import { redirect } from "next/navigation";

import { queueAnalyticsEvent } from "@/lib/analytics/intent";
import { requireDeveloper } from "@/lib/auth/viewer";
import { getPaymentAvailability } from "@/lib/billing/availability";
import {
  createCheckoutSession,
  getBillingConfig,
  getCustomerPortalUrl,
  updateSubscriptionPlan,
} from "@/lib/billing/polar";
import { isBillingInterval, isPlanKey, type BillingInterval } from "@/lib/billing/plans";
import { getPublicEnv } from "@/lib/env/public";
import { AppError, errorMessage } from "@/lib/errors";

export type BillingState = {
  error?: string;
  notice?: string;
};

export async function startCheckoutAction(
  _prev: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const developer = await requireDeveloper();
  const plan = String(formData.get("plan") ?? "");
  const requestedInterval = String(formData.get("interval") ?? "");
  const interval: BillingInterval = isBillingInterval(requestedInterval)
    ? requestedInterval
    : "month";

  if (!isPlanKey(plan) || plan === "free") {
    return { error: "Choose a paid plan to continue." };
  }
  if (plan === developer.planKey && interval === developer.entitlements.billingInterval) {
    return { error: `You are already on the ${developer.plan.name} plan billed ${interval}ly.` };
  }

  // The server enforces the same availability the buttons show, so a crafted request
  // cannot open a checkout that is not supposed to exist yet.
  const payments = getPaymentAvailability();
  if (!payments.checkoutEnabled) return { error: payments.note };
  if (interval === "year" && !getBillingConfig().yearlyConfigured) {
    return { error: "Yearly billing is not available on this deployment yet." };
  }

  try {
    // An existing subscriber changes the product on their subscription, so they never
    // end up paying for two subscriptions at once.
    const existingSubscription = developer.entitlements.providerSubscriptionId;
    if (existingSubscription) {
      await updateSubscriptionPlan({ subscriptionId: existingSubscription, plan, interval });
      await queueAnalyticsEvent("upgrade");
      return {
        notice:
          "Polar is applying the plan change. Your limits update as soon as the subscription webhook arrives, usually within a minute.",
      };
    }

    // The checkout is bound to the authenticated user's id on the server. A crafted
    // request cannot start checkout for another account.
    const checkout = await createCheckoutSession({
      workspaceId: developer.workspace.id,
      userId: developer.user.id,
      email: developer.user.email,
      plan,
      interval,
      appUrl: getPublicEnv().NEXT_PUBLIC_APP_URL,
    });
    await queueAnalyticsEvent("select_plan", "begin_checkout");

    // The server owns the redirect target; the browser only follows it. If this action
    // returns, the redirect throws and the client shows its own error state.
    redirect(checkout.url);
  } catch (error) {
    if (error instanceof AppError) return { error: errorMessage(error) };
    throw error;
  }
}

export async function openBillingPortalAction(): Promise<void> {
  const developer = await requireDeveloper();

  // Polar resolves the customer from the external id set at checkout, which is the
  // authenticated user's own id. Another customer's portal is never reachable.
  const url = await getCustomerPortalUrl({
    externalCustomerId: developer.user.id,
    appUrl: getPublicEnv().NEXT_PUBLIC_APP_URL,
  });
  if (!url) redirect("/billing?portal=unavailable");
  redirect(url);
}
