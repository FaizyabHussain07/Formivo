import type { Metadata } from "next";
import { Suspense } from "react";

import { openBillingPortalAction } from "@/app/(developer)/billing/actions";
import { TrackView } from "@/components/analytics/track-view";
import { PricingPlans } from "@/components/billing/pricing-plans";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, UsageBar } from "@/components/ui/stat-card";
import { requireDeveloper } from "@/lib/auth/viewer";
import { getPaymentAvailability } from "@/lib/billing/availability";
import { getBillingConfig } from "@/lib/billing/polar";
import { PLANS, formatLimit, formatMoney, isPaidPlan, priceFor } from "@/lib/billing/plans";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Billing", robots: { index: false } };

type SearchParams = Promise<{ checkout?: string; portal?: string; plan?: string }>;

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  on_trial: "Trialing",
  past_due: "Past due",
  cancelled: "Cancelled",
  paused: "Paused",
  expired: "Expired",
};

function subscriptionLabel(status: string): string {
  return STATUS_LABELS[status] ?? "Free";
}

function subscriptionTone(status: string): BadgeTone {
  if (status === "active") return "success";
  if (status === "on_trial") return "accent";
  if (status === "past_due" || status === "paused") return "warning";
  if (status === "expired") return "error";
  return "neutral";
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p className="text-sm text-foreground-muted">Loading billing…</p>}>
      <BillingContent searchParams={searchParams} />
    </Suspense>
  );
}

async function BillingContent({ searchParams }: { searchParams: SearchParams }) {
  const developer = await requireDeveloper();
  const sp = await searchParams;
  const payments = getPaymentAvailability();
  const billing = getBillingConfig();
  const entitlements = developer.entitlements;
  const requestedPlan =
    sp.plan && isPaidPlan(sp.plan) && sp.plan !== entitlements.planKey ? sp.plan : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Billing" description="Plans, usage and subscription for this workspace." />

      {sp.checkout === "success" ? (
        <Alert tone="info" title="Payment received">
          Polar is confirming the subscription with a signed webhook. This page updates as soon as
          the verified event arrives. If the plan below is still unchanged, wait a few seconds and
          refresh.
        </Alert>
      ) : null}

      {requestedPlan ? (
        <Alert tone="info" title={`Continue with the ${PLANS[requestedPlan].name} plan`}>
          Your account was created. Choose {PLANS[requestedPlan].name} below to finish checkout.
          Nothing is charged until you complete payment.
        </Alert>
      ) : null}

      {sp.portal === "unavailable" ? (
        <Alert tone="warning" title="Subscription portal unavailable">
          No Polar customer is linked to this account yet, or Polar could not be reached. If you
          just subscribed, wait for the webhook and try again.
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Current plan"
          value={entitlements.plan.name}
          hint={`Status: ${entitlements.subscriptionStatus.replace("_", " ")}`}
        />
        <StatCard
          label="Submissions this cycle"
          value={`${entitlements.monthlyUsage.toLocaleString("en-US")} / ${formatLimit(entitlements.plan.monthlyLeads)}`}
        />
        <StatCard
          label={entitlements.cancelAtPeriodEnd ? "Access ends" : "Renews"}
          value={
            entitlements.currentPeriodEnd ? formatDate(entitlements.currentPeriodEnd) : "No renewal"
          }
          hint={entitlements.planKey === "free" ? "Free plan never renews" : undefined}
        />
      </div>

      <section
        aria-labelledby="subscription-heading"
        className="rounded-lg border border-border bg-surface p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="subscription-heading"
              className="text-[15px] leading-6 font-semibold text-foreground"
            >
              {entitlements.plan.name} plan
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              {entitlements.planKey === "free"
                ? "$0 · no card required"
                : `${formatMoney(
                    priceFor(
                      entitlements.planKey,
                      entitlements.billingInterval === "year" ? "year" : "month",
                    ),
                  )} USD per ${entitlements.billingInterval === "year" ? "year" : "month"} · ${
                    entitlements.billingInterval === "year"
                      ? "billed yearly, cancel anytime"
                      : "billed monthly, cancel anytime"
                  }`}
            </p>
          </div>
          <Badge tone={subscriptionTone(entitlements.subscriptionStatus)}>
            {subscriptionLabel(entitlements.subscriptionStatus)}
          </Badge>
        </div>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3 sm:flex-col sm:justify-start sm:gap-1">
            <dt className="text-foreground-secondary">Next billing date</dt>
            <dd className="font-medium text-foreground">
              {entitlements.planKey === "free"
                ? "No renewal on Free"
                : entitlements.currentPeriodEnd
                  ? formatDate(entitlements.currentPeriodEnd)
                  : "Pending confirmation"}
            </dd>
          </div>
          <div className="flex justify-between gap-3 sm:flex-col sm:justify-start sm:gap-1">
            <dt className="text-foreground-secondary">Billing interval</dt>
            <dd className="font-medium text-foreground">
              {entitlements.planKey === "free"
                ? "None"
                : entitlements.billingInterval === "year"
                  ? "Yearly"
                  : "Monthly"}
            </dd>
          </div>
          {entitlements.cancelAtPeriodEnd && entitlements.currentPeriodEnd ? (
            <div className="flex justify-between gap-3 sm:col-span-2 sm:flex-col sm:justify-start sm:gap-1">
              <dt className="text-foreground-secondary">After cancellation</dt>
              <dd className="font-medium text-foreground">
                Pro access ends {formatDate(entitlements.currentPeriodEnd)}. Your forms, submissions
                and client access stay; free-plan limits apply after that date.
              </dd>
            </div>
          ) : null}
          {entitlements.subscriptionStatus === "past_due" ? (
            <div className="flex justify-between gap-3 sm:col-span-2 sm:flex-col sm:justify-start sm:gap-1">
              <dt className="text-foreground-secondary">Payment issue</dt>
              <dd className="font-medium text-warning">
                Polar could not collect the last payment. Update your payment method in the portal
                to keep Pro access.
              </dd>
            </div>
          ) : null}
        </dl>

        {entitlements.providerCustomerId ? (
          <form action={openBillingPortalAction} className="mt-5">
            <Button type="submit" variant="secondary" size="sm">
              Manage subscription
            </Button>
            <p className="mt-2 text-xs text-foreground-muted">
              Payment methods, invoices, plan changes and cancellation open in Polar&apos;s secure
              customer portal.
            </p>
          </form>
        ) : (
          <p className="mt-5 text-xs text-foreground-muted">
            Payment methods, invoices and cancellation open in Polar&apos;s customer portal after
            your first paid subscription.
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-[15px] leading-6 font-semibold text-foreground">Submission usage</h2>
          <p className="mt-1 text-xs text-foreground-muted">
            Window: {formatDate(entitlements.usageWindowStart.toISOString())} to{" "}
            {formatDate(entitlements.usageWindowEnd.toISOString())}
          </p>
          <div className="mt-4">
            <UsageBar
              used={entitlements.monthlyUsage}
              limit={entitlements.plan.monthlyLeads}
              label="Monthly submissions"
            />
          </div>
          {!entitlements.canAcceptSubmission ? (
            <p className="mt-3 text-xs text-warning">
              The limit is reached, so new submissions are rejected until the window resets. Stored
              submissions are never deleted.
            </p>
          ) : null}
        </section>
        <section className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-[15px] leading-6 font-semibold text-foreground">Resource usage</h2>
          <dl className="mt-4 flex flex-col gap-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-foreground-secondary">Active forms</dt>
              <dd className="font-medium text-foreground">
                {entitlements.activeFormCount} / {entitlements.plan.forms}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-foreground-secondary">Client views</dt>
              <dd className="font-medium text-foreground">
                {entitlements.viewerCount} / {entitlements.plan.viewers}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-foreground-muted">
            Limits are checked on the server. Changing plan never deletes forms or submissions.
          </p>
        </section>
      </div>

      <section aria-labelledby="plans-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="plans-heading" className="text-[15px] leading-6 font-semibold text-foreground">
            Plans
          </h2>
          <p className="text-xs text-foreground-muted">
            {payments.checkoutEnabled
              ? payments.note
              : "Checkout is not configured on this deployment."}
          </p>
        </div>
        <PricingPlans
          variant="billing"
          includeFree
          currentPlanKey={entitlements.planKey}
          currentInterval={entitlements.billingInterval === "year" ? "year" : "month"}
          hasSubscription={Boolean(entitlements.providerSubscriptionId)}
          checkoutEnabled={payments.checkoutEnabled}
          checkoutLabel={payments.label}
          yearlyAvailable={billing.yearlyConfigured}
          defaultInterval={entitlements.billingInterval === "year" ? "year" : "month"}
        />
      </section>

      <p className="text-xs leading-5 text-foreground-muted">
        Team seats are not available yet: a workspace has a single owner account, and client views
        are read-only accounts instead of seats.
      </p>

      {sp.checkout === "success" && entitlements.planKey !== "free" ? (
        <TrackView event="purchase" properties={{ plan: entitlements.planKey }} />
      ) : null}
    </div>
  );
}
