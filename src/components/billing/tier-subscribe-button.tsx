"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";

import { startCheckoutAction, type BillingState } from "@/app/(developer)/billing/actions";
import { loadPaddle } from "@/components/billing/paddle-loader";
import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";

const initialState: BillingState = {};

/**
 * Subscribe button for one pricing tier.
 *
 * The server creates a Paddle transaction for the exact price the tier shows, and the
 * overlay is opened with that transaction id. Nothing in the browser can change the
 * price or the plan: the price comes from a `pri_...` id chosen on the server.
 */
export function TierSubscribeButton({
  plan,
  cycle,
  label,
  variant,
  signedIn,
  email,
}: {
  plan: "light" | "pro" | "agency";
  cycle: "month" | "year";
  label: string;
  variant: "primary" | "secondary";
  signedIn: boolean;
  email: string | null;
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
          eventCallback: (event) => {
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

  // Signed-out visitors pick a plan first: the price is carried into sign-up, and the
  // workspace exists before Paddle is asked for a transaction.
  if (!signedIn) {
    return (
      <ButtonLink href={`/checkout/${plan}`} variant={variant}>
        {label}
      </ButtonLink>
    );
  }

  const error = state.error ?? clientError;

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="cycle" value={cycle} />
      <input type="hidden" name="successPath" value="/welcome" />
      <Button
        type="submit"
        variant={variant}
        loading={pending}
        loadingText="Opening checkout…"
      >
        {label}
      </Button>
      {error ? <Alert tone="error" title={error} /> : null}
      {state.notice ? <Alert tone="info" title={state.notice} /> : null}
    </form>
  );
}
