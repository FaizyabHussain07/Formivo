import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = {
  title: "Welcome to Formivo",
  description: "Your Paddle checkout is complete and your plan is being activated.",
  robots: { index: false, follow: false },
};

/**
 * Return page for Paddle Checkout.
 *
 * The plan is never granted here: entitlements only change when the signed webhook is
 * verified on the server. This page simply confirms the payment and points the person
 * at the workspace, which reflects the new plan as soon as that event lands.
 */
/** Session lookup is per-request, so the actions stream inside their own boundary. */
async function NextSteps() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <ButtonLink href={user ? "/dashboard" : "/login"}>
        {user ? "Go to dashboard" : "Sign in to your workspace"}
      </ButtonLink>
      <ButtonLink href={user ? "/billing" : "/pricing"} variant="secondary">
        {user ? "View billing" : "Back to pricing"}
      </ButtonLink>
    </div>
  );
}

export default function Page() {
  return (
    <Container className="flex max-w-xl flex-col items-center gap-6 py-20 text-center">
      <CheckCircle2 className="size-10 text-accent" aria-hidden="true" />
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Payment received — you&apos;re all set.
        </h1>
        <p className="text-base text-foreground-secondary">
          Paddle has taken the payment and is confirming the subscription with a signed webhook.
          Your plan and limits update within a few seconds of that confirmation.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
            <ButtonLink href="/billing" variant="secondary">
              View billing
            </ButtonLink>
          </div>
        }
      >
        <NextSteps />
      </Suspense>
      <p className="text-xs text-foreground-muted">
        Invoices and receipts are emailed by Paddle. Payment methods and cancellation live in the
        Paddle customer portal from your billing page.
      </p>
    </Container>
  );
}
