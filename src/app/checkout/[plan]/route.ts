import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/viewer";
import { getPaymentAvailability } from "@/lib/billing/availability";
import { isBillingInterval, isPlanKey, type BillingInterval } from "@/lib/billing/plans";

/**
 * Entry point for a paid plan chosen before signing up.
 *
 * A visitor is sent to sign-up with the intended plan preserved through verification.
 * A signed-in user goes straight to billing, where the plan is one click from checkout.
 * The plan never grants anything here: it is only carried into the checkout flow.
 */
export async function GET(request: Request, { params }: { params: Promise<{ plan: string }> }) {
  const { plan } = await params;
  const url = new URL(request.url);

  if (!isPlanKey(plan) || plan === "free") {
    return NextResponse.redirect(new URL("/pricing", url.origin));
  }

  // While checkout is closed, a paid-plan link must not start a signup for a plan that
  // cannot be bought. The pricing page explains the state instead.
  if (!getPaymentAvailability().checkoutEnabled) {
    return NextResponse.redirect(new URL("/pricing", url.origin));
  }

  const user = await getSessionUser();
  const requestedInterval = url.searchParams.get("interval");
  const interval: BillingInterval = isBillingInterval(requestedInterval)
    ? requestedInterval
    : "month";
  const query = `plan=${encodeURIComponent(plan)}&interval=${interval}`;
  const destination = user ? `/billing?${query}` : `/signup?${query}`;

  return NextResponse.redirect(new URL(destination, url.origin));
}
