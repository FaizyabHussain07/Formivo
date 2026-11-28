"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { CheckoutButton } from "@/components/billing/checkout-button";
import { IntervalToggle } from "@/components/billing/interval-toggle";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  ANNUAL_DISCOUNT_PERCENT,
  PLANS,
  PLAN_ORDER,
  formatMoney,
  isPaidPlan,
  priceFor,
  yearlyMonthlyEquivalent,
  yearlySaving,
  type BillingInterval,
  type PlanKey,
} from "@/lib/billing/plans";
import { cn } from "@/lib/utils/cn";

type PricingPlansProps = {
  /** Homepage sells paid plans only; /pricing also shows Free. */
  includeFree?: boolean;
  yearlyAvailable?: boolean;
  defaultInterval?: BillingInterval;
  variant?: "marketing" | "billing";
  currentPlanKey?: PlanKey;
  currentInterval?: BillingInterval;
  hasSubscription?: boolean;
  checkoutEnabled?: boolean;
  checkoutLabel?: string;
};

export function PricingPlans({
  includeFree = false,
  yearlyAvailable = true,
  defaultInterval = "month",
  variant = "marketing",
  currentPlanKey,
  currentInterval,
  hasSubscription = false,
  checkoutEnabled = true,
  checkoutLabel,
}: PricingPlansProps) {
  const [interval, setInterval] = useState<BillingInterval>(defaultInterval);
  const planKeys = PLAN_ORDER.filter((key) => includeFree || key !== "free");

  return (
    <div className="flex flex-col gap-8">
      <IntervalToggle value={interval} onChange={setInterval} yearlyAvailable={yearlyAvailable} />

      <div
        className={cn(
          "grid gap-4",
          planKeys.length === 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3",
        )}
      >
        {planKeys.map((planKey) => {
          const plan = PLANS[planKey];
          const price = priceFor(planKey, interval);
          const isCurrent = variant === "billing" && planKey === currentPlanKey;
          const sameInterval = isCurrent && interval === currentInterval;
          const yearlyBlocked = interval === "year" && !yearlyAvailable;

          return (
            <div
              key={planKey}
              className={cn(
                "relative flex flex-col gap-4 rounded-xl border bg-surface p-6",
                plan.featured
                  ? "border-accent/50 shadow-[0_12px_36px_rgb(15_118_110/0.10)]"
                  : "border-border",
                isCurrent && "border-accent",
              )}
            >
              {plan.featured ? (
                <span className="absolute -top-3 left-6 rounded-full bg-accent px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-accent-foreground uppercase">
                  Most popular
                </span>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold tracking-tight text-foreground">
                  {plan.name}
                </h3>
                {isCurrent ? <Badge tone="accent">Current</Badge> : null}
              </div>

              <p className="min-h-10 text-sm leading-6 text-foreground-secondary">
                {plan.description}
              </p>

              <div aria-live="polite" className="flex flex-col gap-1">
                <p className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-[-0.03em] text-foreground">
                    {planKey === "free" ? "$0" : formatMoney(price)}
                  </span>
                  <span className="text-sm text-foreground-muted">
                    / {interval === "year" && planKey !== "free" ? "year" : "month"}
                  </span>
                </p>
                {interval === "year" && planKey !== "free" ? (
                  <p className="text-xs leading-5 text-foreground-secondary">
                    {formatMoney(yearlyMonthlyEquivalent(planKey))}/mo billed yearly ·{" "}
                    <span className="font-medium text-success">
                      Save {formatMoney(yearlySaving(planKey))}/year
                    </span>
                  </p>
                ) : (
                  <p className="text-xs leading-5 text-foreground-muted">
                    {planKey === "free"
                      ? "Free forever · no card"
                      : "Billed monthly · cancel anytime"}
                  </p>
                )}
              </div>

              <ul className="flex flex-1 flex-col gap-2 text-sm text-foreground-secondary">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>

              {variant === "billing" ? (
                isCurrent && sameInterval ? (
                  <Button disabled variant="secondary">
                    Your current plan
                  </Button>
                ) : isPaidPlan(planKey) ? (
                  <CheckoutButton
                    plan={planKey}
                    interval={interval}
                    label={
                      isCurrent
                        ? `Switch to ${interval === "year" ? "yearly" : "monthly"} billing`
                        : hasSubscription
                          ? `Switch to ${plan.name}`
                          : `Choose ${plan.name}`
                    }
                    disabled={!checkoutEnabled || yearlyBlocked}
                    disabledLabel={
                      yearlyBlocked ? "Yearly not configured" : (checkoutLabel ?? "Unavailable")
                    }
                  />
                ) : (
                  <p className="text-xs leading-5 text-foreground-muted">
                    Change to Free by cancelling in the Polar customer portal. Your data and forms
                    stay exactly where they are.
                  </p>
                )
              ) : planKey === "free" ? (
                <ButtonLink href="/signup" variant="secondary">
                  Start free
                </ButtonLink>
              ) : !checkoutEnabled ? (
                // Never show a plan button that leads nowhere while checkout is closed.
                <Button variant={plan.featured ? "primary" : "secondary"} disabled>
                  {checkoutLabel ?? "Coming soon"}
                </Button>
              ) : (
                <ButtonLink
                  href={`/checkout/${planKey}?interval=${interval}`}
                  variant={plan.featured ? "primary" : "secondary"}
                >
                  Choose {plan.name}
                </ButtonLink>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-center text-xs leading-5 text-foreground-muted">
        Prices in USD. Yearly billing includes 2 months free ({ANNUAL_DISCOUNT_PERCENT}%) and is
        charged once every 12 months. Cancel anytime; access continues to the end of the paid
        period.
      </p>
    </div>
  );
}
