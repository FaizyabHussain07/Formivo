/**
 * The single source of truth for plans, limits and prices.
 *
 * Every surface reads from here: the pricing page, the marketing preview, the billing
 * dashboard, JSON-LD offers, LLM summaries and the server-side entitlement checks.
 * A limit is never typed twice.
 *
 * Limits are deliberately finite. Formivo does not advertise unlimited submissions
 * because every accepted submission costs storage and every notification costs email.
 */

export type PlanKey = "free" | "light" | "pro" | "agency";
export type BillingInterval = "month" | "year";

export type PlanDefinition = {
  key: PlanKey;
  name: string;
  priceMonthly: number;
  /** Charged once every 12 months. Two months are free compared with 12 monthly payments. */
  priceYearly: number;
  /** Active forms that can accept submissions at the same time. */
  forms: number;
  /** Accepted submissions per usage window. */
  monthlyLeads: number;
  /** Distinct client accounts that can be invited across the workspace. */
  viewers: number;
  /** CSV export of submissions. */
  canExportSubmissions: boolean;
  /** How far back submission analytics can be viewed. Retention itself is unlimited. */
  analyticsDays: number;
  /**
   * Workspace members. Team invitations are not implemented yet, so this is 1
   * everywhere and the marketing pages say so instead of selling a seat that
   * does not exist.
   */
  teamSeats: number;
  /** Shown as "Most popular" on pricing surfaces. */
  featured: boolean;
  description: string;
  features: string[];
};

export const PLANS: Record<PlanKey, PlanDefinition> = {
  free: {
    key: "free",
    name: "Free",
    priceMonthly: 0,
    priceYearly: 0,
    forms: 1,
    monthlyLeads: 100,
    viewers: 1,
    canExportSubmissions: false,
    analyticsDays: 30,
    teamSeats: 1,
    featured: false,
    description:
      "Start free with one form, 100 submissions a month and one client view. No card required.",
    features: [
      "1 active form",
      "100 submissions per month",
      "1 client view",
      "Submission dashboard and statuses",
      "30 days of analytics history",
      "No card required",
    ],
  },
  light: {
    key: "light",
    name: "Lite",
    priceMonthly: 9,
    priceYearly: 90,
    forms: 5,
    monthlyLeads: 1000,
    viewers: 3,
    canExportSubmissions: true,
    analyticsDays: 90,
    teamSeats: 1,
    featured: false,
    description: "For freelancers managing a handful of client projects.",
    features: [
      "5 active forms",
      "1,000 submissions per month",
      "3 client views",
      "Search and filtering",
      "90 days of analytics history",
      "CSV export",
    ],
  },
  pro: {
    key: "pro",
    name: "Pro",
    priceMonthly: 19,
    priceYearly: 190,
    forms: 25,
    monthlyLeads: 5000,
    viewers: 10,
    canExportSubmissions: true,
    analyticsDays: 365,
    teamSeats: 1,
    featured: true,
    description: "For active freelancers and growing development businesses.",
    features: [
      "25 active forms",
      "5,000 submissions per month",
      "10 client views",
      "Analytics history up to 1 year",
      "CSV export",
      "Client access management",
      "Email support",
    ],
  },
  agency: {
    key: "agency",
    name: "Agency",
    priceMonthly: 49,
    priceYearly: 490,
    forms: 100,
    monthlyLeads: 20000,
    viewers: 50,
    canExportSubmissions: true,
    analyticsDays: 730,
    teamSeats: 1,
    featured: false,
    description: "For agencies running forms across many client websites.",
    features: [
      "100 active forms",
      "20,000 submissions per month",
      "50 client views",
      "Analytics history up to 2 years",
      "CSV export",
      "Workspace-wide client access management",
      "Priority email support",
    ],
  },
};

export const PLAN_ORDER: PlanKey[] = ["free", "light", "pro", "agency"];

export function isPlanKey(value: string): value is PlanKey {
  return value === "free" || value === "light" || value === "pro" || value === "agency";
}

/** Every plan that requires a Polar checkout. Free never does. */
export function isPaidPlan(value: string): value is Exclude<PlanKey, "free"> {
  return value === "light" || value === "pro" || value === "agency";
}

export function planFor(key: string | null | undefined): PlanDefinition {
  return isPlanKey(key ?? "") ? PLANS[key as PlanKey] : PLANS.free;
}

/** Calendar-month usage window in UTC; identical for the UI and the intake RPC. */
export function currentUsageWindow(now = new Date()): { start: Date; end: Date } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { start, end };
}

export function formatLimit(value: number): string {
  return value.toLocaleString("en-US");
}

/** Two months free out of twelve: 2 / 12 = 16.67%. */
export const ANNUAL_DISCOUNT_PERCENT = 16.67;

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "month" || value === "year";
}

export function priceFor(key: PlanKey, interval: BillingInterval): number {
  return interval === "year" ? PLANS[key].priceYearly : PLANS[key].priceMonthly;
}

/** Dollars saved over a year by paying yearly instead of twelve monthly charges. */
export function yearlySaving(key: PlanKey): number {
  const plan = PLANS[key];
  return Math.max(0, plan.priceMonthly * 12 - plan.priceYearly);
}

/** The yearly price expressed as an everyday monthly rate, to two decimals. */
export function yearlyMonthlyEquivalent(key: PlanKey): number {
  return Math.round((PLANS[key].priceYearly / 12) * 100) / 100;
}

export function formatMoney(value: number): string {
  return Number.isInteger(value) ? `$${value}` : `$${value.toFixed(2)}`;
}
