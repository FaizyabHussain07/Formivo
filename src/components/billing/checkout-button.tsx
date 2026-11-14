"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";

import { startCheckoutAction, type BillingState } from "@/app/(developer)/billing/actions";
import { loadPaddle } from "@/components/billing/paddle-loader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const initialState: BillingState = {};

export function CheckoutButton({
  plan,
  label,
  disabled,
  disabledLabel,
  email,
}: {
  plan: "light" | "pro" | "agency";
  label: string;
  disabled?: boolean;
  disabledLabel?: string;
  /** Prefills the signed-in customer's email in the Paddle overlay. */
  email?: string | null;
}) {
  const [state, formAction, pending] = useActionState(startCheckoutAction, initialState);
  const [clientError, setClientError] = useState<string | null>(null);
  const opened = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const checkout = state.checkout;
    if (!checkout || opened.current === checkout.transactionId) return;
    opened.current = checkout.transactionId;

    let cancelled = false;
    void (async () => {
      const paddle = await loadPaddle();
      if (cancelled) return;
      if (!paddle) {
        // The overlay script is blocked (for example by a strict content blocker).
        if (checkout.checkoutUrl) {
          window.location.href = checkout.checkoutUrl;
          return;
        }
        setClientError(
          "The secure checkout could not load in this browser. Disable script blocking and try again.",
        );
        return;
      }

      try {
        paddle.Environment.set(checkout.environment);
        paddle.Initialize({
          token: checkout.clientToken,
          eventCallback: (event: { name?: string }) => {
            // The redirect only refreshes the page. Entitlements change when the
            // signed webhook arrives, never because the browser said so.
            if (event?.name === "checkout.completed") router.refresh();
          },
        });
        paddle.Checkout.open({
          transactionId: checkout.transactionId,
          ...(email ? { customer: { email } } : {}),
          settings: {
            displayMode: "overlay",
            variant: "one-page",
            theme: "light",
            allowLogout: false,
            successUrl: `${window.location.origin}${checkout.successPath}`,
          },
        });
      } catch {
        if (checkout.checkoutUrl) window.location.href = checkout.checkoutUrl;
        else setClientError("The secure checkout could not be opened. Please try again.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [state.checkout, router, email]);

  const error = state.error ?? clientError;

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="plan" value={plan} />
      <Button type="submit" disabled={disabled} loading={pending} loadingText="Opening checkout…">
        {disabled ? (disabledLabel ?? "Unavailable") : label}
      </Button>
      {error ? <Alert tone="error" title={error} /> : null}
      {state.notice ? <Alert tone="info" title={state.notice} /> : null}
    </form>
  );
}
