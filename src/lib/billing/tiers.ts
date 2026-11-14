import { PLANS, PLAN_ORDER, type PlanKey } from "./plans";
import { priceIdForPlan } from "./paddle";

/**
 * The three paid tiers as the pricing page renders them.
 *
 * Names, copy, features and limits come from `plans.ts`, so a plan is never described
 * twice. The Paddle price ids come from the environment, so the page and the checkout
 * always agree on which price is being sold.
 */
export type PaidPlanKey = Exclude<PlanKey, "free">;

export interface Tier {
  planKey: PaidPlanKey;
  name: string;
  description: string;
  features: string[];
  featured: boolean;
  /** Paddle price ids. `null` means that cycle is not configured on this deployment. */
  priceId: { month: string | null; year: string | null };
}

export const TIER_ORDER: PaidPlanKey[] = ["light", "pro", "agency"];

export function getPricingTiers(): Tier[] {
  return TIER_ORDER.map((planKey) => {
    const plan = PLANS[planKey];
    return {
      planKey,
      name: plan.name,
      description: plan.description,
      features: plan.features,
      featured: plan.featured,
      priceId: {
        month: priceIdForPlan(planKey, "month") ?? null,
        year: priceIdForPlan(planKey, "year") ?? null,
      },
    };
  });
}

/** Annual billing is offered only when every tier has a yearly price. */
export function annualBillingAvailable(tiers: Tier[]): boolean {
  return tiers.length > 0 && tiers.every((tier) => tier.priceId.year !== null);
}

/** Plan order used by the marketing comparison table (Free first). */
export const COMPARE_ORDER = PLAN_ORDER;
