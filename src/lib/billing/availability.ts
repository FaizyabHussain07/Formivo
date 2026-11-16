import "server-only";

import { getBillingConfig } from "./polar";

export type PaymentAvailability = {
  /** Whether a real checkout may be created at all. */
  checkoutEnabled: boolean;
  /** Short label for a call to action. */
  label: string;
  /** Sentence shown under the button, so the state is never implied. */
  note: string;
  /** Missing configuration names, for the operator only. */
  missing: string[];
  /** Which Polar environment the checkout would use. */
  environment: "sandbox" | "production";
};

/**
 * Checkout is available as soon as Polar is configured. There is no separate
 * production switch: the gate is the presence of real credentials and product ids,
 * and the server enforces the same value the buttons show.
 */
export function getPaymentAvailability(): PaymentAvailability {
  const { configured, missing, environment } = getBillingConfig();

  if (!configured) {
    return {
      checkoutEnabled: false,
      label: "Unavailable",
      note: "Checkout is not configured on this deployment. Create a free account and keep every form you build.",
      missing,
      environment,
    };
  }

  return {
    checkoutEnabled: true,
    label: "Choose plan",
    note:
      environment === "sandbox"
        ? "Sandbox checkout: test cards only, no real charge. Handled by Polar."
        : "Secure checkout handled by Polar. Cancel anytime.",
    missing: [],
    environment,
  };
}
