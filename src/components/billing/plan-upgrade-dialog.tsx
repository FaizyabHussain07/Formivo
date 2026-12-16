"use client";

import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

import { PricingPlans } from "@/components/billing/pricing-plans";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { BillingInterval, PlanKey } from "@/lib/billing/plans";

type PlanUpgradeDialogProps = {
  currentPlanKey: PlanKey;
  currentInterval: BillingInterval;
  hasSubscription: boolean;
  checkoutEnabled: boolean;
  checkoutLabel?: string;
  yearlyAvailable: boolean;
  defaultInterval: BillingInterval;
};

/** Billing keeps one clear action and shows the plans only when asked. */
export function PlanUpgradeDialog({
  currentPlanKey,
  currentInterval,
  hasSubscription,
  checkoutEnabled,
  checkoutLabel,
  yearlyAvailable,
  defaultInterval,
}: PlanUpgradeDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        Upgrade plan
        <ArrowUpRight aria-hidden="true" />
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Upgrade your plan"
        description="Pick the plan that fits your work. Prices are in USD and you can cancel anytime."
        className="max-h-[90vh] max-w-5xl overflow-y-auto"
      >
        <PricingPlans
          variant="billing"
          includeFree={false}
          currentPlanKey={currentPlanKey}
          currentInterval={currentInterval}
          hasSubscription={hasSubscription}
          checkoutEnabled={checkoutEnabled}
          checkoutLabel={checkoutLabel}
          yearlyAvailable={yearlyAvailable}
          defaultInterval={defaultInterval}
        />
      </Dialog>
    </>
  );
}
